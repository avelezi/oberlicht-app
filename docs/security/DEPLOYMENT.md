# Despliegue, verificación y rollback · Oberlicht

## Orden para cambios de seguridad (este PR)
1. **Migración** `20261204180000_endurecimiento_seguridad.sql` en Supabase (SQL Editor o `execute_sql`, en partes si es necesario). Registrar versión en `supabase_migrations.schema_migrations`.
2. Correr `supabase/tests/seguridad_rls.sql` ⇒ todas las filas `ok = true`; guardar salida en `security/evidence/`.
3. **Edge Functions** `copiloto`, `generar-rutina`, `importar-video` (dependen de `ia_cupo`; desplegarlas antes de la migración las haría fallar cerrado = IA no disponible).
4. Secret opcional `OBERLICHT_ORIGINS` si hay dominio propio.
5. **Netlify**: deploy de la app (encabezados y `tema.js`).
6. Verificación: abrir /login, /prueba, entrar como Dirección y como familia demo; consola sin errores de CSP; preguntar algo al Copiloto; generar una rutina.

## Rollback
- App: en Netlify, "Publish deploy" del despliegue anterior (inmediato).
- Edge Functions: volver a desplegar la versión anterior desde el commit previo.
- Migración: es aditiva. Para revertir el comportamiento:
  ```sql
  drop trigger if exists families_proteger_campos on public.families;
  drop trigger if exists members_proteger_campos on public.members;
  drop trigger if exists event_entries_proteger on public.event_entries;
  -- permisos de anon: no revertir salvo incidente funcional en /prueba
  ```
  `cupon_calcular`, `nivel_actual`, `family_is_blocked` y `solicitar_prueba` se restauran re-ejecutando su definición de la migración anterior.

## Reglas generales
- Toda migración es revisada en PR, idempotente y probada primero dentro de `begin … rollback`.
- No se despliega con el pipeline `seguridad` en rojo.
- Datos demo solo con scripts de `supabase/demo/` (marcados `is_demo`).
