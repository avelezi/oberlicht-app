-- ════════════════════════════════════════════════════════════════════
-- Datos demo de «Finanzas y contabilidad». Requiere 01 a 04.
--   · Gastos de enero a mayo 2026 (el demo 04 trae de junio en adelante),
--     con el crecimiento del club (la nómina era menor a inicio de año).
--   · La nómina demo se separa en «Nómina administrativa» (general) y
--     «Nómina de coaches» por área, para que se vea la utilidad por área.
--     La nómina demo baja a 75 % para reflejar el tamaño del club; la suma
--     administrativa + coaches es igual a la nómina quincenal.
--   · Gas de alberca → Natación; insumos de barra → Barra saludable.
--   · Otros ingresos: renta de alberca a una escuela, torneo, festival y patrocinio.
--   · Presupuesto 2026 y cierre de septiembre y octubre.
-- Todo queda registrado en settings 'demo_data' y se borra con 99_borrar_demo.sql.
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  hoy date := public.today_mx();
  r record; c record; d date; m date; v_id uuid; v_amt numeric; f numeric;
  v_pay jsonb := '[]'; v_inc jsonb := '[]';
  -- Reparto de la nómina de coaches por área (proporción sobre 40 500)
  coaches jsonb := '{"natacion":16000,"oberfit":9000,"ballet":6000,"gimnasia":5500,"terapia":2500,"nutricion":1500}';
