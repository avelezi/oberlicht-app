# Aplicación en producción · 4-dic-2026

Aprobado por Alfonso (tarjeta de decisión «Sí, aplicar todo ahora»). Orden: migración → pruebas → Edge Functions → Netlify.

## 1. Migración
- `20261204180000_endurecimiento_seguridad` aplicada en el proyecto `zkksdbyirlvzlrxnlnks` y registrada en `supabase_migrations.schema_migrations`.

## 2. Pruebas de autorización en vivo
- `supabase/tests/seguridad_rls.sql` en transacción con ROLLBACK: **23 de 23 `ok = true`** (ver `2026-12-04-pruebas-rls.md`).

## 3. Edge Functions (verify_jwt = true)
| Función | Versión | POST con llave anon, Origin ajeno | CORS devuelto |
|---|---|---|---|
| copiloto | 3 | 401 «Inicia sesión» | `https://oberlicht-app.netlify.app` (no refleja el origen ajeno) |
| generar-rutina | 5 | 401 «Inicia sesión» | igual |
| importar-video | 3 | 403 «Solo coordinación y dirección…» | igual |

Prueba hecha con `pg_net` desde la base (el contenedor de trabajo no alcanza supabase.co).

## 4. Netlify
- Deploy `6b1330516cb7170e46ac9457` listo. Encabezados verificados en `/`, `/tema.js` y `/.well-known/security.txt` (todos 200):
  - CSP sin `unsafe-inline` en scripts, `frame-ancestors 'none'`, `object-src 'none'`.
  - HSTS `max-age=31536000; includeSubDomains; preload`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva, COOP `same-origin`.
  - `index.html` carga `/tema.js` (sin script en línea).

## Riesgo residual
Ver `docs/security/RISK_MATRIX.md`: MFA/HIBP en Auth, Site URL, aviso de privacidad, proteger `main`, prueba de restauración y migrar `xlsx` siguen pendientes.
