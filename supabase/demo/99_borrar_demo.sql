-- ════════════════════════════════════════════════════════════════════
-- Borra TODOS los datos de demostración (01_personal_demo.sql, 02_datos_demo.sql, 03_demo_escuela_y_progreso.sql,
-- 04_demo_encuestas_puntos_flujo.sql, 05_demo_academia.sql, 06_demo_finanzas.sql y 07_demo_uso.sql).
-- No toca familias, personal ni catálogo reales: solo lo marcado como demo
-- (familias DEMO-###, correos @demo.oberlicht.mx y los ids en settings 'demo_data').
-- ════════════════════════════════════════════════════════════════════

do $$
declare
  reg jsonb := (select value from public.settings where key = 'demo_data');
  ids jsonb := coalesce(reg->'ids', '{}');
  a0 bigint := (select coalesce(max(id), 0) from public.audit_log);
  staff uuid[] := array(select id from public.profiles where email like '%@demo.oberlicht.mx');
  fk record;
begin
  -- Uso de la plataforma (07_demo_uso.sql): solo lo marcado como ejemplo
  delete from public.usage_sessions where is_demo;

  -- Ventas y cupones (antes que las familias)
  delete from public.coupon_redemptions where id in (select (jsonb_array_elements_text(ids->'coupon_redemptions'))::uuid);
  delete from public.sales where id in (select (jsonb_array_elements_text(ids->'sales'))::uuid);
  delete from public.invoices where id in (select (jsonb_array_elements_text(ids->'invoices'))::uuid);

  -- Finanzas (06_demo_finanzas.sql). El candado de meses cerrados se apaga mientras se borra lo demo.
  delete from public.month_closings where month in (select jsonb_array_elements_text(coalesce(reg->'cierres_demo', '[]')));
  update public.settings
     set value = jsonb_set(value, '{pronostico,conceptos}', coalesce((select jsonb_agg(c) from jsonb_array_elements(value->'pronostico'->'conceptos') c where not coalesce((c->>'demo')::boolean, false)), '[]'))
   where key = 'finanzas' and jsonb_typeof(value->'pronostico'->'conceptos') = 'array';
  if coalesce((reg->>'presupuesto_demo')::boolean, false) then delete from public.budget_lines where year = 2026; end if;
  alter table public.payables disable trigger candado_mes_payables;
  alter table public.other_income disable trigger candado_mes_otros;
  delete from public.other_income where id in (select (jsonb_array_elements_text(ids->'other_income'))::uuid);

  -- Encuestas, puntos y flujo (04_demo_encuestas_puntos_flujo.sql). Respuestas y puntos se van con las familias.
  delete from public.payables where id in (select (jsonb_array_elements_text(ids->'payables'))::uuid);
  delete from public.surveys where id in (select (jsonb_array_elements_text(ids->'surveys'))::uuid);
  alter table public.payables enable trigger candado_mes_payables;
  alter table public.other_income enable trigger candado_mes_otros;
  if coalesce((reg->>'flujo_saldo_demo')::boolean, false) then
    update public.settings set value = value || '{"saldo_inicial":null,"fecha_saldo":null}' where key = 'flujo';
  end if;

  -- Escuela, retención y progreso (03_demo_escuela_y_progreso.sql)
  delete from public.challenges where id in (select (jsonb_array_elements_text(ids->'challenges'))::uuid);
  delete from public.leads where id in (select (jsonb_array_elements_text(ids->'leads'))::uuid) or notes like '[DEMO]%';

  -- Academia (05_demo_academia.sql): rutinas y eventos demo; lo del personal demo se va con sus cuentas
  delete from public.routines where id in (select (jsonb_array_elements_text(ids->'routines'))::uuid);
  delete from public.events where id in (select (jsonb_array_elements_text(ids->'events'))::uuid);

  -- Familias demo: arrastra socios, inscripciones, entradas, asistencia, cargos, pagos, casilleros rentados, privadas, referidos…
  delete from public.families where external_id like 'DEMO-%';

  delete from public.coupons where id in (select (jsonb_array_elements_text(ids->'coupons'))::uuid);
  delete from public.products where id in (select (jsonb_array_elements_text(ids->'products'))::uuid);
  delete from public.lockers where id in (select (jsonb_array_elements_text(ids->'lockers'))::uuid);
  delete from public.slots where id in (select (jsonb_array_elements_text(ids->'slots'))::uuid);
  delete from public.announcements where id in (select (jsonb_array_elements_text(ids->'announcements'))::uuid);
  delete from public.notifications where id in (select (jsonb_array_elements_text(ids->'notifications'))::uuid);
  delete from public.import_batches where id in (select (jsonb_array_elements_text(ids->'import_batches'))::uuid);

  -- Mantenimiento
  delete from public.purchases where id in (select (jsonb_array_elements_text(ids->'purchases'))::uuid);
  delete from public.work_orders where id in (select (jsonb_array_elements_text(ids->'work_orders'))::uuid);
  delete from public.supplier_prices where id in (select (jsonb_array_elements_text(ids->'supplier_prices'))::uuid);
  delete from public.supplies where id in (select (jsonb_array_elements_text(ids->'supplies'))::uuid);
  delete from public.suppliers where id in (select (jsonb_array_elements_text(ids->'suppliers'))::uuid);
  delete from public.pool_logs where id in (select (jsonb_array_elements_text(ids->'pool_logs'))::uuid);
  delete from public.maint_tasks where id in (select (jsonb_array_elements_text(ids->'maint_tasks'))::uuid);
  delete from public.maint_assets where id in (select (jsonb_array_elements_text(ids->'maint_assets'))::uuid);
  update public.maint_tasks t set last_done_on = (o->>'last_done_on')::date, next_due_on = (o->>'next_due_on')::date,
         assigned_to = (o->>'assigned_to')::uuid
    from jsonb_array_elements(coalesce(reg->'tareas_originales', '[]')) o where t.id = (o->>'id')::uuid;

  -- Personal demo: quitar sus referencias en lo que quede y borrar sus cuentas
  for fk in
    select c.conrelid::regclass as tbl, a.attname as col, a.attnotnull as notnull
      from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass and c.connamespace = 'public'::regnamespace
       and c.confdeltype <> 'c'
  loop
    if fk.notnull then
      execute format('delete from %s where %I = any($1)', fk.tbl, fk.col) using staff;
    else
      execute format('update %s set %I = null where %I = any($1)', fk.tbl, fk.col, fk.col) using staff;
    end if;
  end loop;
  delete from public.instructor_rates where profile_id = any(staff);
  delete from public.profile_departments where profile_id = any(staff);
  delete from public.profiles where id = any(staff);
  delete from auth.users where email like '%@demo.oberlicht.mx';
  delete from public.staff_invites where email like '%@demo.oberlicht.mx';

  delete from public.settings where key = 'demo_data';
  delete from public.audit_log where id > a0;

  -- Si ya no queda nada real, los folios vuelven a empezar
  if not exists (select 1 from public.families) then perform setval('public.family_number_seq', 1000, true); end if;
  if not exists (select 1 from public.sales) then perform setval('public.sale_folio_seq', 1, false); end if;
  if not exists (select 1 from public.work_orders) then perform setval('public.work_order_seq', 1, false); end if;
end $$;

select 'Datos demo borrados' as resultado,
       (select count(*) from public.families) as familias, (select count(*) from public.visits) as entradas,
       (select count(*) from public.sales) as ventas, (select count(*) from public.profiles) as personal;
