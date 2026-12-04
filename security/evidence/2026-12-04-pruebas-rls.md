# Evidencia · Pruebas de autorización en la base de datos

- Fecha: 2026-12-04 (America/Mexico_City)
- Proyecto: Supabase `zkksdbyirlvzlrxnlnks` (producción), base del commit de la rama `claude/project-thread-pidkri`
- Método: migración `20261204180000_endurecimiento_seguridad.sql` + `supabase/tests/seguridad_rls.sql` dentro de **una sola transacción con ROLLBACK** (no dejó cambios; verificado después: trigger, tabla `ia_uso` y ajuste `ia_limites` no existen).
- Identidades simuladas con `set local role` + `request.jwt.claims`: una familia titular real, un coach activo y el rol anónimo.

## Antes de la migración (estado actual de producción)

| Prueba | Resultado |
|---|---|
| Titular cambia `families.status` y `families.number` de su propia ficha | **Permitido** (1 fila) → hallazgo OB-01 |
| Titular ejecuta `procesar_lista_espera()` | Permitido (es idempotente y `rutina_diaria` ya lo hace para cualquier sesión) → informativo |
| Titular sondea `cupon_calcular('XXXX', …)` sin familia | Responde si el cupón existe → hallazgo OB-03 |
| Titular se sube de rol a dirección | Bloqueado («Solo Dirección o Administración pueden cambiar roles») |
| Titular ve familias / perfiles | Solo la suya (1) / solo el suyo (1) |
| Asesor de Supabase | 9 funciones con search_path mutable, 7 funciones SECURITY DEFINER ejecutables por anon, protección de contraseñas filtradas apagada |

## Después de la migración (en transacción, 22 de 22 en verde)

| # | Prueba | ok | Detalle |
|---|---|---|---|
| 1 | titular ve solo sus familias | ✅ | 1 |
| 2 | titular no ve otra familia (BOLA) | ✅ | 0 |
| 3 | titular no edita otra familia | ✅ | 0 filas |
| 4 | titular no ve cobros ajenos | ✅ | 0 |
| 5 | titular no ve personal ajeno | ✅ | 1 (el suyo) |
| 6 | titular sí edita datos de contacto propios | ✅ | 1 fila |
| 7 | OB-01 titular no cambia estado/número | ✅ | bloqueado por trigger |
| 8 | OB-01 titular no cambia token de tarjeta | ✅ | bloqueado por trigger |
| 9 | titular no se sube de rol | ✅ | bloqueado |
| 10 | OB-03 titular no sondea cupones sin familia | ✅ | «No tienes permiso…» |
| 11 | OB-07 titular sin cupo de rutina IA | ✅ | false |
| 12 | OB-07 titular no lee ia_uso | ✅ | 0 |
| 13 | OB-02 inscripción a evento no se marca pagada | ✅ | paid=false |
| 14 | OB-07 coach con cupo de rutina IA | ✅ | true |
| 15 | coach no edita configuración (BFLA) | ✅ | 0 filas |
| 16 | coach no se sube de rol | ✅ | bloqueado |
| 17 | OB-05 anon no lee familias | ✅ | permission denied |
| 18 | OB-05 anon no lee socios | ✅ | permission denied |
| 19 | OB-05 anon solo ejecuta solicitar_prueba | ✅ | — |
| 20 | todas las tablas con RLS | ✅ | — |
| 21 | vistas con security_invoker | ✅ | — |
| 22 | OB-04 funciones con search_path fijo | ✅ | — |

No verificado aquí: la prueba de «nivel_actual de socio ajeno» no produjo fila porque la familia de comparación no tiene socios; repetir con datos demo cuando se aplique.
