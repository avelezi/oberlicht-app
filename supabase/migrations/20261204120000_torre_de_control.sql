-- ════════════════════════════════════════════════════════════════════
-- Torre de control de uso (solo Dirección)
--   · usage_sessions: una visita a la plataforma (desde que abre hasta 30 min sin actividad)
--   · usage_events: cada pantalla abierta, cada acción guardada, cada pregunta al copiloto y cada uso de IA
--   · La app escribe con uso_iniciar / uso_evento / uso_latido (cada quien solo en sus sesiones).
--   · torre_uso arma todo el tablero; torre_persona da la bitácora de una persona;
--     get_uso_resumen es la versión corta para el copiloto.
--   · Los datos de ejemplo van marcados is_demo y se ven aparte («Ejemplo»).
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.usage_sessions (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid references public.profiles(id) on delete cascade,
  started_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  device       text not null default 'computadora' check (device in ('celular', 'tableta', 'computadora')),
  os           text,
  browser      text,
  installed    boolean not null default false,
  screens      int not null default 0,
  actions      int not null default 0,
  is_demo      boolean not null default false,
  -- Solo para datos de ejemplo de personas sin cuenta (familias demo)
  demo_name    text,
  demo_role    public.app_role,
  demo_depts   text[]
);
create index if not exists usage_sessions_started_idx on public.usage_sessions (is_demo, started_at);
create index if not exists usage_sessions_profile_idx on public.usage_sessions (profile_id, started_at);

create table if not exists public.usage_events (
  id         bigint generated always as identity primary key,
  session_id uuid not null references public.usage_sessions(id) on delete cascade,
  at         timestamptz not null default now(),
  kind       text not null check (kind in ('pantalla', 'accion', 'copiloto', 'ia')),
  path       text,
  screen     text,
  detail     text
);
create index if not exists usage_events_session_idx on public.usage_events (session_id, at);

alter table public.usage_sessions enable row level security;
alter table public.usage_events enable row level security;
-- Sin políticas de escritura: nadie escribe directo (RLS). Dirección puede leer; la app usa las funciones de abajo
create policy usage_sessions_direccion on public.usage_sessions for select using (public.my_role() = 'direccion');
create policy usage_events_direccion on public.usage_events for select using (public.my_role() = 'direccion');

-- ── Registro desde la app ─────────────────────────────────────────────

