-- ════════════════════════════════════════════════════════════════════
-- Finanzas y contabilidad del club (30 nov 2026)
-- Pensado para un club deportivo: ingresos por mensualidades, inscripciones,
-- clases privadas, sesiones sueltas, casilleros, barra y tienda y otros
-- (eventos, renta de espacios, patrocinios); gastos por categoría y por área.
--   1. Otros ingresos que no pasan por cobros ni punto de venta.
--   2. Presupuesto mensual por rubro.
--   3. Estado de resultados (base efectivo), utilidad por área y alumnos
--      facturados por mes (para ingreso, costo y utilidad por alumno).
--   4. Libro de ingresos y egresos para el contador.
--   5. Cierre de mes: saldo real en bancos contra el estimado y candado
--      para que no se muevan los gastos de un mes ya cerrado.
-- Solo Dirección y Administración. Reabrir un mes: solo Dirección.
-- ════════════════════════════════════════════════════════════════════

insert into public.settings (key, value, description) values
  ('finanzas', '{"reparto":"ingresos","meta_margen_pct":15}',
   'Finanzas: cómo se reparten los gastos generales entre áreas (ingresos o alumnos) y margen de utilidad meta (%)')
on conflict (key) do nothing;

-- ─────────────────────────────────────────────────────────────
-- 1. Otros ingresos
-- ─────────────────────────────────────────────────────────────
create table public.other_income (
  id          uuid primary key default gen_random_uuid(),
  received_on date not null default public.today_mx(),
  category    text not null default 'otros' check (category in ('eventos','renta_espacios','patrocinios','otros')),
  concept     text not null,
  amount      numeric(12,2) not null check (amount > 0),
  method      text not null default 'transferencia' check (method in ('transferencia','efectivo','tarjeta','cheque','deposito')),
  department  text references public.departments(code),
  reference   text,
  notes       text,
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);
create index on public.other_income (received_on);
alter table public.other_income enable row level security;
create policy "dirección ve otros ingresos" on public.other_income for select to authenticated using (public.is_manager());
create policy "dirección captura otros ingresos" on public.other_income for insert to authenticated with check (public.is_manager());
create policy "dirección edita otros ingresos" on public.other_income for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "dirección borra otros ingresos" on public.other_income for delete to authenticated using (public.is_manager());