begin
  if not exists (select 1 from public.settings where key = 'demo_data' and value ? 'encuestas_flujo') then
    raise exception 'Primero corre 01, 02, 03 y 04';
  end if;
  if exists (select 1 from public.settings where key = 'demo_data' and value ? 'finanzas') then
    raise notice 'Los datos demo de finanzas ya estaban cargados'; return;
  end if;
  perform setseed(0.52);

  -- ── Enero a mayo 2026: los mismos gastos fijos, con un club más chico
  m := '2026-01-01';
  while m < '2026-06-01' loop
    f := case to_char(m, 'MM') when '01' then 0.80 when '02' then 0.82 when '03' then 0.86 when '04' then 0.90 else 0.93 end;
    foreach d in array array[m + 14, (m + interval '1 month')::date - 1] loop
      insert into public.payables (payee, category, concept, amount, due_date, status, paid_on, paid_method, recurrence, notes, created_by, created_at)
      values ('Personal del club', 'nomina', 'Nómina quincenal', round(62000 * 0.75 * f, -2), d, 'pagada', d, 'transferencia', 'no', '[DEMO]', null, d - 10)
      returning id into v_id; v_pay := v_pay || to_jsonb(v_id);
    end loop;
    for r in select * from (values
        ('Inmobiliaria del Valle', 'renta', 'Renta del inmueble', 45000::numeric, 5, 0::numeric, 1.0::numeric),
        ('CFE', 'servicios', 'Luz', 16500, 12, 3000, f),
        ('Organismo de agua', 'servicios', 'Agua', 5400, 18, 800, f),
        ('Gas del Centro', 'alberca', 'Gas para calentar la alberca', 11800, 20, 2500, 1.0),
        ('Telmex', 'servicios', 'Internet y teléfono', 1899, 8, 0, 1.0),
        ('Despacho Contable Ríos', 'honorarios', 'Honorarios del contador', 7500, 3, 0, 1.0),
        ('SAT', 'impuestos', 'ISR e IVA del mes anterior', 11000, 17, 3000, f),
        ('Meta', 'marketing', 'Anuncios en redes sociales', 8000, 25, 1500, 1.0),
        ('Distribuidora Saludable', 'insumos', 'Insumos de barra', 5200, 22, 1500, f)
      ) t(payee, cat, concept, base, dia, var, fac) loop
      d := m + (r.dia - 1);
      v_amt := round((r.base + (random() - 0.4) * r.var) * r.fac);
      insert into public.payables (payee, category, concept, amount, due_date, status, paid_on, paid_method, recurrence, notes, created_by, created_at)
      values (r.payee, r.cat, r.concept, v_amt, d, 'pagada', d, case when r.cat in ('servicios','marketing') then 'domiciliacion' else 'transferencia' end,
              'no', '[DEMO]', null, d - 15)
      returning id into v_id; v_pay := v_pay || to_jsonb(v_id);
    end loop;
    m := (m + interval '1 month')::date;
  end loop;
  -- Pago anual del seguro y mantenimiento mayor de la alberca en semana santa
  insert into public.payables (payee, category, concept, amount, due_date, status, paid_on, paid_method, notes, created_by)
  values ('Seguros Atlas', 'financiero', 'Seguro anual del inmueble y responsabilidad civil', 38500, '2026-02-10', 'pagada', '2026-02-10', 'transferencia', '[DEMO]', null)
  returning id into v_id; v_pay := v_pay || to_jsonb(v_id);
  insert into public.payables (payee, category, concept, amount, due_date, status, paid_on, paid_method, department, notes, created_by)
  values ('Termotecnia', 'mantenimiento', 'Cambio de filtros y bomba de la alberca', 24600, '2026-04-02', 'pagada', '2026-04-02', 'transferencia', 'natacion', '[DEMO]', null)
  returning id into v_id; v_pay := v_pay || to_jsonb(v_id);

  -- ── Áreas en los gastos demo que ya existían o se acaban de crear
  update public.payables set department = 'natacion'
   where notes = '[DEMO]' and (category = 'alberca' or concept ilike '%natación%') and department is null;
  update public.payables set department = 'cafeteria' where notes = '[DEMO]' and category = 'insumos' and department is null;

  -- La nómina demo de junio en adelante se ajusta al tamaño del club (75 %)
  update public.payables set amount = round(amount * 0.75, -2)
   where notes = '[DEMO]' and concept = 'Nómina quincenal' and due_date >= '2026-06-01';

  -- ── Nómina: parte administrativa (general) y coaches por área. El total no cambia.
  for r in select * from public.payables where notes = '[DEMO]' and concept = 'Nómina quincenal' loop
    v_amt := r.amount * 40500 / 66500;  -- proporción de coaches
    for c in select key, value::numeric val from jsonb_each_text(coaches) loop
      insert into public.payables (payee, category, concept, amount, due_date, status, paid_on, paid_method, recurrence, department, notes, created_by, created_at)
      values ('Coaches de ' || (select name from public.departments where code = c.key), 'nomina',
              'Nómina de coaches · ' || (select name from public.departments where code = c.key),
              round(v_amt * c.val / 40500), r.due_date, r.status, r.paid_on, r.paid_method, r.recurrence, c.key, '[DEMO]', null, r.created_at)
      returning id into v_id; v_pay := v_pay || to_jsonb(v_id);
    end loop;
    update public.payables set concept = 'Nómina administrativa', payee = 'Personal administrativo y recepción',
           amount = r.amount - (select sum(round(v_amt * (value::numeric) / 40500)) from jsonb_each_text(coaches))
     where id = r.id;
  end loop;

  -- ── Otros ingresos
  m := '2026-01-01';
  while m <= date_trunc('month', hoy)::date loop
    d := m + 9;
    if d < hoy then
      insert into public.other_income (received_on, category, concept, amount, method, department, notes, created_by)
      values (d, 'renta_espacios', 'Renta de alberca a Colegio Montessori (2 carriles, martes y jueves)', 8500, 'transferencia', 'natacion', '[DEMO]', null)
      returning id into v_id; v_inc := v_inc || to_jsonb(v_id);
    end if;
    m := (m + interval '1 month')::date;
  end loop;
  for r in select * from (values
      ('2026-03-21'::date, 'eventos', 'Inscripciones al Torneo de Primavera de natación', 18400::numeric, 'natacion'),
      ('2026-05-30', 'eventos', 'Boletos del festival de fin de cursos de ballet', 26500, 'ballet'),
      ('2026-06-15', 'patrocinios', 'Patrocinio de uniformes de gimnasia rítmica (Deportes Martí)', 15000, 'gimnasia'),
      ('2026-08-22', 'eventos', 'Campamento de verano Oberfit Kids', 32800, 'oberfit'),
      ('2026-10-31', 'eventos', 'Festival de Halloween (boletos y concesiones)', 12300, null),
      ('2026-11-14', 'renta_espacios', 'Renta del salón para una fiesta infantil', 4500, null)
    ) t(d, cat, concept, amt, dep) loop
    continue when r.d >= hoy;
    insert into public.other_income (received_on, category, concept, amount, method, department, notes, created_by)
    values (r.d, r.cat, r.concept, r.amt, 'transferencia', r.dep, '[DEMO]', null)
    returning id into v_id; v_inc := v_inc || to_jsonb(v_id);
  end loop;

  -- ── Presupuesto 2026 (solo si el club no ha capturado el suyo)
  if not exists (select 1 from public.budget_lines where year = 2026) then
    insert into public.budget_lines (year, kind, category, month, amount, updated_by)
    select 2026, b.kind, b.cat, mm, round(b.base * (1 + b.crece * (mm - 1)), -2), null
      from (values
        ('ingreso', 'mensualidades', 125000::numeric, 0.06::numeric), ('ingreso', 'inscripciones', 4000, 0), ('ingreso', 'privadas', 3500, 0.03),
        ('ingreso', 'barra_tienda', 40000, 0), ('ingreso', 'casilleros', 4500, 0.02), ('ingreso', 'renta_espacios', 8500, 0), ('ingreso', 'eventos', 6000, 0),
        ('gasto', 'nomina', 85000, 0.02), ('gasto', 'renta', 45000, 0), ('gasto', 'servicios', 24000, 0), ('gasto', 'alberca', 14000, 0),
        ('gasto', 'impuestos', 13000, 0), ('gasto', 'honorarios', 7500, 0), ('gasto', 'marketing', 7000, 0), ('gasto', 'insumos', 7500, 0.02),
        ('gasto', 'mantenimiento', 6000, 0), ('gasto', 'financiero', 3200, 0), ('gasto', 'otros', 2500, 0)
      ) b(kind, cat, base, crece), generate_series(1, 12) mm;
    update public.settings set value = value || '{"presupuesto_demo": true}' where key = 'demo_data';
  end if;

  -- ── Septiembre y octubre ya cerrados (con una pequeña diferencia contra el banco para mostrarla)
  insert into public.month_closings (month, bank_balance, estimated_balance, totals, notes, closed_by, closed_at)
  select to_char(mm, 'YYYY-MM'), x.est - case when to_char(mm, 'MM') = '10' then 1840 else 0 end, x.est,
         jsonb_build_object('ingresos', x.ing, 'gastos', x.eg, 'utilidad', x.ing - x.eg),
         case when to_char(mm, 'MM') = '10' then '[DEMO] Diferencia de $1,840: comisiones de la terminal bancaria sin registrar.' else '[DEMO] Cuadró contra el estado de cuenta.' end,
         null, (mm + interval '1 month' + interval '4 days')
    from generate_series('2026-09-01'::date, '2026-10-01'::date, interval '1 month') mm,
         lateral (select coalesce(sum(monto) filter (where tipo = 'ingreso'), 0) ing, coalesce(sum(monto) filter (where tipo = 'egreso'), 0) eg,
                         (select (s.value->>'saldo_inicial')::numeric + coalesce(sum(case when fm.tipo = 'ingreso' then fm.monto else -fm.monto end), 0)
                            from public.settings s, public.flujo_movimientos(((s.value->>'fecha_saldo')::date) + 1, (mm + interval '1 month')::date - 1) fm
                           where s.key = 'flujo' and s.value->>'fecha_saldo' is not null group by s.value) est
                    from (select fm.tipo, fm.monto from public.flujo_movimientos(mm::date, (mm + interval '1 month')::date - 1) fm) t) x
  on conflict (month) do nothing;

  -- Pronóstico: conceptos extraordinarios de ejemplo (gasto, préstamo e ingreso) y efectivo mínimo.
  insert into public.settings (key, value) values ('finanzas', '{}') on conflict (key) do nothing;
  update public.settings
     set value = jsonb_set(value, '{pronostico}', coalesce(value->'pronostico', '{}')
                 || jsonb_build_object('saldo_minimo', coalesce((value->'pronostico'->>'saldo_minimo')::numeric, 150000),
                      'conceptos', coalesce((select jsonb_agg(c) from jsonb_array_elements(value->'pronostico'->'conceptos') c where not coalesce((c->>'demo')::boolean, false)), '[]')
                      || '[{"id":"demo-rem","tipo":"gasto","nombre":"Remodelación de vestidores (ejemplo)","monto":900000,"desde":"2027-07","repetir":"una","demo":true},
                           {"id":"demo-cre","tipo":"prestamo","nombre":"Crédito bancario para remodelación (ejemplo)","monto":300000,"desde":"2027-06","tasa":14,"plazo":36,"repetir":"una","demo":true},
                           {"id":"demo-tor","tipo":"ingreso","nombre":"Torneo regional anual (ejemplo)","monto":60000,"desde":"2027-03","repetir":"anual","demo":true}]'::jsonb))
   where key = 'finanzas';

  update public.settings
     set value = jsonb_set(jsonb_set(value, '{ids,payables}', coalesce(value->'ids'->'payables', '[]') || v_pay), '{ids,other_income}', v_inc)
                 || '{"finanzas": true, "cierres_demo": ["2026-09", "2026-10"]}'
   where key = 'demo_data';
end $$;

select 'Demo finanzas' as resultado,
       (select count(*) from public.payables) cuentas,
       (select count(*) from public.other_income) otros_ingresos,
       (select count(*) from public.budget_lines) renglones_presupuesto,
       (select count(*) from public.month_closings) meses_cerrados;
