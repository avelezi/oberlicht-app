# Matriz de cumplimiento · Oberlicht · 2026-12-04

Alcance: rama `claude/project-thread-pidkri` (incluye todo lo de los PR #1–#6) y el proyecto Supabase de producción. Distingue **implementado** (código en el PR), **probado** (con evidencia) y **pendiente**. Todo lo de este PR quedó **aplicado en producción el 4-dic-2026** (migración, 3 Edge Functions y Netlify); evidencia en `security/evidence/2026-12-04-aplicacion-produccion.md`.

## Resumen ejecutivo

| Severidad | Hallazgos | Corregidos en PR | Abiertos |
|---|---|---|---|
| Alta | 3 (OB-01, R-06 sin MFA/HIBP, R-10 sin aviso de privacidad) | 1 | 2 (configuración / jurídico) |
| Media | 6 (OB-03, OB-05, OB-07, OB-08, R-08 IA y datos sensibles, R-09 xlsx) | 4 | 2 |
| Baja | 5 (OB-02, OB-04, OB-06, R-07 Site URL, R-15 CI sin digest) | 3 | 2 |

**Top 5 prioridades**
1. Aplicar la migración y desplegar funciones y app de este PR (cierra OB-01…OB-08).
2. Supabase Auth: MFA para personal, contraseñas filtradas (HIBP), mínimo 12 caracteres, Site URL de producción (R-06, R-07).
3. Aviso de privacidad y consentimiento de datos de salud de menores, con validación jurídica (R-10).
4. Proteger `main` en GitHub con los checks de `seguridad.yml` obligatorios.
5. Primera prueba de restauración de respaldo y evaluar PITR (R-11); migrar `xlsx` (R-09).

## Hallazgos

| ID | Título | CWE | Severidad (CVSS v4 estimado) | Ubicación | Evidencia | Remediación | SLA |
|---|---|---|---|---|---|---|---|
| OB-01 | Familia modifica campos internos de su ficha (estado, número, token, titular) | CWE-915 | Alta (AV:N/AC:L/PR:L · ~7.1) | política «editar familias» | prueba manual previa: titular cambió `status` y `number` (1 fila) | Trigger `proteger_campos_familia` | 15 días |
| OB-02 | Inscripción a evento con `paid=true`/medalla desde el portal | CWE-915 | Baja (~3.5) | política «inscribir a eventos» | revisión de política | Trigger `proteger_inscripcion_evento` | 120 días |
| OB-03 | Funciones consultables por cualquier sesión (cupones, nivel, bloqueo) | CWE-639 | Media (~4.3) | `cupon_calcular`, `nivel_actual`, `family_is_blocked` | prueba previa: cupón responde existencia | Chequeo de permiso | 60 días |
| OB-04 | 9 funciones con search_path mutable | CWE-426 | Baja | asesor Supabase 0011 | asesor | `alter function … set search_path` | 120 días |
| OB-05 | anon con privilegios residuales (tablas y 19 funciones) | CWE-276 | Media (~5.3, mitigado por RLS) | grants por defecto | consulta de privilegios | revocar a anon salvo `solicitar_prueba` | 60 días |
| OB-06 | /prueba sin límite global | CWE-770 | Baja | `solicitar_prueba` | revisión | límite por hora configurable | 120 días |
| OB-07 | IA sin cupo ni restricción de rol (rutinas para familias) | CWE-770 | Media | `generar-rutina`, `copiloto` | revisión | `ia_cupo()` + validación | 60 días |
| OB-08 | Edge Functions con CORS `*`, sin límite de tamaño y con mensajes internos | CWE-942 / CWE-209 | Media | `supabase/functions/*` | revisión | CORS por origen, 413, errores genéricos | 60 días |

## Matriz de controles

| ID | Control | Referencia | Implementación | Evidencia | Resultado | Riesgo residual | Acción y dueño |
|---|---|---|---|---|---|---|---|
| C-01 | RLS en todas las tablas y vistas security_invoker | ASVS V8 · A01 · API1 | migraciones `*_seguridad_rls` y siguientes | pruebas 20–21 | Cumple | Bajo | — |
| C-02 | Aislamiento entre familias (BOLA) | A01 · API1 | políticas con `my_family_ids()` | pruebas 1–5 | Cumple | Bajo | — |
| C-03 | Campos protegidos (BOPLA) | A01 · API3 | `supabase/migrations/20261204180000_endurecimiento_seguridad.sql:16`, `supabase/migrations/20261204180000_endurecimiento_seguridad.sql:70` | pruebas 7, 8, 13 (en transacción y en vivo) | Cumple (en producción) | Bajo | — |
| C-04 | Sin escalamiento de rol | A01 · API5 | trigger `protect_profile_role` | pruebas 9, 16 | Cumple | Bajo | — |
| C-05 | RPC con chequeo de permiso y search_path fijo | A01/A02 · ASVS V8 | `supabase/migrations/20261204180000_endurecimiento_seguridad.sql:85`, `supabase/migrations/20261204180000_endurecimiento_seguridad.sql:6` | revisión de 119 RPC; pruebas 10, 22 | Cumple (en producción) | Bajo | — |
| C-06 | anon mínimo | A02 · CIS | `supabase/migrations/20261204180000_endurecimiento_seguridad.sql:142` | pruebas 17–19 | Cumple (en producción) | Bajo | — |
| C-07 | Encabezados de seguridad y CSP | A02 · ASVS V3 | `netlify.toml:18`, `public/tema.js` | 0 violaciones CSP (Playwright) | Cumple tras desplegar | Bajo (`style-src 'unsafe-inline'`) | Desplegar · Alfonso |
| C-08 | CORS explícito, límites de tamaño, errores genéricos | A02 · A10 · API4 | `supabase/functions/copiloto/index.ts:10` | compilación esbuild OK | Cumple tras desplegar | Bajo | Desplegar · Alfonso |
| C-09 | Validación de entrada por esquema en IA | A05 · LLM01 | `supabase/functions/generar-rutina/index.ts:64` | revisión | Cumple tras desplegar | Bajo | — |
| C-10 | Cupo de IA por persona, fail-closed | LLM06 · API4 | `supabase/migrations/20261204180000_endurecimiento_seguridad.sql:222`, `copiloto/index.ts:160`, `generar-rutina/index.ts:103` | pruebas 11, 12, 14 | Cumple (en producción) | Bajo | — |
| C-11 | Acciones de IA con confirmación humana | LLM03 · LLM07 · ASI02 | `src/lib/copiloto.ts` `requiereConfirmar` | revisión | Cumple | Medio (prompt injection propone, humano decide) | — |
| C-12 | Datos de salud/pago fuera de la IA | LLM02 · LFPDPPP | `src/lib/copiloto.ts:89` | `tsc` OK | Parcial | Medio (filtros sobre esas columnas siguen posibles) | DPA con Anthropic · Alfonso |
| C-13 | SSRF acotado | A01 | `supabase/functions/importar-video/index.ts:72` | revisión | Cumple | Bajo | — |
| C-14 | XSS | A05 · ASVS V1 | React + `miniMarkdown` escapa | revisión de `dangerouslySetInnerHTML` (1 uso) | Cumple | Bajo | — |
| C-15 | Secretos fuera del repo | A04 · ASVS V13 | `.gitignore`, secrets de Supabase | búsqueda de patrones en todo el historial: 0 | Cumple | Bajo | gitleaks en CI |
| C-16 | Pipeline de seguridad | SSDF PW.7/PW.8 · §7.1 | `.github/workflows/seguridad.yml`, `.github/dependabot.yml` | no ejecutado aún (corre al abrir el PR) | Parcial | Medio | Fijar imágenes por digest; checks obligatorios · Alfonso |
| C-17 | SCA sin vulnerabilidades altas | A03 | `package-lock.json` | `npm audit`: 1 alta (xlsx) | No cumple (excepción R-09 hasta 2027-01-31) | Medio | Migrar xlsx · Alfonso |
| C-18 | SBOM | SLSA / CycloneDX | job `sbom` | por generar en CI | Parcial | Bajo | — |
| C-19 | MFA y política de contraseñas | A07 · NIST 800-63-4 | Supabase Auth | asesor: HIBP apagado | No cumple | Alto | Configurar · Alfonso |
| C-20 | Auditoría | A09 | `audit_log` (cargos, pagos, perfiles) | revisión | Parcial | Medio | Ampliar e inmutable |
| C-21 | Límite de automatización en /prueba | A06 · API6 | `supabase/migrations/20261204180000_endurecimiento_seguridad.sql:157` | revisión | Parcial (sin CAPTCHA) | Bajo | — |
| C-22 | Privacidad (aviso, consentimiento, ARCO, retención) | LFPDPPP 2025 | `docs/security/PRIVACY.md` | — | No cumple | Alto | Jurídico + club |
| C-23 | Respaldos probados | CSF RC · CIS 11 | Supabase Pro diario | sin prueba | No cumple | Medio | Prueba de restauración · Alfonso |
| C-24 | security.txt | RFC 9116 | `public/.well-known/security.txt` | build | Parcial (falta buzón dedicado) | Bajo | Definir buzón |
| C-25 | Aislamiento multi-club | §4.1 multi-tenant | — | — | No aplica hoy · obligatorio antes del 2º cliente | — | Diseño · Alfonso |

## No verificado y por qué
- Encabezados en el sitio real: el contenedor no alcanza netlify.app; se validó la CSP con Playwright sobre `vite preview`.
- Semgrep y gitleaks: el entorno bloqueó el registro de reglas y el binario; correrán en GitHub Actions. Sustituto local: búsqueda de patrones de secretos en todo el historial (0 hallazgos).
- Pentest externo: no realizado; recomendado antes de abrir pagos en línea.
- Cumplimiento legal: requiere validación jurídica.
