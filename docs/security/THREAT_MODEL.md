# Modelo de amenazas · Oberlicht

Versión 1 · 2026-12-04 · Revisar en cada release mayor, al integrar pagos/PAC y tras cualquier incidente.

## 1. Alcance y contexto

Plataforma web/PWA para operar un club deportivo familiar (natación, gimnasio, ballet, gimnasia, terapia, nutrición, barra y tienda). Expuesta a Internet. Usuarios: personal del club con 7 roles (dirección, administración, recepción, coordinador, coach, ventas, mantenimiento) y familias (rol `titular`). Visión: SaaS multi-club.

## 2. Diagrama de flujo de datos

```mermaid
flowchart LR
  subgraph Internet
    F[Familia - navegador/PWA]
    P[Personal - navegador/PWA]
    V[Visitante anónimo /prueba]
  end
  subgraph Netlify["Netlify CDN (TLS, CSP, HSTS)"]
    SPA[App estática React]
  end
  subgraph Supabase["Supabase · us-east-1"]
    AUTH[Auth - JWT]
    REST[PostgREST / RPC]
    DB[(Postgres + RLS)]
    ST[(Storage: academia pública, facturas-compras privada)]
    EF[Edge Functions: copiloto, generar-rutina, importar-video]
  end
  ANT[API Anthropic - IA]
  CDN[CDN externo de videos - cloudfront]
  F & P & V -->|HTTPS| SPA
  F & P -->|JWT| AUTH
  F & P -->|JWT + anon key| REST --> DB
  V -->|anon key: solo solicitar_prueba| REST
  P -->|JWT| EF
  EF -->|llave IA en secrets| ANT
  EF -->|service role solo con token de mantenimiento| DB
  EF -->|allowlist cloudfront| CDN
  EF --> ST
  P -->|JWT| ST
```

**Límites de confianza:** (1) Internet ↔ Netlify/Supabase; (2) navegador ↔ base de datos (todo lo que llega del cliente es no confiable; RLS decide); (3) Edge Function ↔ proveedor de IA (salida del modelo = entrada no confiable); (4) Edge Function con service role (solo flujo de mantenimiento con token de un uso); (5) futuro: PAC y procesador de pagos.

## 3. Activos y clasificación

| Activo | Clase | Dónde |
|---|---|---|
| Llave de IA, service role, JWT secret, tokens de mantenimiento | **C4** | Secrets de Supabase |
| Token de tarjeta (`families.card_token`) | **C4** (tokenizado por PSP; sin PAN) | `families` |
| Notas médicas, alergias de socios (muchos menores) | **C3 sensible** (datos de salud, LFPDPPP) | `members` |
| Nombre, fecha de nacimiento, teléfono, domicilio, RFC, fotos, asistencia, progreso de menores | **C3** | `families`, `members`, `attendance`, `progress_*` |
| Pagos, cargos, facturas, ventas, flujo de caja, nómina en cuentas por pagar | **C3** | `payments`, `charges`, `invoices`, `sales`, `payables` |
| Bitácora de auditoría, registro de uso | C3 | `audit_log`, `usage_*` |
| Catálogos (niveles, grupos, horarios), biblioteca de ejercicios y videos | C2 / C1 | varias / bucket `academia` público |

## 4. STRIDE por elemento

| Elemento | Amenaza | Control actual |
|---|---|---|
| Auth (S) | Robo de credenciales, credential stuffing | Supabase Auth, rate limit de Auth; **pendiente**: MFA para personal, protección de contraseñas filtradas (HIBP), Site URL correcta |
| PostgREST (T/E) | Familia modifica campos internos o datos de otra familia; escalar rol | RLS en 100% de tablas; trigger `protect_profile_role`; triggers `proteger_campos_familia/socio/inscripcion_evento` (OB-01/02) |
| RPC SECURITY DEFINER (E) | Función sin chequeo de permiso | Todas validan rol o delegan; `search_path` fijo; anon sin ejecución (OB-03/04/05) |
| Vistas (I) | Saltarse RLS por vista | Todas con `security_invoker=true` |
| Storage (I/T) | Facturas expuestas o reemplazo de videos | `facturas-compras` privado con políticas por rol; `academia` público solo lectura, escritura por coordinación |
| Edge Functions (D/E) | Abuso de costo de IA, payloads gigantes, CORS abierto | `ia_cupo` por persona/hora, límite de tamaño, validación de esquema, CORS por origen (OB-07/08) |
| IA (I/T) | Prompt injection vía datos; fuga de datos sensibles al proveedor | Confirmación humana de toda acción; lecturas con RLS del usuario; campos de salud/pago redactados; instrucciones de "datos ≠ instrucciones" |
| SPA (T/I) | XSS, clickjacking, inyección de scripts | React con auto-escape, `miniMarkdown` escapa antes de formatear, CSP sin `unsafe-inline` en scripts, `frame-ancestors 'none'` |
| Auditoría (R) | Negar un cobro o cambio | `audit_log` por trigger en cargos, pagos y perfiles; **pendiente**: inmutabilidad/encadenamiento y extender a ventas y cierres |
| /prueba pública (D) | Relleno masivo de prospectos | Dedupe por teléfono + límite global por hora (OB-06); **pendiente**: CAPTCHA |

## 5. Casos de abuso de negocio

1. Familia se desbloquea por adeudo cambiando `families.status` → **corregido** (OB-01).
2. Familia se inscribe a un evento como "pagado" o con medalla → **corregido** (OB-02).
3. Enumeración de cupones válidos por familias → **corregido** (OB-03).
4. Recepción anula/edita pagos sin rastro → RLS: solo manager corrige pagos; auditoría por trigger. Pendiente: separación de funciones (quien cobra no cancela) y step-up.
5. Cierre de mes reabierto para maquillar cifras → `reabrir_mes` solo Dirección; pendiente: alerta.
6. Extracción masiva de padrón por personal (exportar Excel) → acceso por rol; pendiente: registro y alerta de exportaciones.
7. Abuso del Copiloto para consumir la llave de IA → **corregido** con cupo (OB-07).
8. Prompt injection en notas de familia para que el Copiloto cobre/cancele → toda acción requiere confirmación humana con resumen.
9. Futuro multi-club: un club lee datos de otro → hoy un solo tenant; **requisito** antes de vender: `club_id` en todas las tablas derivado del JWT + RLS + pruebas de cruce (ver RISK_MATRIX R-12).