-- ─────────────────────────────────────────────────────────────
-- 2. Presupuesto: un monto por rubro y mes
-- ─────────────────────────────────────────────────────────────
create table public.budget_lines (
  year      int not null check (year between 2020 and 2100),
  kind      text not null check (kind in ('ingreso','gasto')),
  category  text not null,
  month     int not null check (month between 1 and 12),
  amount    numeric(12,2) not null default 0 check (amount >= 0),
  updated_by uuid references public.profiles(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (year, kind, category, month)
);
alter table public.budget_lines enable row level security;
create policy "dirección ve presupuesto" on public.budget_lines for select to authenticated using (public.is_manager());
create policy "dirección captura presupuesto" on public.budget_lines for insert to authenticated with check (public.is_manager());
create policy "dirección edita presupuesto" on public.budget_lines for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "dirección borra presupuesto" on public.budget_lines for delete to authenticated using (public.is_manager());

-- ─────────────────────────────────────────────────────────────
-- 3. Cierre de mes
-- ─────────────────────────────────────────────────────────────
create table public.month_closings (
  month              text primary key check (month ~ '^\d{4}-\d{2}$'),
  bank_balance       numeric(14,2),
  estimated_balance  numeric(14,2),
  totals             jsonb not null default '{}',
  notes              text,
  closed_by          uuid references public.profiles(id) on delete set null default auth.uid(),
  closed_at          timestamptz not null default now()
);
alter table public.month_closings enable row level security;
create policy "dirección ve cierres" on public.month_closings for select to authenticated using (public.is_manager());

create or replace function public.mes_cerrado(p_fecha date)
returns boolean language sql stable security definer set search_path = public as $$
  select p_fecha is not null and exists (select 1 from public.month_closings where month = to_char(p_fecha, 'YYYY-MM'))
$$;

-- Candado: lo pagado o cobrado en un mes cerrado ya no se mueve
create or replace function public.candado_mes_cerrado()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_old date; v_new date;
begin
  if tg_table_name = 'payables' then
    v_old := case when tg_op <> 'INSERT' and old.status = 'pagada' then old.paid_on end;
    v_new := case when tg_op <> 'DELETE' and new.status = 'pagada' then new.paid_on end;
  elsif tg_table_name = 'other_income' then
    v_old := case when tg_op <> 'INSERT' then old.received_on end;
    v_new := case when tg_op <> 'DELETE' then new.received_on end;
  end if;
  if public.mes_cerrado(v_old) or public.mes_cerrado(v_new) then
    raise exception 'El mes de % ya está cerrado. Para corregirlo, Dirección debe reabrirlo en Finanzas → Cierre de mes.',
      to_char(coalesce(v_new, v_old), 'MM/YYYY');
  end if;
  return coalesce(new, old);
end $$;
create trigger candado_mes_payables before insert or update or delete on public.payables
  for each row execute function public.candado_mes_cerrado();
create trigger candado_mes_otros before insert or update or delete on public.other_income
  for each row execute function public.candado_mes_cerrado();

-- ─────────────────────────────────────────────────────────────
-- 4. Clasificación de ingresos
-- ─────────────────────────────────────────────────────────────
create or replace function public.fin_rubro_ingreso(p_period text, p_desc text, p_dept text, p_amount numeric)
returns text language sql immutable as $$
  select case
    when p_amount < 0 then 'descuentos'
    when p_dept in ('cafeteria', 'tienda') then 'barra_tienda'
    when p_period is not null then 'mensualidades'
    when p_desc ilike 'Inscripci%' then 'inscripciones'
    when p_desc ilike 'Clase privada%' then 'privadas'
    when p_desc ilike 'Renta de casillero%' then 'casilleros'
    when p_dept is not null then 'sesiones'
    else 'otros' end
$$;

-- Área de una compra de mantenimiento (las demás son gasto general)
create or replace function public.fin_area_compra(p_area text)
returns text language sql immutable as $$
  select case p_area when 'alberca' then 'natacion' when 'gimnasio' then 'oberfit' end
$$;

-- Movimientos de dinero ya ocurridos, uno por renglón, con rubro y área.
-- Base efectivo: cuenta lo cobrado y lo pagado en la fecha en que pasó.
create or replace function public.fin_movimientos(p_desde date, p_hasta date)
returns table(fecha date, tipo text, rubro text, area text, concepto text, tercero text, forma text, referencia text, monto numeric, origen text, ref_id uuid)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'Solo Dirección o Administración ven las finanzas'; end if;
  return query
  -- Pagos de familias repartidos entre los conceptos del cargo
  with pay as (
    select p.id, p.amount, p.method, p.reference, p.charge_id, (p.paid_at at time zone 'America/Mexico_City')::date d, f.name fam
      from public.payments p left join public.families f on f.id = p.family_id
     where p.status = 'aprobado' and (p.paid_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
  ), items as (
    select ci.charge_id, ci.department, ci.description, ci.amount, c.period, c.concept,
           sum(ci.amount) over (partition by ci.charge_id) tot
      from public.charge_items ci join public.charges c on c.id = ci.charge_id
     where ci.charge_id in (select charge_id from pay where charge_id is not null)
  )
  select pay.d, 'ingreso'::text, public.fin_rubro_ingreso(i.period, i.description, i.department, i.amount), i.department,
         coalesce(i.description, 'Pago'), pay.fam, pay.method, pay.reference,
         round(pay.amount * i.amount / i.tot, 2), 'pago'::text, pay.id
    from pay join items i on i.charge_id = pay.charge_id and i.tot > 0
  union all
  select pay.d, 'ingreso', 'otros', null, 'Pago sin concepto', pay.fam, pay.method, pay.reference, pay.amount, 'pago', pay.id
    from pay where pay.charge_id is null or not exists (select 1 from items i where i.charge_id = pay.charge_id and i.tot > 0)
  -- Barra y tienda cobradas al momento (lo que se carga a cuenta entra cuando la familia paga)
  union all
  select (s.created_at at time zone 'America/Mexico_City')::date, 'ingreso', 'barra_tienda',
         case when si.category = 'barra' then 'cafeteria' else 'tienda' end,
         'Ticket ' || s.folio, null, s.method, null,
         round(sum(si.total) * s.total / nullif(s.subtotal, 0), 2), 'venta', s.id
    from public.sales s join public.sale_items si on si.sale_id = s.id
   where s.status = 'pagada' and s.method <> 'cuenta' and s.total > 0
     and (s.created_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
   group by s.id, si.category
  -- Otros ingresos capturados a mano
  union all
  select o.received_on, 'ingreso', o.category, o.department, o.concept, null, o.method, o.reference, o.amount, 'otro_ingreso', o.id
    from public.other_income o where o.received_on between p_desde and p_hasta
  -- Cuentas pagadas
  union all
  select py.paid_on, 'egreso', py.category, py.department, py.concept, coalesce(sp.name, py.payee), py.paid_method,
         coalesce(py.invoice_number, py.reference), py.amount, 'cuenta', py.id
    from public.payables py left join public.suppliers sp on sp.id = py.supplier_id
   where py.status = 'pagada' and py.paid_on between p_desde and p_hasta
  -- Compras de mantenimiento pagadas
  union all
  select pu.paid_at, 'egreso', case when pu.area = 'alberca' then 'alberca' else 'mantenimiento' end, public.fin_area_compra(pu.area),
         'Compra de mantenimiento', sp.name, null, pu.invoice_number, pu.total, 'compra', pu.id
    from public.purchases pu left join public.suppliers sp on sp.id = pu.supplier_id
   where pu.status = 'pagada' and pu.paid_at between p_desde and p_hasta;
end $$;

-- Totales por mes, tipo, rubro y área (lo que usan el tablero y los reportes)
create or replace function public.fin_resumen(p_desde date, p_hasta date)
returns table(mes text, tipo text, rubro text, area text, monto numeric)
language sql stable security definer set search_path = public as $$
  select to_char(fecha, 'YYYY-MM'), tipo, rubro, area, sum(monto)
    from public.fin_movimientos(p_desde, p_hasta)
   group by 1, 2, 3, 4
$$;

-- Alumnos con mensualidad en cada mes, por área (para ingreso y costo por alumno)
create or replace function public.fin_alumnos(p_desde date, p_hasta date)
returns table(mes text, area text, alumnos int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'Solo Dirección o Administración ven las finanzas'; end if;
  return query
  select c.period, coalesce(ci.department, 'general'), count(distinct ci.member_id)::int
    from public.charges c join public.charge_items ci on ci.charge_id = c.id
   where c.period between to_char(p_desde, 'YYYY-MM') and to_char(p_hasta, 'YYYY-MM')
     and c.status <> 'cancelado' and ci.member_id is not null and ci.amount > 0
   group by rollup (c.period, coalesce(ci.department, 'general'))
  having c.period is not null;
end $$;

-- El flujo de caja también suma los otros ingresos
create or replace function public.flujo_movimientos(p_desde date, p_hasta date)
returns table(fecha date, tipo text, categoria text, concepto text, monto numeric)
language sql stable security definer set search_path = public as $$
  select (p.paid_at at time zone 'America/Mexico_City')::date, 'ingreso', 'cobros', 'Pago ' || coalesce(f.name, ''), p.amount
    from public.payments p left join public.families f on f.id = p.family_id
   where p.status = 'aprobado' and (p.paid_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
  union all
  select (s.created_at at time zone 'America/Mexico_City')::date, 'ingreso', 'barra_tienda', 'Ticket ' || s.folio, s.total
    from public.sales s
   where s.status = 'pagada' and s.method <> 'cuenta' and s.total > 0 and (s.created_at at time zone 'America/Mexico_City')::date between p_desde and p_hasta
  union all
  select o.received_on, 'ingreso', 'cobros', o.concept, o.amount
    from public.other_income o where o.received_on between p_desde and p_hasta
  union all
  select py.paid_on, 'egreso', py.category, py.concept, py.amount
    from public.payables py where py.status = 'pagada' and py.paid_on between p_desde and p_hasta
  union all
  select pu.paid_at, 'egreso', case when pu.area = 'alberca' then 'alberca' else 'mantenimiento' end,
         'Compra ' || coalesce(sp.name, '') || coalesce(' · ' || pu.invoice_number, ''), pu.total
    from public.purchases pu left join public.suppliers sp on sp.id = pu.supplier_id
   where pu.status = 'pagada' and pu.paid_at between p_desde and p_hasta
$$;

-- ─────────────────────────────────────────────────────────────
-- 5. Cerrar y reabrir un mes
-- ─────────────────────────────────────────────────────────────
create or replace function public.cerrar_mes(p_mes text, p_saldo_banco numeric default null, p_notas text default null)
returns public.month_closings language plpgsql security definer set search_path = public as $$
declare
  v_ini date := to_date(p_mes || '-01', 'YYYY-MM-DD'); v_fin date; v_row public.month_closings;
  v_in numeric; v_eg numeric; v_est numeric; cfg jsonb := public.setting('flujo');
begin
  if not public.is_manager() then raise exception 'Solo Dirección o Administración cierran el mes'; end if;
  v_fin := (v_ini + interval '1 month')::date - 1;
  if v_fin >= public.today_mx() then raise exception 'Solo se puede cerrar un mes que ya terminó'; end if;
  select coalesce(sum(monto) filter (where tipo = 'ingreso'), 0), coalesce(sum(monto) filter (where tipo = 'egreso'), 0)
    into v_in, v_eg from public.fin_movimientos(v_ini, v_fin);
  if cfg->>'fecha_saldo' is not null and (cfg->>'fecha_saldo')::date <= v_fin then
    select (cfg->>'saldo_inicial')::numeric + coalesce(sum(case when tipo = 'ingreso' then monto else -monto end), 0) into v_est
      from public.flujo_movimientos(((cfg->>'fecha_saldo')::date) + 1, v_fin);
  end if;
  insert into public.month_closings (month, bank_balance, estimated_balance, totals, notes)
  values (p_mes, p_saldo_banco, round(v_est, 2),
          jsonb_build_object('ingresos', v_in, 'gastos', v_eg, 'utilidad', v_in - v_eg,
                             'por_cobrar_vencido', (select coalesce(sum(amount), 0) from public.charges where status = 'vencido'),
                             'por_pagar_vencido', (select coalesce(sum(amount), 0) from public.payables where status = 'pendiente' and due_date <= v_fin)),
          nullif(btrim(coalesce(p_notas, '')), ''))
  on conflict (month) do update set bank_balance = excluded.bank_balance, estimated_balance = excluded.estimated_balance,
         totals = excluded.totals, notes = excluded.notes, closed_by = auth.uid(), closed_at = now()
  returning * into v_row;
  insert into public.audit_log (table_name, record_id, action, changed_by, new_data)
  values ('month_closings', p_mes, 'cerrar_mes', auth.uid(), to_jsonb(v_row));
  return v_row;
end $$;

create or replace function public.reabrir_mes(p_mes text, p_motivo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'direccion' then raise exception 'Solo Dirección puede reabrir un mes cerrado'; end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then raise exception 'Escribe el motivo para reabrir el mes'; end if;
  delete from public.month_closings where month = p_mes;
  insert into public.audit_log (table_name, record_id, action, changed_by, new_data)
  values ('month_closings', p_mes, 'reabrir_mes', auth.uid(), jsonb_build_object('motivo', p_motivo));
end $$;

-- ─────────────────────────────────────────────────────────────
-- Permisos
-- ─────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  foreach f in array array[
    'fin_movimientos(date, date)', 'fin_resumen(date, date)', 'fin_alumnos(date, date)',
    'cerrar_mes(text, numeric, text)', 'reabrir_mes(text, text)', 'mes_cerrado(date)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['flujo_movimientos(date, date)', 'candado_mes_cerrado()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;

grant select, insert, update, delete on public.other_income, public.budget_lines to authenticated;
grant select on public.month_closings to authenticated;
