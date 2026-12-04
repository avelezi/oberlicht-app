# Privacidad y protección de datos · Oberlicht

> No es asesoría legal. Marco aplicable para el club (particular): **LFPDPPP** publicada en el DOF el 20-mar-2025 (vigente desde el 21-mar-2025); autoridad: Secretaría Anticorrupción y Buen Gobierno. Todo lo marcado ⚖️ requiere validación jurídica.

## Inventario de datos personales

| Categoría | Campos | Titulares | Sensible | Finalidad |
|---|---|---|---|---|
| Identificación y contacto | nombre, correo, teléfono, domicilio | adultos y **menores** | No | Inscripción, avisos, cobranza |
| Fecha de nacimiento, género | `members.birthdate`, `gender` | menores | No | Asignar nivel/edad |
| **Salud** | `members.allergies`, `medical_notes`, contacto de emergencia | menores | **Sí** | Seguridad en clase |
| Fiscales | RFC, razón social, régimen, CP, uso CFDI | adultos | No | Facturación CFDI |
| Pago | `card_token`, últimos 4, marca (sin número completo) | adultos | No (financiero) | Cobro recurrente |
| Desempeño | asistencia, habilidades, boletas, rachas, medallas | menores | No | Seguimiento deportivo |
| Imagen | `photo_url` | menores | ⚖️ | Identificación en recepción |
| Prospectos | nombre, teléfono, correo, nombre y fecha de nacimiento del menor | adultos y menores | No | Agendar clase de prueba |
| Uso de la plataforma | sesiones, pantallas, preguntas al Copiloto | personal y familias | No | Mejora y adopción |

## Encargados y transferencias

| Proveedor | Rol | Ubicación | Datos |
|---|---|---|---|
| Supabase | Base de datos, Auth, Storage | EE. UU. (us-east-1) | Todos |
| Netlify | Hospedaje de la app (sin datos personales en servidor) | EE. UU./CDN global | Ninguno persistente |
| Anthropic (API) | IA del Copiloto y rutinas | EE. UU. | Preguntas del personal y resultados de consultas **sin** salud ni pago |
| PAC / procesador de pagos | Por definir | — | Fiscales / pago |

⚖️ Las transferencias internacionales a encargados deben declararse en el aviso de privacidad y cubrirse con contrato (DPA). Con Anthropic: confirmar retención mínima y que no entrene con los datos.

## Reglas

- **Menores**: los datos se recaban del padre, madre o tutor (titular). Progreso público solo con permiso del tutor, nombre + inicial, sin foto (ya implementado).
- **Salud**: requiere consentimiento **expreso y por escrito** ⚖️. Solo lo ve el personal del área del menor y recepción/administración. Nunca se envía a la IA.
- **Minimización**: no se guarda número de tarjeta, CVV ni CURP.
- **Demo/pruebas**: solo datos ficticios.

## Retención (propuesta ⚖️)

| Dato | Retención | Al vencer |
|---|---|---|
| Familia y socios activos | Mientras haya relación | — |
| Familias dadas de baja | 2 años para reinscripción | Anonimizar |
| Cobros, pagos, facturas | 5 años (obligaciones fiscales) | Bloquear y borrar |
| Prospectos no inscritos | 12 meses | Borrar |
| Registro de uso | 13 meses | Borrar |
| Respaldos | Según plan de Supabase (7 días en Pro) | Rotación automática |

## Derechos ARCO

1. La familia solicita por el canal del aviso de privacidad.
2. Administración verifica identidad del titular.
3. Responder en máximo 20 días hábiles ⚖️ (plazo legal a confirmar). Acceso: exportar ficha; Rectificación: editar; Cancelación: anonimizar (salvo datos fiscales con obligación legal); Oposición: desactivar avisos y progreso público.
4. Registrar la solicitud y respuesta.

## Pendientes
- ⚖️ Aviso de privacidad integral y simplificado; enlazarlo en `/login`, `/prueba` y alta de familia.
- ⚖️ Consentimiento expreso de datos de salud en el alta.
- Bitácora de vulneraciones (ver `INCIDENT_RESPONSE.md`).
