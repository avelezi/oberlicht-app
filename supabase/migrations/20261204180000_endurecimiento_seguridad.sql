-- Oberlicht · Endurecimiento de seguridad (estándar de ciberseguridad "at", 4-dic-2026)
-- Hallazgos que corrige (ver docs/security/COMPLIANCE_MATRIX.md):
--   OB-01  Una familia podía cambiar campos internos de su ficha (estado, número, token de tarjeta…)   A01 / API3 BOPLA
--   OB-02  Una familia podía inscribirse a un evento marcándose como «pagado» o con medalla           A01 / API3 BOPLA
--   OB-03  Cupones, nivel actual y bloqueo de familia consultables para cualquier socio/familia      A01 / API1 BOLA
--   OB-04  Funciones con search_path mutable (asesor de Supabase 0011)                               A02
--   OB-05  El rol anónimo conservaba permisos sobre tablas y funciones internas (RLS lo frenaba)     A02 / defensa en profundidad
--   OB-06  Formulario público de clase de prueba sin límite global (relleno masivo de prospectos)   A06 / API6
--   OB-07  Funciones de IA sin cupo por persona (costo ilimitado)                                    LLM06 / API4
-- Idempotente: se puede correr dos veces sin daño. No borra datos.

-- ─────────────────────────────────────────────────────────────
-- OB-01 · Campos de la ficha de familia que solo cambia el personal de caja
-- (auth.uid() nulo = consola SQL, service role o el alta automática de cuentas)
-- ─────────────────────────────────────────────────────────────
create or replace function public.proteger_campos_familia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_front_office() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'activa';
    new.card_token := null; new.card_last4 := null; new.card_brand := null;
    new.external_id := null;
    new.created_by := auth.uid();
    new.created_at := now();
    return new;
  end if;
  if new.status is distinct from old.status
     or new.number is distinct from old.number
     or new.external_id is distinct from old.external_id
     or new.titular_profile_id is distinct from old.titular_profile_id
     or new.card_token is distinct from old.card_token
     or new.card_last4 is distinct from old.card_last4
     or new.card_brand is distinct from old.card_brand
     or new.member_since is distinct from old.member_since
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Solo recepción, administración o dirección pueden cambiar esos datos de la familia';
  end if;
  return new;
end $$;
revoke all on function public.proteger_campos_familia() from public, anon, authenticated;
drop trigger if exists families_proteger_campos on public.families;
create trigger families_proteger_campos before insert or update on public.families
  for each row execute function public.proteger_campos_familia();

create or replace function public.proteger_campos_socio()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_front_office() then return new; end if;
  if tg_op = 'INSERT' then
    new.external_id := null; new.created_at := now(); new.member_since := null;
    return new;
  end if;
  if new.external_id is distinct from old.external_id
     or new.member_since is distinct from old.member_since
     or new.created_at is distinct from old.created_at then
    raise exception 'Solo recepción, administración o dirección pueden cambiar esos datos del socio';
  end if;
  return new;
end $$;
revoke all on function public.proteger_campos_socio() from public, anon, authenticated;
drop trigger if exists members_proteger_campos on public.members;
create trigger members_proteger_campos before insert or update on public.members
  for each row execute function public.proteger_campos_socio();

-- ─────────────────────────────────────────────────────────────
-- OB-02 · Inscripción a eventos desde el portal: sin pago, resultado ni medalla
-- ─────────────────────────────────────────────────────────────
create or replace function public.proteger_inscripcion_evento()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_staff() then return new; end if;
  new.paid := false; new.result := null; new.place := null; new.medal := null; new.heat := null; new.lane := null;
  return new;
end $$;
revoke all on function public.proteger_inscripcion_evento() from public, anon, authenticated;
drop trigger if exists event_entries_proteger on public.event_entries;
create trigger event_entries_proteger before insert on public.event_entries
  for each row execute function public.proteger_inscripcion_evento();

