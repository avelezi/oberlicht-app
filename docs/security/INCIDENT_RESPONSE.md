# Respuesta a incidentes · Oberlicht

Basado en NIST SP 800-61r3 / CSF 2.0 (Respond, Recover).

## Roles
| Rol | Quién | Contacto |
|---|---|---|
| Responsable del incidente | Alfonso (Dirección / producto) | por definir en privado |
| Dueña del club / vocera | Dirección general del club | por definir |
| Soporte técnico | Vixionere / Claude con autorización | hilo del proyecto |
| Proveedores | Supabase, Netlify, Anthropic | soporte de cada consola |

## Severidad
- **S1**: fuga de datos de menores/salud/pago, toma de cuenta de Dirección, ransomware o borrado.
- **S2**: acceso indebido acotado, abuso de IA con costo alto, caída > 4 h.
- **S3**: vulnerabilidad sin explotación, caída corta.

## Pasos
1. **Contener** (minutos): desactivar el usuario afectado en Personal; rotar la llave expuesta; en Supabase pausar la Edge Function o revocar sesiones; en Netlify regresar al deploy anterior.
2. **Preservar evidencia**: exportar `audit_log`, `usage_events`, logs de Supabase/Netlify del periodo; no borrar nada.
3. **Erradicar y recuperar**: corregir causa, restaurar desde respaldo si hubo alteración, correr pruebas de seguridad.
4. **Notificar**: si se afectan significativamente derechos patrimoniales o morales de los titulares, informar **sin dilación** a las familias afectadas (LFPDPPP) ⚖️; registrar en la bitácora de vulneraciones.
5. **Lecciones aprendidas** en ≤ 10 días; actualizar THREAT_MODEL y RISK_MATRIX.

## Playbooks rápidos
- **Fuga de llave de IA / service role**: rotar en Supabase (Settings → API / Secrets) → redeploy de funciones → revisar consumo en consola de Anthropic.
- **Cuenta de personal comprometida**: desactivar perfil → cerrar sesiones (Auth → Users → Sign out) → revisar `audit_log` de cobros/cambios de rol → restablecer con MFA.
- **Abuso de IA**: bajar `settings.ia_limites` o poner `copiloto_familias=false`; quitar el secret de IA si es grave (la app sigue funcionando sin IA).
- **Spam en /prueba**: bajar `settings.prospectos.web_max_por_hora`.

## Bitácora de vulneraciones
| Fecha | Descripción | Datos/titulares | Acciones | Notificación |
|---|---|---|---|---|
| — | sin incidentes registrados | — | — | — |

Simulacro: al menos una vez al año.
