-- ════════════════════════════════════════════════════════════════════
-- Datos demo de la «Torre de control» (uso de la plataforma). Requiere 01 y 02.
--   · 45 días de uso inventado del personal demo (@demo.oberlicht.mx), dos
--     directivos de ejemplo sin cuenta y 62 familias demo (sin cuenta).
--   · Pantallas, horarios, dispositivos y acciones típicos de cada puesto;
--     preguntas al copiloto en los últimos 20 días.
--   · Todo va marcado usage_sessions.is_demo = true: la Torre lo muestra solo en
--     la vista «Ejemplo» y nunca se mezcla con el uso real.
--   · Se borra con 99_borrar_demo.sql.
-- ════════════════════════════════════════════════════════════════════
do $$
declare
  hoy timestamptz := date_trunc('minute', now());
  p record; d int; k int; n int; j int;
  v_sid uuid; t timestamptz; t0 timestamptz; dev text; os text; br text; inst boolean;
  pr float; scr text[]; acc text[]; preg text[]; hrs int[]; pick text; nact int; nscr int;
begin
  if exists (select 1 from public.usage_sessions where is_demo) then
    raise notice 'Los datos demo de uso ya estaban cargados'; return;
  end if;
  perform setseed(0.31);

  for p in
    -- Personal demo con cuenta
    select pr0.id as pid, null::text as dname, pr0.role::text as rol, null::text[] as depts, 0.0 as eng
      from public.profiles pr0 where pr0.email like '%@demo.oberlicht.mx'
    union all
    -- Directivos de ejemplo (sin cuenta)
    select null, 'Roberto Salinas (ejemplo)', 'direccion', '{}'::text[], 0.0
    union all
    select null, 'Carmen Ríos (ejemplo)', 'administracion', '{}'::text[], 0.0
    union all
    -- Familias demo (sin cuenta): cada una con su propio nivel de uso; una de cada tres no usa la app
    select null, 'Familia ' || f.name, 'titular', '{}'::text[], case when random() < 0.35 then 0 else 0.04 + random() * 0.42 end
      from (select distinct on (name) name, external_id from public.families where external_id like 'DEMO-%' order by name, external_id) f
     order by 2 nulls first limit 200
  loop
    -- Pantallas (ruta|nombre, repetidas = más frecuentes), acciones, preguntas y horas de cada puesto
    case p.rol
      when 'direccion' then
        scr := '{/|Consola central,/|Consola central,/|Consola central,/analiticas|Analíticas,/analiticas|Analíticas,/finanzas|Finanzas y contabilidad,/finanzas|Finanzas y contabilidad,/socios|Socios y familias,/cobros|Cobros,/flujo|Flujo de caja y pagos,/encuestas|Satisfacción (encuestas),/retencion|Retención,/personal|Personal y permisos,/reportes|Reportes,/torre-control|Torre de control}';
        acc := '{Aviso publicado,Permisos actualizados,Presupuesto guardado,Mensaje enviado}';
        preg := '{¿Cuánto cobramos esta semana?,¿Cuántas familias están en riesgo de baja?,¿Qué grupos tienen lugares libres?,Muéstrame la utilidad por área de noviembre,¿Cuántos alumnos nuevos hubo este mes?,¿Quién no ha pagado diciembre?}';
        hrs := '{8,9,10,11,12,13,16,17,18,20,21}'; pr := 0.85;
      when 'administracion' then
        scr := '{/|Consola central,/cobros|Cobros,/cobros|Cobros,/cobros|Cobros,/finanzas|Finanzas y contabilidad,/flujo|Flujo de caja y pagos,/flujo|Flujo de caja y pagos,/facturacion|Facturación (CFDI),/socios|Socios y familias,/planes|Planes y precios,/venta|Punto de venta,/reportes|Reportes}';
        acc := '{Pago registrado,Pago registrado,Factura emitida,Gasto registrado,Cuenta por pagar programada,Recordatorio enviado}';
        preg := '{Registra el pago de la familia Cruz,¿Qué facturas faltan por timbrar?,¿Qué pagos vencen esta semana?,Genera el reporte de cobranza del mes}';
        hrs := '{8,9,9,10,11,12,13,14,16,17}'; pr := 0.92;
      when 'recepcion' then
        scr := '{/entrada|Registrar entrada,/entrada|Registrar entrada,/entrada|Registrar entrada,/entrada|Registrar entrada,/socios|Socios y familias,/socios|Socios y familias,/cobros|Cobros,/cobros|Cobros,/venta|Punto de venta,/reservas|Reservas,/casilleros|Casilleros,/prospectos|Prospectos y pruebas,/familias|Ficha de familia}';
        acc := '{Entrada registrada,Entrada registrada,Entrada registrada,Pago registrado,Venta cobrada,Casillero asignado,Prospecto registrado,Clase de prueba agendada}';
        preg := '{Registra la entrada de Mateo García,¿La familia Salazar tiene adeudo?,Agenda una clase de prueba de natación el sábado,¿Hay lugar en ballet de 5 a 7 años?}';
        hrs := '{6,7,7,8,9,10,12,15,16,17,17,18,19,20}'; pr := 0.97;
      when 'coordinador' then
        scr := '{/|Consola central,/asistencia|Pasar lista,/asistencia|Pasar lista,/niveles|Niveles y grupos,/niveles|Niveles y grupos,/evaluar|Evaluar habilidades,/rutinas|Rutinas con IA,/clases|Horario de clases,/analiticas|Analíticas,/socios|Socios y familias,/grupos|Grupo}';
        acc := '{Asistencia guardada,Evaluación guardada,Rutina aprobada,Alumno cambiado de grupo}';
        preg := '{¿Qué grupos de natación están llenos?,¿Qué alumnos faltaron más de 3 veces este mes?,Prepara una rutina de crol para nivel 3}';
        hrs := '{7,8,9,10,11,16,17,18,19}'; pr := 0.8;
      when 'coach' then
        scr := '{/|Mi día,/|Mi día,/asistencia|Pasar lista,/asistencia|Pasar lista,/asistencia|Pasar lista,/evaluar|Evaluar habilidades,/rutinas|Rutinas con IA,/biblioteca|Biblioteca de ejercicios,/escuela-coaches|Escuela de coaches,/progreso-club|Progreso y retos}';
        acc := '{Asistencia guardada,Asistencia guardada,Evaluación guardada,Aplauso enviado}';
        preg := '{Pasa lista de mi grupo de las 5,¿Quién de mi grupo está listo para subir de nivel?,Dame una rutina de calentamiento de 10 minutos}';
        hrs := '{6,7,8,9,15,16,16,17,17,18,19}'; pr := 0.75;
      when 'ventas' then
        scr := '{/venta|Punto de venta,/venta|Punto de venta,/venta|Punto de venta,/venta|Punto de venta,/productos|Productos e inventario,/productos|Productos e inventario,/prospectos|Prospectos y pruebas}';
        acc := '{Venta cobrada,Venta cobrada,Venta cobrada,Entrada de inventario registrada}';
        preg := '{¿Qué productos se están acabando?,¿Cuánto vendió la barra hoy?}';
        hrs := '{7,8,9,10,11,12,13,17,18,19}'; pr := 0.9;
      when 'mantenimiento' then
        scr := '{/mantenimiento|Mantenimiento,/mantenimiento|Mantenimiento,/mantenimiento|Mantenimiento,/avisos|Avisos}';
        acc := '{Bitácora de alberca guardada,Orden de trabajo cerrada,Bitácora de alberca guardada}';
        preg := '{Registra cloro 1.5 y pH 7.4 en la alberca,¿Qué tareas de mantenimiento vencen esta semana?}';
        hrs := '{6,7,8,10,12,14,16}'; pr := 0.8;
      else -- familias
        scr := '{/|Inicio,/|Inicio,/|Inicio,/mis-clases|Clases e inscripciones,/reservas|Reservar,/reservas|Reservar,/mis-pagos|Pagos y facturas,/mis-pagos|Pagos y facturas,/progreso|Mi progreso y retos,/progreso|Mi progreso y retos,/en-casa|En casa y eventos,/mi-cuenta|Mi familia}';
        acc := '{Reserva confirmada,Reserva confirmada,Encuesta contestada,Aviso de falta enviado,Reposición agendada}';
        preg := '{¿A qué hora es la clase de mi hijo el jueves?,¿Cuánto debo este mes?,Reserva una sesión de Oberfit mañana a las 7,¿Cómo va el progreso de Sofía en natación?}';
        hrs := '{7,7,8,9,12,14,15,17,18,19,19,20,20,21,22}'; pr := p.eng;
    end case;

    -- Dispositivo habitual de la persona
    dev := case p.rol
      when 'coach' then (case when random() < 0.85 then 'celular' else 'computadora' end)
      when 'mantenimiento' then 'celular'
      when 'ventas' then 'tableta'
      when 'recepcion' then 'computadora'
      when 'administracion' then 'computadora'
      when 'titular' then (case when random() < 0.86 then 'celular' when random() < 0.4 then 'tableta' else 'computadora' end)
      else (case when random() < 0.55 then 'computadora' else 'celular' end) end;
    os := case dev when 'celular' then (case when random() < 0.57 then 'iOS' else 'Android' end)
                   when 'tableta' then (case when random() < 0.6 then 'iPadOS' else 'Android' end)
                   else (case when random() < 0.6 then 'Windows' else 'macOS' end) end;
    br := case when os in ('iOS', 'iPadOS') then 'Safari' when os = 'Android' then 'Chrome'
               when os = 'Windows' then (case when random() < 0.7 then 'Chrome' else 'Edge' end)
               else (case when random() < 0.5 then 'Safari' else 'Chrome' end) end;
    inst := dev <> 'computadora' and random() < (case when p.rol = 'titular' then 0.55 else 0.45 end);

    for d in 0..44 loop
      -- Fines de semana: menos personal administrativo, más familias
      continue when extract(isodow from hoy - make_interval(days => d)) = 7 and p.rol not in ('titular', 'recepcion', 'mantenimiento');
      continue when extract(isodow from hoy - make_interval(days => d)) = 6 and p.rol in ('administracion', 'direccion') and random() < 0.7;
      -- Las familias se fueron sumando poco a poco (adopción)
      continue when random() > pr * (case when p.rol = 'titular' then 0.55 + 0.45 * (44 - d) / 44.0 else 1 end);
      n := case p.rol when 'recepcion' then 2 + (random() * 2)::int when 'coach' then 1 + (random() < 0.4)::int when 'titular' then 1 + (random() < 0.15)::int else 1 + (random() < 0.5)::int end;
      for k in 1..n loop
        t0 := (date_trunc('day', (hoy - make_interval(days => d)) at time zone 'America/Mexico_City') + make_interval(hours => hrs[1 + floor(random() * array_length(hrs, 1))::int], mins => floor(random() * 59)::int))
              at time zone 'America/Mexico_City';
        continue when t0 > hoy - interval '2 minutes';
        -- de vez en cuando cambia de dispositivo
        insert into public.usage_sessions (profile_id, started_at, last_seen_at, device, os, browser, installed, is_demo, demo_name, demo_role, demo_depts)
        values (p.pid, t0, t0, case when random() < 0.12 and dev <> 'computadora' and p.rol <> 'titular' then 'computadora' else dev end, os, br, inst, true,
                p.dname, case when p.pid is null then p.rol::public.app_role end, case when p.pid is null then p.depts end)
        returning id into v_sid;
        t := t0; nscr := 0; nact := 0;
        for j in 1..(case when p.rol = 'titular' then 1 + floor(random() * 5)::int else 2 + floor(random() * 10)::int end) loop
          pick := scr[1 + floor(random() * array_length(scr, 1))::int];
          insert into public.usage_events (session_id, at, kind, path, screen) values (v_sid, t, 'pantalla', split_part(pick, '|', 1), split_part(pick, '|', 2));
          nscr := nscr + 1;
          t := t + make_interval(secs => 15 + floor(random() * 200)::int);
          if random() < (case when p.rol in ('recepcion', 'ventas') then 0.7 when p.rol = 'titular' then 0.25 else 0.4 end) then
            insert into public.usage_events (session_id, at, kind, path, screen, detail)
            values (v_sid, t, 'accion', split_part(pick, '|', 1), split_part(pick, '|', 2), acc[1 + floor(random() * array_length(acc, 1))::int]);
            nact := nact + 1; t := t + make_interval(secs => 5 + floor(random() * 60)::int);
          end if;
          if p.rol in ('coach', 'coordinador') and split_part(pick, '|', 1) = '/rutinas' and random() < 0.35 then
            insert into public.usage_events (session_id, at, kind, path, screen, detail) values (v_sid, t, 'ia', '/rutinas', 'Rutinas con IA', 'Rutina generada con IA');
            nact := nact + 1; t := t + make_interval(secs => 20 + floor(random() * 40)::int);
          end if;
          if d < 20 and random() < (case when p.rol = 'titular' then 0.04 else 0.12 end) then
            insert into public.usage_events (session_id, at, kind, path, screen, detail)
            values (v_sid, t, 'copiloto', split_part(pick, '|', 1), split_part(pick, '|', 2), preg[1 + floor(random() * array_length(preg, 1))::int]);
            nact := nact + 1; t := t + make_interval(secs => 10 + floor(random() * 50)::int);
          end if;
          exit when t > hoy;
        end loop;
        update public.usage_sessions set last_seen_at = least(hoy, t + make_interval(secs => floor(random() * 120)::int)), screens = nscr, actions = nact where id = v_sid;
      end loop;
    end loop;
  end loop;

  -- «En línea ahora»: las sesiones que terminaron cerca de la última quedan abiertas en ese momento
  update public.usage_sessions set last_seen_at = (select max(last_seen_at) from public.usage_sessions where is_demo)
   where is_demo and last_seen_at > (select max(last_seen_at) from public.usage_sessions where is_demo) - interval '20 minutes';

  update public.settings set value = value || '{"uso": true}' where key = 'demo_data';
end $$;

select 'Datos demo de uso cargados' as resultado,
       (select count(*) from public.usage_sessions where is_demo) as sesiones,
       (select count(*) from public.usage_events e join public.usage_sessions s on s.id = e.session_id where s.is_demo) as eventos;