-- ─────────────────────────────────────────────────────────────
-- OB-03 · Funciones de consulta: personal o la propia familia
-- ─────────────────────────────────────────────────────────────
create or replace function public.cupon_calcular(p_code text, p_scope text, p_amount numeric, p_family uuid)
returns table(coupon_id uuid, descuento numeric, descripcion text)
language plpgsql stable security definer set search_path = public as $$
declare c public.coupons;
begin
  if auth.uid() is not null and not public.is_staff()
     and (p_family is null or p_family not in (select public.my_family_ids())) then
    raise exception 'No tienes permiso para consultar cupones';
  end if;
  select * into c from public.coupons where code = upper(btrim(p_code));
  if not found or not c.active then raise exception 'El cupón % no existe o ya no está activo', upper(btrim(p_code)); end if;
  if c.starts_on is not null and public.today_mx() < c.starts_on then raise exception 'El cupón empieza a valer el %', to_char(c.starts_on, 'DD/MM/YYYY'); end if;
  if c.ends_on is not null and public.today_mx() > c.ends_on then raise exception 'El cupón venció el %', to_char(c.ends_on, 'DD/MM/YYYY'); end if;
  if c.max_uses is not null and c.uses >= c.max_uses then raise exception 'El cupón ya se usó todas las veces permitidas'; end if;
  if c.applies_to <> 'todo' and c.applies_to <> p_scope then raise exception 'Este cupón solo aplica a %', c.applies_to; end if;
  if c.family_id is not null and c.family_id is distinct from p_family then raise exception 'Este cupón es exclusivo de otra familia'; end if;
  if c.once_per_family and p_family is not null and exists (select 1 from public.coupon_redemptions r where r.coupon_id = c.id and r.family_id = p_family) then
    raise exception 'Esta familia ya usó el cupón';
  end if;
  coupon_id := c.id;
  descuento := least(p_amount, round(case when c.kind = 'porcentaje' then p_amount * c.value / 100 else c.value end, 2));
  descripcion := coalesce(nullif(c.description, ''), c.code);
  return next;
end $$;

create or replace function public.nivel_actual(p_member uuid, p_department text)
returns uuid language sql stable security definer set search_path = public as $$
  select level_id from public.level_history
   where member_id = p_member and department = p_department
     and (auth.uid() is null or public.is_staff() or public.can_act_for_member(p_member))
   order by created_at desc limit 1
$$;

create or replace function public.family_is_blocked(fam uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.today_mx() - min(c.due_date) > coalesce((public.setting('cobranza')->>'dias_bloqueo_adeudo')::int, 10)
    from public.charges c where c.family_id = fam and c.status in ('pendiente','vencido')
  ), false)
  and (auth.uid() is null or public.is_staff() or fam in (select public.my_family_ids()))
$$;

-- ─────────────────────────────────────────────────────────────
-- OB-04 · search_path fijo en funciones auxiliares
-- ─────────────────────────────────────────────────────────────
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public'
              and p.proname in ('imp_fecha','imp_momento','imp_bool','cargo_tipo','dia_iso','nps_tipo','siguiente_fecha','fin_rubro_ingreso','fin_area_compra')
              and p.proconfig is null loop
    execute format('alter function %s set search_path = public', r.sig);
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────
-- OB-05 · El visitante sin sesión (anon) solo puede pedir una clase de prueba
-- Conserva intactos los permisos actuales de «authenticated» y «service_role».
-- ─────────────────────────────────────────────────────────────
do $$
declare r record;
begin
  for r in select p.oid, p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f' loop
    if has_function_privilege('authenticated', r.oid, 'execute') then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
    execute format('grant execute on function %s to service_role', r.sig);
    execute format('revoke execute on function %s from public, anon', r.sig);
  end loop;
