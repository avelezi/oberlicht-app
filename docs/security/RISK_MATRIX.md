# Matriz de riesgos · Oberlicht

Escala 1–5 · Riesgo = Probabilidad × Impacto · Fecha 2026-12-04 · Dueño por defecto: Alfonso (Dirección / producto).

| ID | Riesgo | P | I | Inh. | Control | Residual | Estado | Dueño |
|---|---|---|---|---|---|---|---|---|
| R-01 | Familia modifica campos internos de su ficha (estado, número, token) — OB-01 | 4 | 3 | 12 | Trigger `proteger_campos_familia` / `proteger_campos_socio` | 3 | Corregido y aplicado en prod (4-dic) | Alfonso |
| R-02 | Familia se inscribe a evento como pagada / con medalla — OB-02 | 3 | 2 | 6 | Trigger `proteger_inscripcion_evento` | 2 | Corregido y aplicado en prod (4-dic) | Alfonso |
| R-03 | Sondeo de cupones / nivel / bloqueo de otras familias — OB-03 | 3 | 2 | 6 | Chequeo de permiso en funciones | 2 | Corregido y aplicado en prod (4-dic) | Alfonso |
| R-04 | anon con permisos residuales sobre tablas y funciones — OB-05 | 2 | 4 | 8 | Revocar todo a anon salvo `solicitar_prueba` | 1 | Corregido y aplicado en prod (4-dic) | Alfonso |
| R-05 | Abuso de costo de IA / cargas gigantes — OB-07/08 | 3 | 3 | 9 | `ia_cupo`, límites de tamaño, validación | 3 | Corregido en PR, por desplegar funciones | Alfonso |
| R-06 | Robo de cuenta de personal (sin MFA, sin HIBP) | 3 | 5 | 15 | Supabase Auth; **pendiente** MFA TOTP obligatorio para Dirección/Administración/Recepción, HIBP, contraseña ≥ 12 | 15 → 6 con MFA | **Abierto** | Alfonso |
| R-07 | Auth Site URL en localhost (enlaces de recuperación rotos o redirigidos) | 3 | 3 | 9 | Configurar Site URL y Redirect URLs exactas | 2 | **Abierto** | Alfonso |
| R-08 | Datos de salud y de menores enviados a proveedor de IA | 3 | 4 | 12 | Redacción de campos de salud/pago antes de la IA; confirmación humana | 6 | Parcial: falta DPA/retención cero con Anthropic y aviso de privacidad | Alfonso |
| R-09 | Dependencia `xlsx@0.18.5` con prototype pollution y ReDoS (sin parche en npm) | 2 | 3 | 6 | Solo la usan Dirección/Administración para importar archivos propios | 4 | **Aceptado temporalmente hasta 2027-01-31**: migrar a `xlsx` 0.20.3 de cdn.sheetjs.com o a `exceljs` | Alfonso |
| R-10 | Sin aviso de privacidad ni consentimiento expreso para datos de salud (LFPDPPP 2025) | 4 | 4 | 16 | Redactar aviso integral y consentimiento en alta de familia | 16 | **Abierto (requiere validación jurídica)** | Club / jurídico |
| R-11 | Respaldos sin prueba de restauración; sin PITR (RPO 24 h) | 2 | 5 | 10 | Respaldos diarios de Supabase Pro | 10 | **Abierto** | Alfonso |
| R-12 | Multi-club (SaaS) sin aislamiento por tenant | 1 hoy / 5 al vender | 5 | 5–25 | Diseño `club_id` + RLS + pruebas de cruce antes del 2º cliente | — | Requisito de diseño | Alfonso |
| R-13 | Bitácora de auditoría modificable por dueños de BD y no cubre ventas/cierres | 2 | 3 | 6 | `audit_log` por trigger | 6 | Abierto (mejora) | Alfonso |
| R-14 | Relleno masivo de /prueba (bots) | 3 | 2 | 6 | Dedupe por teléfono + límite global/hora | 3 | Corregido en PR; CAPTCHA pendiente | Alfonso |
| R-15 | Imágenes del pipeline sin fijar por digest | 2 | 3 | 6 | Versiones fijadas donde se pudo | 4 | Parcial | Alfonso |
