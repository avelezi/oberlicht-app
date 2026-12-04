# Oberlicht · Reglas para agentes y desarrolladores

Este repo sigue el estándar de ciberseguridad **"at"** (ASVS 5.0 nivel 2 mínimo; nivel 3 en pagos, autenticación y paneles de Dirección). Antes de cambiar algo, lee `docs/security/THREAT_MODEL.md`.

## Stack
Vite + React 19 + TypeScript + Tailwind · Supabase (Postgres con RLS, Auth, Storage, Edge Functions en Deno) · Netlify (estático + encabezados) · IA: API de Anthropic solo desde Edge Functions.

## Reglas no negociables
1. **La autorización vive en la base de datos**: RLS en toda tabla nueva (`enable row level security` + políticas por rol con `is_staff()`, `is_front_office()`, `is_manager()`, `my_family_ids()`, `has_department()`). El frontend solo oculta.
2. **Funciones `security definer`**: siempre `set search_path = public`, validar permiso al inicio (`raise exception` o filtro por rol) y `revoke … from public, anon` + `grant … to authenticated` explícito. Nunca derivar permisos de parámetros.
3. **Campos sensibles de fila** (estado, número, tokens, montos, pagado): protégelos con trigger si la tabla la escribe una familia (ver `proteger_campos_familia`).
4. **anon** solo puede ejecutar `solicitar_prueba`. No otorgues nada nuevo a anon.
5. **Sin secretos** en código, migraciones, logs ni prompts. La llave de IA y el service role viven solo en secrets de Supabase. `.env*` está en `.gitignore`.
6. **IA**: toda acción del Copiloto la confirma la persona; las lecturas pasan por RLS con la sesión del usuario; los campos de salud y pago se quitan antes de enviar a la IA (`CAMPOS_PRIVADOS` en `src/lib/copiloto.ts`); cupo por hora con `ia_cupo()`.
7. **Datos demo**: solo ficticios (`is_demo`, `@demo.oberlicht.mx`, `DEMO-`). Nunca copies datos reales a demo, pruebas o capturas.
8. **HTML**: no uses `dangerouslySetInnerHTML` salvo con `miniMarkdown` (escapa primero). Enlaces externos con `rel="noopener noreferrer"`.
9. Dominio externo nuevo (PAC, pagos, mapas) ⇒ agrégalo a la CSP en `netlify.toml` de forma explícita.
10. Pide aprobación de Alfonso antes de aplicar migraciones de permisos/esquema en producción, cambiar Auth o secretos.

## Comandos
- `npm ci && npm run lint && npm run build`
- Pruebas de autorización: `supabase/tests/seguridad_rls.sql` (corre en transacción con ROLLBACK; todas las filas deben salir `ok = true`). Guarda la salida en `security/evidence/`.
- Pipeline: `.github/workflows/seguridad.yml` (gitleaks, Semgrep, npm audit/OSV, SBOM CycloneDX).

## Zonas sensibles
`supabase/migrations/*seguridad*`, `*endurecer*`, funciones de cobro (`registrar_pago`, `vender_pos`, `cerrar_mes`), `supabase/functions/*` (llaves de IA y service role), `src/lib/copiloto.ts`, `src/lib/auth.tsx`, `netlify.toml`.

Al agregar una pantalla nueva, súmala también a `src/lib/manual.ts` y a la matriz de `docs/security/SECURITY_CHECKLIST.md` si toca datos C3/C4.