end $$;
grant execute on function public.solicitar_prueba(text, text, text, text, date, text, text) to anon;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- ─────────────────────────────────────────────────────────────
-- OB-06 · Límite global del formulario público /prueba
-- ─────────────────────────────────────────────────────────────
create or replace function public.solicitar_prueba(p_name text, p_phone text, p_email text default null, p_child text default null,
  p_birthdate date default null, p_department text default null, p_message text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_max int := coalesce((public.setting('prospectos')->>'web_max_por_hora')::int, 30);
begin
  if length(trim(coalesce(p_name, ''))) < 2 or length(p_name) > 120 then raise exception 'Escribe tu nombre'; end if;
  if length(v_digits) < 10 or length(v_digits) > 13 then raise exception 'Escribe un celular de 10 dígitos'; end if;
  if p_email is not null and (length(p_email) > 160 or (btrim(p_email) <> '' and btrim(p_email) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')) then
    raise exception 'Revisa el correo';
  end if;
  if p_birthdate is not null and (p_birthdate > public.today_mx() or p_birthdate < public.today_mx() - interval '100 years') then
    raise exception 'Revisa la fecha de nacimiento';
  end if;
  if p_department is not null and not exists (select 1 from public.departments where code = p_department and is_area) then
    raise exception 'Área no válida';
  end if;
  if exists (select 1 from public.leads where regexp_replace(coalesce(phone, ''), '\D', '', 'g') = v_digits and created_at > now() - interval '1 day') then
    return true;
  end if;
  if (select count(*) from public.leads where source = 'web' and created_at > now() - interval '1 hour') >= v_max then
    raise exception 'Recibimos muchas solicitudes en este momento. Intenta en un rato o escríbenos por WhatsApp.';
  end if;
  insert into public.leads (name, phone, email, child_name, child_birthdate, department, source, notes, next_follow_up)
  values (left(trim(p_name), 120), v_digits, left(nullif(trim(coalesce(p_email, '')), ''), 160), left(nullif(trim(coalesce(p_child, '')), ''), 120),
          p_birthdate, p_department, 'web', left(nullif(trim(coalesce(p_message, '')), ''), 1000), public.today_mx());
  return true;
end $$;
revoke all on function public.solicitar_prueba(text, text, text, text, date, text, text) from public;
grant execute on function public.solicitar_prueba(text, text, text, text, date, text, text) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- OB-07 · Cupo de uso de IA por persona (lo consultan las funciones copiloto y generar-rutina)
-- ─────────────────────────────────────────────────────────────
create table if not exists public.ia_uso (
  id          bigserial primary key,
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  funcion     text not null check (funcion in ('copiloto','rutina')),
  at          timestamptz not null default now()
);
create index if not exists ia_uso_profile_at on public.ia_uso (profile_id, funcion, at desc);
alter table public.ia_uso enable row level security;
revoke all on public.ia_uso from anon, authenticated;
drop policy if exists "dirección ve uso de IA" on public.ia_uso;
create policy "dirección ve uso de IA" on public.ia_uso for select to authenticated using (public.is_manager());
grant select on public.ia_uso to authenticated;

insert into public.settings (key, value, description)
values ('ia_limites', '{"copiloto_por_hora": 60, "rutina_por_hora": 20, "copiloto_familias": true}',
        'Cupo de uso de IA por persona y por hora (protege el costo de la llave de IA)')
on conflict (key) do nothing;

-- Registra un uso y dice si la persona sigue dentro de su cupo. Falla cerrado: sin sesión o sin permiso = false.
create or replace function public.ia_cupo(p_funcion text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_lim jsonb := coalesce(public.setting('ia_limites'), '{}');
  v_max int;
  v_n int;
begin
  if auth.uid() is null or p_funcion not in ('copiloto','rutina') then return false; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and active) then return false; end if;
  if p_funcion = 'rutina' and not public.is_staff() then return false; end if;
  if p_funcion = 'copiloto' and not public.is_staff() and not coalesce((v_lim->>'copiloto_familias')::boolean, true) then return false; end if;
  v_max := coalesce((v_lim->>(p_funcion || '_por_hora'))::int, case p_funcion when 'rutina' then 20 else 60 end);
  select count(*) into v_n from public.ia_uso where profile_id = auth.uid() and funcion = p_funcion and at > now() - interval '1 hour';
  if v_n >= v_max then return false; end if;
  insert into public.ia_uso (profile_id, funcion) values (auth.uid(), p_funcion);
  return true;
end $$;
revoke all on function public.ia_cupo(text) from public, anon;
grant execute on function public.ia_cupo(text) to authenticated;
