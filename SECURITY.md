# Política de seguridad · Oberlicht

Oberlicht es la plataforma de operación de clubes deportivos (primer cliente: club Oberlicht). Procesa datos personales de familias y **menores de edad**, datos de salud (alergias, notas médicas), pagos y datos fiscales. Se trata como sistema de **alto impacto**.

## Versiones soportadas

| Versión | Soporte de seguridad |
|---|---|
| `main` desplegada en https://oberlicht-app.netlify.app | ✅ |
| Ramas de PR / despliegues de vista previa | Solo hasta que se fusionan |

## Cómo reportar una vulnerabilidad

- No abras un issue público ni compartas datos de socios en el reporte.
- Escribe al responsable técnico del proyecto (Dirección del club / Vixionere) por el canal privado acordado. **Pendiente:** definir un buzón dedicado (p. ej. `seguridad@…`) y publicarlo en `public/.well-known/security.txt` (RFC 9116).
- Incluye: qué encontraste, pasos para reproducir, impacto y, si aplica, la URL o pantalla.

## Tiempos de respuesta (SLA)

| Severidad efectiva (CVSS v4 + explotabilidad + exposición) | Acuse | Corrección en producción |
|---|---|---|
| Crítica o explotada (KEV) expuesta a Internet | 24 h (mitigación) | 72 h |
| Alta | 2 días hábiles | 15 días |
| Media | 5 días hábiles | 60 días |
| Baja | 10 días hábiles | 120 días o siguiente ciclo |

Excepciones solo con aceptación de riesgo documentada en `docs/security/RISK_MATRIX.md` (dueño, justificación, control compensatorio y fecha de expiración).

## Documentación

`docs/security/`: modelo de amenazas, matriz de riesgos, checklist ASVS/OWASP, privacidad, infraestructura, despliegue, respaldos, respuesta a incidentes y matriz de cumplimiento. Evidencia en `security/evidence/`.
