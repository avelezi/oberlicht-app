# Requisitos de infraestructura · Oberlicht

## Arquitectura actual (sin servidores propios)

```
Internet → Netlify CDN (TLS 1.2/1.3, HSTS, CSP) → app estática
Internet → Supabase (TLS) → PostgREST/RPC → Postgres con RLS (sin acceso directo a la BD desde Internet salvo pooler con contraseña)
Edge Functions (Deno) → API Anthropic (TLS) · Storage · CDN de videos (allowlist)
Administración: panel de Supabase y Netlify con cuentas nominativas + MFA
```

| Componente | Requisito | Estado |
|---|---|---|
| Netlify | Encabezados de `netlify.toml`; HTTPS forzado; dominio propio con HSTS cuando se configure | ✅ tras despliegue |
| Supabase · Auth | Site URL = dominio de producción; Redirect URLs exactas (sin comodines amplios); MFA TOTP para personal; protección de contraseñas filtradas; longitud mínima 12; confirmación de correo | ❌ pendiente (R-06, R-07) |
| Supabase · BD | RLS en todas las tablas; `anon` sin privilegios salvo `solicitar_prueba`; contraseña de BD fuerte y rotada; sin conexiones externas no usadas | 🟡 |
| Supabase · Storage | `facturas-compras` privado; `academia` público solo lectura | ✅ |
| Supabase · Secrets | `ANTHROPIC_API_KEY` (u homólogos), `OBERLICHT_ORIGINS`; service role nunca en el cliente | ✅ |
| Cuentas de consola | Supabase, Netlify, GitHub, Anthropic con MFA, sin cuentas compartidas, revisión trimestral | ⚖️ por confirmar |
| GitHub | Rama `main` protegida: PR obligatorio, 1 revisor, checks de `seguridad.yml` requeridos; secret scanning y Dependabot alerts activados | ❌ pendiente |
| Dominio | Cuando el club use dominio propio: DNSSEC si el registrador lo permite, CAA hacia el emisor de Netlify | ➖ |

Puertos: no hay puertos propios abiertos; todo es HTTPS 443 de proveedores administrados. Segmentación por entorno: hoy un solo proyecto (producción). **Recomendado** antes de más clientes: proyecto Supabase de staging separado y datos sintéticos.
