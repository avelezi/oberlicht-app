# Checklist de seguridad · ASVS 5.0 L2 + OWASP Top 10:2025 + API 2023 + LLM 2026

✅ cumple con evidencia · 🟡 parcial · ❌ no cumple · ➖ no aplica. Evidencia en `security/evidence/`.

## OWASP Top 10:2025
| Cat. | Control | Estado | Evidencia / acción |
|---|---|---|---|
| A01 Control de acceso | RLS en todas las tablas, vistas `security_invoker` | ✅ | pruebas 1–5, 20–21 |
| A01 | BOLA entre familias | ✅ | pruebas 2–4 |
| A01 | BOPLA (campos internos) | ✅ tras migración | pruebas 7–8, 13 |
| A01 | BFLA (funciones de personal) | ✅ | prueba 15; revisión de 119 RPC |
| A01 | SSRF en `importar-video` | ✅ | allowlist `*.cloudfront.net`, sin redirecciones, timeout |
| A02 Configuración | CSP, HSTS, nosniff, frame-ancestors, Referrer/Permissions-Policy | ✅ tras despliegue | `netlify.toml`; 0 violaciones CSP en /login, /prueba, /instalar |
| A02 | CORS explícito en Edge Functions | ✅ tras despliegue | `OBERLICHT_ORIGINS` |
| A02 | anon mínimo | ✅ tras migración | pruebas 17–19 |
| A03 Cadena de suministro | Lockfile, `npm ci --ignore-scripts`, SCA, SBOM, Dependabot | 🟡 | xlsx con vulnerabilidad alta (R-09); imágenes CI por tag |
| A04 Criptografía | TLS (Netlify/Supabase), hash de tokens de mantenimiento SHA-256 | ✅ | — |
| A05 Inyección | Sin SQL concatenado en cliente; RPC parametrizadas; React auto-escape; `miniMarkdown` escapa | ✅ | revisión de código |
| A06 Diseño | Límite global /prueba; cupo IA; flujos de estado en RPC | 🟡 | CAPTCHA pendiente |
| A07 Autenticación | MFA personal, HIBP, política de contraseñas | ❌ | R-06 (configuración en Supabase Auth) |
| A08 Integridad | Webhooks firmados | ➖ hoy | aplicar al integrar pagos/PAC |
| A09 Registro y alertas | `audit_log`, registro de uso | 🟡 | sin alertas ni inmutabilidad (R-13) |
| A10 Condiciones excepcionales | Errores genéricos en Edge Functions, fail-closed en `ia_cupo` | ✅ | código |

## API Security Top 10:2023
API1 ✅ · API2 🟡 (sin MFA) · API3 ✅ · API4 🟡 (cupos IA, límites de PostgREST; sin rate limit propio por IP) · API5 ✅ · API6 🟡 · API7 ✅ · API8 ✅ · API9 🟡 (inventario de RPC en `catalogo.ts`) · API10 ✅ (respuesta de IA validada por esquema e ids de la biblioteca).

## LLM / Agentic 2026
| Riesgo | Estado | Control |
|---|---|---|
| LLM01 / ASI01 Prompt injection | 🟡 | Confirmación humana de acciones; datos ≠ instrucciones en prompts; pedido del coach delimitado |
| LLM02 Información sensible | 🟡 | Redacción de salud/pago; falta DPA con proveedor (R-08) |
| LLM03 / ASI02-03 Agencia excesiva | ✅ | El Copiloto no tiene credenciales propias: actúa con la sesión y RLS del usuario; acciones confirmadas |
| LLM06 Consumo sin límite | ✅ | `ia_cupo`, `max_tokens`, historial de 40 mensajes, tamaño de cuerpo |
| LLM07 Decisiones con efecto económico | ✅ | Ninguna acción se ejecuta sin confirmación |
| LLM08 Contexto oculto | ✅ | Sin secretos en prompts de sistema |
| LLM10 Manejo de salida | ✅ | Rutinas validadas contra ids de biblioteca; Markdown escapado |