create or replace function public.uso_iniciar(p_device text, p_os text, p_browser text, p_installed boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null then return null; end if;
  insert into public.usage_sessions (profile_id, device, os, browser, installed)
  values (auth.uid(),
          case when p_device in ('celular', 'tableta', 'computadora') then p_device else 'computadora' end,
          left(p_os, 40), left(p_browser, 40), coalesce(p_installed, false))
  returning id into v;
  return v;
end $$;

create or replace function public.uso_evento(p_session uuid, p_kind text, p_path text, p_screen text, p_detail text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('pantalla', 'accion', 'copiloto', 'ia') then return false; end if;
  update public.usage_sessions
     set last_seen_at = now(),
         screens = screens + (p_kind = 'pantalla')::int,
         actions = actions + (p_kind <> 'pantalla')::int
   where id = p_session and profile_id = auth.uid() and last_seen_at > now() - interval '35 minutes';
  if not found then return false; end if;  -- sesión vencida: la app abre otra
  insert into public.usage_events (session_id, kind, path, screen, detail)
  values (p_session, p_kind, left(p_path, 120), left(p_screen, 80), left(p_detail, 240));
  return true;
end $$;

create or replace function public.uso_latido(p_session uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.usage_sessions set last_seen_at = now()
   where id = p_session and profile_id = auth.uid() and last_seen_at > now() - interval '35 minutes';
  return found;
end $$;

-- ── Tablero ───────────────────────────────────────────────────────────

create or replace function public.torre_uso(p_desde date, p_hasta date, p_demo boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  tz constant text := 'America/Mexico_City';
  -- Los datos de ejemplo se mueven días completos hacia el presente (las horas del día no cambian)
  demo_max timestamptz := (select max(last_seen_at) from public.usage_sessions where is_demo);
  shift interval := case when p_demo and demo_max is not null then make_interval(days => floor(extract(epoch from now() - demo_max) / 86400)::int) else '0' end;
  ahora timestamptz := case when p_demo and demo_max is not null then demo_max + shift else now() end;
  res jsonb;
begin
  if coalesce(public.my_role()::text, '') <> 'direccion' then
    raise exception 'Solo Dirección puede ver la Torre de control';
  end if;

  with ses_all as (
    select s.id, s.profile_id, s.started_at + shift as started_at, s.last_seen_at + shift as last_seen_at,
           s.device, coalesce(s.os, 'Otro') as os, coalesce(s.browser, 'Otro') as browser, s.installed, s.screens, s.actions,
           coalesce(s.profile_id::text, 'demo:' || s.demo_name) as pkey,
           coalesce(nullif(p.full_name, ''), p.email, s.demo_name, 'Sin nombre') as nombre,
           coalesce(p.role, s.demo_role, 'titular') as rol,
           coalesce((select array_agg(pd.department order by pd.department) from public.profile_departments pd where pd.profile_id = s.profile_id), s.demo_depts, '{}') as deptos,
           greatest(1, extract(epoch from (s.last_seen_at - s.started_at)) / 60.0) as minutos
      from public.usage_sessions s left join public.profiles p on p.id = s.profile_id
     where s.is_demo = p_demo
  ),
  ses as (select * from ses_all where (started_at at time zone tz)::date between p_desde and p_hasta),
  ev as (
    select e.kind, e.path, e.screen, e.detail, e.at + shift as at, s.pkey, s.nombre, s.rol
      from public.usage_events e join ses s on s.id = e.session_id
  ),
  personas as (
    select s.pkey, min(s.profile_id::text) as profile_id, min(s.nombre) as nombre, min(s.rol::text) as rol, min(s.deptos) as deptos,
           min(s.started_at) as primera, max(s.last_seen_at) as ultima, count(*) as sesiones,
           count(distinct (s.started_at at time zone tz)::date) as dias, round(sum(s.minutos)) as minutos,
           sum(s.screens) as pantallas, sum(s.actions) as acciones,
           mode() within group (order by s.device) as dispositivo,
           bool_or(s.installed) as instalada,
           max(s.last_seen_at) > ahora - interval '5 minutes' as en_linea
      from ses s group by s.pkey
  ),
  fav as (
    select distinct on (pkey) pkey, screen from (select pkey, screen, count(*) n from ev where kind = 'pantalla' and screen is not null group by 1, 2) x
     order by pkey, n desc
  )
  select jsonb_build_object(
    'desde', p_desde, 'hasta', p_hasta, 'demo', p_demo,
    'kpis', jsonb_build_object(
      'personas', (select count(*) from personas),
      'personal', (select count(*) from personas where rol <> 'titular'),
      'familias', (select count(*) from personas where rol = 'titular'),
      'sesiones', (select count(*) from ses),
      'minutos_promedio', (select round(avg(minutos)::numeric, 1) from ses),
      'minutos_total', (select round(sum(minutos)) from ses),
      'pantallas', (select count(*) from ev where kind = 'pantalla'),
      'acciones', (select count(*) from ev where kind = 'accion'),
      'copiloto', (select count(*) from ev where kind = 'copiloto'),
      'ia', (select count(*) from ev where kind = 'ia'),
      'en_linea', (select count(distinct pkey) from ses_all where last_seen_at > ahora - interval '5 minutes'),
      'hoy', (select count(distinct pkey) from ses_all where (started_at at time zone tz)::date = (ahora at time zone tz)::date),
      'semana', (select count(distinct pkey) from ses_all where started_at > ahora - interval '7 days'),
      'mes', (select count(distinct pkey) from ses_all where started_at > ahora - interval '30 days'),
      'celular_pct', (select round(100.0 * count(*) filter (where device <> 'computadora') / nullif(count(*), 0)) from ses),
      'instalada_pct', (select round(100.0 * count(*) filter (where installed) / nullif(count(*), 0)) from ses)
    ),
    -- Cuentas que existen contra las que se usan
    'cuentas', case when p_demo then jsonb_build_object(
        'personal', (select count(*) from public.profiles where email like '%@demo.oberlicht.mx') + (select count(distinct demo_name) from public.usage_sessions where is_demo and demo_role is not null and demo_role <> 'titular'),
        'familias', (select count(*) from public.families where external_id like 'DEMO-%'),
        'personal_usan', (select count(distinct pkey) from ses_all where rol <> 'titular' and started_at > ahora - interval '30 days'),
        'familias_usan', (select count(distinct pkey) from ses_all where rol = 'titular' and started_at > ahora - interval '30 days'),
        'nunca', (select count(*) from public.families where external_id like 'DEMO-%') - (select count(distinct pkey) from ses_all where rol = 'titular'))
      else jsonb_build_object(
        'personal', (select count(*) from public.profiles where active and role <> 'titular' and coalesce(email, '') not like '%@demo.oberlicht.mx'),
        'familias', (select count(*) from public.profiles where active and role = 'titular'),
        'personal_usan', (select count(distinct pkey) from ses_all where rol <> 'titular' and started_at > ahora - interval '30 days'),
        'familias_usan', (select count(distinct pkey) from ses_all where rol = 'titular' and started_at > ahora - interval '30 days'),
        'nunca', (select count(*) from public.profiles p join auth.users u on u.id = p.id
                   where p.active and u.last_sign_in_at is null and coalesce(p.email, '') not like '%@demo.oberlicht.mx'))
      end,
    'por_dia', (select coalesce(jsonb_agg(jsonb_build_object('dia', d::date,
                   'personas', (select count(distinct pkey) from ses where (started_at at time zone tz)::date = d::date),
                   'sesiones', (select count(*) from ses where (started_at at time zone tz)::date = d::date)) order by d), '[]')
                  from generate_series(p_desde, p_hasta, interval '1 day') d),
    'por_rol', (select coalesce(jsonb_agg(x order by (x->>'personas')::int desc), '[]') from (
                  select jsonb_build_object('rol', rol, 'personas', count(distinct pkey), 'sesiones', count(*), 'minutos', round(sum(minutos))) x
                    from ses group by rol) t),
    'por_area', (select coalesce(jsonb_agg(jsonb_build_object('area', area, 'personas', n) order by n desc), '[]') from (
                  select unnest(deptos) area, count(distinct pkey) n from ses group by 1) t),
    'dispositivos', (select coalesce(jsonb_agg(jsonb_build_object('nombre', device, 'n', n) order by n desc), '[]') from (select device, count(*) n from ses group by 1) t),
    'sistemas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', os, 'n', n) order by n desc), '[]') from (select os, count(*) n from ses group by 1) t),
    'navegadores', (select coalesce(jsonb_agg(jsonb_build_object('nombre', browser, 'n', n) order by n desc), '[]') from (select browser, count(*) n from ses group by 1) t),
    'pantallas', (select coalesce(jsonb_agg(jsonb_build_object('pantalla', screen, 'ruta', ruta, 'vistas', n, 'personas', pe) order by n desc), '[]') from (
                  select coalesce(screen, path) screen, min(path) ruta, count(*) n, count(distinct pkey) pe from ev where kind = 'pantalla' group by 1 order by 3 desc limit 40) t),
    'horas', (select coalesce(jsonb_agg(jsonb_build_object('dow', dw, 'hour', hr, 'visitas', n)), '[]') from (
                  select extract(isodow from at at time zone tz)::int dw, extract(hour from at at time zone tz)::int hr, count(*) n from ev group by 1, 2) t),
    'acciones_top', (select coalesce(jsonb_agg(jsonb_build_object('accion', detail, 'n', n) order by n desc), '[]') from (
                  select detail, count(*) n from ev where kind = 'accion' and detail is not null group by 1 order by 2 desc limit 12) t),
    'copiloto_ultimas', (select coalesce(jsonb_agg(jsonb_build_object('pregunta', detail, 'nombre', nombre, 'rol', rol, 'at', at) order by at desc), '[]') from (
                  select detail, nombre, rol, at from ev where kind = 'copiloto' order by at desc limit 15) t),
    'copiloto_personas', (select count(distinct pkey) from ev where kind = 'copiloto'),
    'personas_lista', (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('favorita', f.screen) order by p.ultima desc), '[]')
                         from personas p left join fav f on f.pkey = p.pkey),
    -- Cuentas reales que no han usado la plataforma en el periodo
    'sin_uso', case when p_demo then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object('nombre', coalesce(nullif(p.full_name, ''), p.email), 'rol', p.role,
                    'ultimo_acceso', u.last_sign_in_at) order by u.last_sign_in_at desc nulls last), '[]')
                  from public.profiles p join auth.users u on u.id = p.id
                 where p.active and coalesce(p.email, '') not like '%@demo.oberlicht.mx'
                   and not exists (select 1 from ses where ses.profile_id = p.id)) end
  ) into res;
  return res;
