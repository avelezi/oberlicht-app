-- Pruebas de seguridad de Oberlicht (autorización por rol, aislamiento entre familias, anon y cupos de IA).
-- Se corre completa en una transacción y termina con ROLLBACK: no deja cambios.
-- Uso: pegar en el SQL Editor de Supabase (o execute_sql) DESPUÉS de aplicar las migraciones.
-- Resultado esperado: todas las filas con ok = true. Guardar la salida en security/evidence/.
begin;
create temp table _t (n serial, prueba text, ok boolean, detalle text) on commit drop;
grant all on _t to anon, authenticated;
grant all on sequence _t_n_seq to anon, authenticated;

do $$
declare
  fam record; otra uuid; staff uuid; n int; ok boolean; msg text; mem uuid; ev uuid; pagado boolean;
begin
  select id, titular_profile_id into fam from public.families where titular_profile_id is not null order by created_at limit 1;
  select id into otra from public.families where id <> fam.id and coalesce(titular_profile_id, '00000000-0000-0000-0000-000000000000') <> fam.titular_profile_id limit 1;
  select id into staff from public.profiles where role = 'coach' and active limit 1;
  select id into mem from public.members where family_id = fam.id limit 1;
  select id into ev from public.events limit 1;

  -- ── Como familia (titular) ──
  perform set_config('request.jwt.claims', json_build_object('sub', fam.titular_profile_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  insert into _t (prueba, ok, detalle) select 'titular ve solo sus familias', count(*) = count(*) filter (where titular_profile_id = fam.titular_profile_id), count(*)::text from public.families;
  insert into _t (prueba, ok, detalle) select 'titular no ve otra familia (BOLA)', count(*) = 0, count(*)::text from public.families where id = otra;
  update public.families set name = name where id = otra; get diagnostics n = row_count;
  insert into _t (prueba, ok, detalle) values ('titular no edita otra familia', n = 0, n::text);
  insert into _t (prueba, ok, detalle) select 'titular no ve cobros ajenos', count(*) = 0, count(*)::text from public.charges where family_id = otra;
  insert into _t (prueba, ok, detalle) select 'titular no ve personal ajeno', count(*) <= 1, count(*)::text from public.profiles;

  update public.families set name = name where id = fam.id; get diagnostics n = row_count;
  insert into _t (prueba, ok, detalle) values ('titular sí edita datos de contacto propios', n = 1, n::text);

  begin update public.families set status = 'activa', number = number + 100000 where id = fam.id; ok := false; msg := 'se permitió';
  exception when others then ok := true; msg := sqlerrm; end;
  insert into _t (prueba, ok, detalle) values ('OB-01 titular no cambia estado/número (BOPLA)', ok, msg);

  begin update public.families set card_token = 'tok_falso' where id = fam.id; ok := false; msg := 'se permitió';
  exception when others then ok := true; msg := sqlerrm; end;
  insert into _t (prueba, ok, detalle) values ('OB-01 titular no cambia token de tarjeta', ok, msg);

  begin update public.profiles set role = 'direccion' where id = fam.titular_profile_id; ok := false; msg := 'se permitió';
  exception when others then ok := true; msg := sqlerrm; end;
  insert into _t (prueba, ok, detalle) values ('titular no se sube de rol', ok, msg);

  begin perform * from public.cupon_calcular('PRUEBA', 'todo', 100, null); ok := false; msg := 'se permitió';
  exception when others then ok := sqlerrm like 'No tienes permiso%'; msg := sqlerrm; end;
  insert into _t (prueba, ok, detalle) values ('OB-03 titular no sondea cupones sin familia', ok, msg);

  insert into _t (prueba, ok, detalle) select 'OB-03 nivel_actual de socio ajeno = nulo', public.nivel_actual(m.id, 'natacion') is null, coalesce(m.id::text, 'sin socio')
    from (select id from public.members where family_id = otra limit 1) m;
  insert into _t (prueba, ok, detalle) values ('OB-07 titular sin cupo de rutina IA', not public.ia_cupo('rutina'), '');
  insert into _t (prueba, ok, detalle) select 'OB-07 titular no lee ia_uso', count(*) = 0, count(*)::text from public.ia_uso;

  if mem is not null and ev is not null then
    begin
      insert into public.event_entries (event_id, member_id, category, paid, medal, place) values (ev, mem, 'prueba-seguridad', true, 'oro', 1)
      returning paid into pagado;
      insert into _t (prueba, ok, detalle) values ('OB-02 inscripción a evento no se marca pagada', pagado = false, 'paid=' || pagado);
    exception when others then insert into _t (prueba, ok, detalle) values ('OB-02 inscripción a evento no se marca pagada', true, 'rechazada: ' || sqlerrm); end;
  end if;
  execute 'reset role';

  -- ── Como personal (coach) ──
  if staff is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', staff, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    insert into _t (prueba, ok, detalle) values ('OB-07 coach con cupo de rutina IA', public.ia_cupo('rutina'), '');
    begin update public.settings set description = description where key = 'club'; get diagnostics n = row_count; ok := n = 0; msg := n::text;
    exception when others then ok := true; msg := sqlerrm; end;
    insert into _t (prueba, ok, detalle) values ('coach no edita configuración (BFLA)', ok, msg);
    begin update public.profiles set role = 'direccion' where id = staff; ok := false; msg := 'se permitió';
    exception when others then ok := true; msg := sqlerrm; end;
    insert into _t (prueba, ok, detalle) values ('coach no se sube de rol', ok, msg);
    execute 'reset role';
  end if;

  -- ── Como visitante sin sesión (anon) ──
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin perform 1 from public.families limit 1; ok := false; msg := 'se permitió';
  exception when others then ok := true; msg := sqlerrm; end;
  insert into _t (prueba, ok, detalle) values ('OB-05 anon no lee familias', ok, msg);
  begin perform 1 from public.members limit 1; ok := false; msg := 'se permitió';
  exception when others then ok := true; msg := sqlerrm; end;
  insert into _t (prueba, ok, detalle) values ('OB-05 anon no lee socios', ok, msg);
  execute 'reset role';
end $$;

insert into _t (prueba, ok, detalle)
select 'OB-05 anon solo ejecuta solicitar_prueba', count(*) = 0, coalesce(string_agg(p.proname, ', '), '')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname <> 'solicitar_prueba' and has_function_privilege('anon', p.oid, 'execute');
insert into _t (prueba, ok, detalle)
select 'todas las tablas con RLS', count(*) = 0, coalesce(string_agg(c.relname, ', '), '')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
insert into _t (prueba, ok, detalle)
select 'vistas con security_invoker', count(*) = 0, coalesce(string_agg(c.relname, ', '), '')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'v' and not coalesce('security_invoker=true' = any(c.reloptions), false);
insert into _t (prueba, ok, detalle)
select 'OB-04 funciones SECURITY DEFINER con search_path fijo', count(*) = 0, coalesce(string_agg(p.proname, ', '), '')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proconfig is null and (p.prosecdef or p.proname in ('imp_fecha','imp_momento','imp_bool','cargo_tipo','dia_iso','nps_tipo','siguiente_fecha','fin_rubro_ingreso','fin_area_compra'));

select n, prueba, ok, detalle from _t order by n;
rollback;
