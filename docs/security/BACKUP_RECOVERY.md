# Respaldos y recuperación · Oberlicht

| Concepto | Valor actual | Objetivo |
|---|---|---|
| Respaldo de BD | Diario automático de Supabase Pro (retención 7 días) | + exportación semanal cifrada fuera de Supabase (copia inmutable) |
| PITR | No activado | Activar (RPO ≤ 5 min) antes de cobrar en línea |
| RPO | 24 h | ≤ 1 h |
| RTO | No probado | ≤ 4 h |
| Storage (facturas, videos) | Sin copia independiente | Copia semanal a almacenamiento externo |
| Código | GitHub | ✅ |
| Configuración | `netlify.toml`, migraciones en repo | ✅ |

Estrategia objetivo 3-2-1-1-0: 3 copias, 2 medios, 1 fuera del proveedor, 1 inmutable, 0 errores en la verificación.

## Prueba de restauración (registrar cada vez)

| Fecha | Qué se restauró | Dónde | Resultado | Tiempo | Responsable |
|---|---|---|---|---|---|
| — | **Pendiente: primera prueba** | Proyecto Supabase temporal | — | — | Alfonso |

Procedimiento: crear proyecto temporal → restaurar el respaldo más reciente → correr `supabase/tests/seguridad_rls.sql` y contar familias/cobros → anotar resultado → borrar el proyecto temporal.