end $$;

-- Bitácora de una persona (clave = id de perfil, o «demo:Nombre» para datos de ejemplo)
create or replace function public.torre_persona(p_key text, p_desde date, p_hasta date, p_demo boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  tz constant text := 'America/Mexico_City';
  demo_max timestamptz := (select max(last_seen_at) from public.usage_sessions where is_demo);
  shift interval := case when p_demo and demo_max is not null then make_interval(days => floor(extract(epoch from now() - demo_max) / 86400)::int) else '0' end;
begin
  if coalesce(public.my_role()::text, '') <> 'direccion' then raise exception 'Solo Dirección puede ver la Torre de control'; end if;
  return jsonb_build_object(
    'sesiones', (select coalesce(jsonb_agg(jsonb_build_object('inicio', s.started_at + shift, 'fin', s.last_seen_at + shift, 'dispositivo', s.device,
                   'sistema', s.os, 'navegador', s.browser, 'instalada', s.installed, 'pantallas', s.screens, 'acciones', s.actions) order by s.started_at desc), '[]')
                 from public.usage_sessions s
                where s.is_demo = p_demo and coalesce(s.profile_id::text, 'demo:' || s.demo_name) = p_key
                  and ((s.started_at + shift) at time zone tz)::date between p_desde and p_hasta),
    'eventos', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
                 select jsonb_build_object('at', e.at + shift, 'tipo', e.kind, 'pantalla', e.screen, 'detalle', e.detail) x
                   from public.usage_events e join public.usage_sessions s on s.id = e.session_id
                  where s.is_demo = p_demo and coalesce(s.profile_id::text, 'demo:' || s.demo_name) = p_key
                    and ((e.at + shift) at time zone tz)::date between p_desde and p_hasta
                  order by e.at desc limit 150) t)
  );
end $$;

-- Versión corta para el copiloto
create or replace function public.get_uso_resumen(p_dias int default 7, p_demo boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; d int := greatest(1, least(coalesce(p_dias, 7), 365));
begin
  r := public.torre_uso(public.today_mx() - (d - 1), public.today_mx(), p_demo);
  return jsonb_build_object(
    'periodo_dias', d, 'datos_de_ejemplo', p_demo,
    'personas_que_usaron', r->'kpis'->'personas', 'personal', r->'kpis'->'personal', 'familias', r->'kpis'->'familias',
    'en_linea_ahora', r->'kpis'->'en_linea', 'usaron_hoy', r->'kpis'->'hoy', 'sesiones', r->'kpis'->'sesiones',
    'minutos_promedio_por_sesion', r->'kpis'->'minutos_promedio', 'preguntas_al_copiloto', r->'kpis'->'copiloto',
    'porcentaje_desde_celular', r->'kpis'->'celular_pct', 'cuentas', r->'cuentas',
    'por_rol', r->'por_rol',
    'pantallas_mas_usadas', (select coalesce(jsonb_agg(x), '[]') from (select x from jsonb_array_elements(r->'pantallas') x limit 8) t),
    'personas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', x->'nombre', 'rol', x->'rol', 'ultimo_uso', x->'ultima', 'sesiones', x->'sesiones', 'minutos', x->'minutos')), '[]')
                   from (select x from jsonb_array_elements(r->'personas_lista') x limit 30) t),
    'sin_uso_en_el_periodo', r->'sin_uso'
  );
end $$;

comment on function public.get_uso_resumen(int, boolean) is
  'Torre de control (solo Dirección): cuántas personas usaron la plataforma en los últimos p_dias días (por defecto 7), quién está en línea, sesiones, minutos, uso por rol, pantallas más usadas, preguntas al copiloto, uso desde celular, cuentas sin usar y la lista de personas con su último uso. p_demo=true devuelve los datos de ejemplo.';
comment on function public.torre_uso(date, date, boolean) is 'Tablero completo de la Torre de control de uso para un rango de fechas (solo Dirección).';
comment on function public.torre_persona(text, date, date, boolean) is 'Sesiones y bitácora de pantallas/acciones de una persona en la Torre de control (solo Dirección).';

revoke all on function public.uso_iniciar(text, text, text, boolean), public.uso_evento(uuid, text, text, text, text), public.uso_latido(uuid),
  public.torre_uso(date, date, boolean), public.torre_persona(text, date, date, boolean), public.get_uso_resumen(int, boolean) from public, anon;
grant execute on function public.uso_iniciar(text, text, text, boolean), public.uso_evento(uuid, text, text, text, text), public.uso_latido(uuid),
  public.torre_uso(date, date, boolean), public.torre_persona(text, date, date, boolean), public.get_uso_resumen(int, boolean) to authenticated;
