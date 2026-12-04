import type { AppRole } from './types';

// Contenido del «Manual de uso». Cada módulo es una pantalla real de la plataforma:
// para qué sirve, quién la usa y los pasos tal como aparecen en la app (mismos nombres de botones).
// Al agregar una pantalla nueva, agrega aquí su módulo para que el manual siga completo.

export type MockKind =
  | 'consola' | 'busqueda' | 'tabla' | 'lista' | 'pos' | 'calendario' | 'grafica' | 'video'
  | 'formulario' | 'tarjetas' | 'retos' | 'celular' | 'kanban' | 'casilleros';

export interface Paso { t: string; d?: string }
export interface Modulo {
  id: string;
  titulo: string;
  icon: string;
  ruta?: string;
  grupo: GrupoId;
  roles: AppRole[];
  para: string;
  pasos: Paso[];
  tips?: string[];
  mock: MockKind;
  /** Textos de ejemplo para la maqueta. */
  muestra?: string[];
}

export type GrupoId = 'empezar' | 'recepcion' | 'socios' | 'clases' | 'academia' | 'dinero' | 'club' | 'portal';

// Mismos módulos que el menú (src/lib/nav.ts): así el manual se lee en el mismo orden en que se usa la app.
export const GRUPOS: { id: GrupoId; titulo: string; desc: string; color: string }[] = [
  { id: 'empezar', titulo: 'Primeros pasos e Inicio', desc: 'Entrar, el Copiloto, cómo está organizado el menú, tu pantalla de Inicio, tema e instalar la app.', color: 'var(--ob-brand-600)' },
  { id: 'recepcion', titulo: 'Recepción', desc: 'Entradas, reservas, punto de venta y casilleros.', color: 'var(--ob-aqua-500)' },
  { id: 'socios', titulo: 'Socios', desc: 'Familias, prospectos, retención, encuestas, recordatorios, progreso y avisos.', color: 'var(--ob-gold-500)' },
  { id: 'clases', titulo: 'Clases', desc: 'Niveles y grupos, horario, pasar lista, evaluar y clases privadas.', color: 'var(--ob-aqua-500)' },
  { id: 'academia', titulo: 'Academia', desc: 'Rutinas con IA, biblioteca de ejercicios, programas, eventos y escuela de coaches.', color: 'var(--ob-brand-600)' },
  { id: 'dinero', titulo: 'Dinero', desc: 'Cobros, finanzas y pronóstico, flujo de caja, facturación, planes, productos y promociones.', color: 'var(--ob-success-600)' },
  { id: 'club', titulo: 'Club', desc: 'Analíticas, reportes, mantenimiento, personal, configuración y torre de control.', color: 'var(--ob-neutral-600)' },
  { id: 'portal', titulo: 'App de las familias', desc: 'Lo que ven y hacen los socios desde su celular.', color: 'var(--ob-aqua-500)' },
];

export const ROLES_MANUAL: { id: AppRole; nombre: string; resumen: string }[] = [
  { id: 'direccion', nombre: 'Dirección', resumen: 'Ve todo el club: operación, dinero, academia y configuración.' },
  { id: 'administracion', nombre: 'Administración', resumen: 'Cobros, flujo de caja, finanzas, facturación, precios, socios y personal.' },
  { id: 'recepcion', nombre: 'Recepción', resumen: 'Entradas, cobros en mostrador, socios, prospectos y venta.' },
  { id: 'coordinador', nombre: 'Coordinación', resumen: 'Su departamento: grupos, lista, evaluaciones y revisión de rutinas.' },
  { id: 'coach', nombre: 'Coach / instructor', resumen: 'Mi día, pasar lista, evaluar, rutinas y escuela de coaches.' },
  { id: 'ventas', nombre: 'Barra y tienda', resumen: 'Punto de venta, inventario y prospectos.' },
  { id: 'mantenimiento', nombre: 'Mantenimiento', resumen: 'Alberca, equipos, órdenes de trabajo y compras.' },
  { id: 'titular', nombre: 'Familias (socios)', resumen: 'Clases, reservas, pagos, progreso y eventos desde el celular.' },
];

const STAFF: AppRole[] = ['direccion', 'administracion', 'recepcion', 'coordinador', 'coach', 'ventas', 'mantenimiento'];
const TODOS: AppRole[] = [...STAFF, 'titular'];
const FRONT: AppRole[] = ['direccion', 'administracion', 'recepcion'];
const MANAGER: AppRole[] = ['direccion', 'administracion'];
const ACADEMIA: AppRole[] = ['direccion', 'administracion', 'coordinador', 'coach'];

export const MODULOS: Modulo[] = [
  // ───────────── Primeros pasos
  {
    id: 'entrar', titulo: 'Entrar a la plataforma', icon: 'CircleUser', grupo: 'empezar', roles: TODOS, mock: 'formulario',
    muestra: ['Correo', 'Contraseña', 'Entrar'],
    para: 'Cada persona entra con su correo y ve solo las ventanas de su trabajo.',
    pasos: [
      { t: 'Abre oberlicht-app.netlify.app', d: 'Desde la computadora o el celular. Si ya instalaste la app, ábrela desde su ícono.' },
      { t: 'Escribe tu correo y contraseña', d: 'Toca «Entrar». Si es tu primera vez, usa la contraseña temporal que te dieron.' },
      { t: '¿Olvidaste tu contraseña?', d: 'Toca «Olvidé mi contraseña»: te llega un correo con una liga para crear una nueva.' },
      { t: 'Listo: abre tu pantalla de inicio', d: 'Dirección y Administración abren en la Consola central; Recepción en Registrar entrada; los coaches en Mi día; las familias en su Inicio.' },
    ],
    tips: ['El personal nuevo recibe acceso desde Personal y permisos; las familias pueden registrarse solas.'],
  },
  {
    id: 'copiloto', titulo: 'Copiloto: pide lo que necesitas', icon: 'Sparkles', grupo: 'empezar', roles: TODOS, mock: 'busqueda',
    muestra: ['Registra un pago de $1,500 a la familia Pérez', '¿Quién está en riesgo de baja?', 'Sí, hazlo'],
    para: 'La forma más rápida de usar Oberlicht: escribe o dicta lo que quieres y el Copiloto lo busca, lo responde o lo hace por ti, sin navegar menús.',
    pasos: [
      { t: 'Ábrelo', d: 'En computadora, la barra «Copiloto: busca o pide…» arriba (o Ctrl+K / ⌘K). En celular, el botón de destellos arriba a la derecha. También está en tu pantalla de Inicio.' },
      { t: 'Escribe o toca el micrófono', d: 'Ejemplos: «Registra un pago de $1,500 en efectivo a la familia Pérez», «Da entrada a Mateo Ramírez en natación», «¿Cuánto cobramos hoy?», «Abre cobros vencidos».' },
      { t: 'Mientras escribes, ya te sugiere', d: 'Aparecen al instante las pantallas y atajos que coinciden; toca uno para ir directo.' },
      { t: 'Confirma las acciones', d: 'Antes de guardar, cobrar o inscribir, el Copiloto te muestra una tarjeta con lo que va a hacer. Nada cambia hasta que tocas «Sí, hazlo». Si tocas «Cancelar», no pasa nada.' },
      { t: 'Revisa la respuesta', d: 'Te contesta con los datos reales del club y, si ayuda, te abre la pantalla relacionada.' },
    ],
    tips: [
      'El Copiloto tiene los mismos permisos que tu puesto: solo ve y hace lo que tú puedes ver y hacer.',
      'Nunca borra información. Para cancelar o borrar algo delicado te dice en qué pantalla se hace.',
      'Si falta un dato (por ejemplo, la forma de pago) te lo pregunta en una sola frase.',
    ],
  },
  {
    id: 'menu', titulo: 'Cómo está organizado el menú', icon: 'LayoutDashboard', grupo: 'empezar', roles: TODOS, mock: 'celular',
    muestra: ['Inicio', 'Recepción', 'Socios', 'Clases', 'Academia', 'Dinero', 'Club'],
    para: 'Todo está en 6 módulos. Dentro de cada módulo, sus pantallas son pestañas arriba de la página: no hay menús escondidos.',
    pasos: [
      { t: 'Los 6 módulos', d: 'Recepción (entradas, reservas, venta, casilleros) · Socios (familias, prospectos, retención, encuestas, recordatorios, progreso, avisos) · Clases (niveles y grupos, horario, lista, evaluar, privadas) · Academia · Dinero (cobros, finanzas, flujo, facturas, planes, productos, cupones) · Club (analíticas, reportes, mantenimiento, personal, ajustes, torre de control).' },
      { t: 'En computadora: menú lateral', d: 'Inicio y tus módulos a la izquierda. Al abrir un módulo verás sus pestañas arriba de la página; la pestaña activa se resalta.' },
      { t: 'En celular: barra inferior', d: 'Tus 4 pantallas más usadas y «Más». En «Más» está todo, ordenado por los mismos módulos, junto con el tema, instalar la app, el manual y cerrar sesión.' },
      { t: 'Cada puesto ve solo lo suyo', d: 'Si tu puesto usa una sola pantalla de un módulo, el módulo abre directo esa pantalla. Barra y tienda, Mantenimiento y las familias tienen un menú corto sin módulos.' },
      { t: 'Atajo: el Copiloto', d: 'Si no sabes dónde está algo, pídeselo al Copiloto: «abre facturación», «llévame a pasar lista».' },
    ],
  },
  {
    id: 'tema', titulo: 'Tema día y noche', icon: 'Sun', grupo: 'empezar', roles: TODOS, mock: 'tarjetas',
    muestra: ['Automático', 'Día', 'Noche'],
    para: 'La app cambia sola a modo noche cuando tu dispositivo lo hace, o la fijas a mano.',
    pasos: [
      { t: 'Toca el botón del sol / luna', d: 'Arriba a la derecha (en computadora). Cada toque cambia: Automático → Día → Noche.' },
      { t: 'En celular: toca «Más»', d: 'Abajo de la lista encuentras Tema: elige Automático, Día o Noche.' },
      { t: 'Se guarda en ese dispositivo', d: 'Cada celular o computadora recuerda su elección.' },
    ],
  },
  {
    id: 'instalar', titulo: 'Instalar la app', icon: 'Package', ruta: '/instalar', grupo: 'empezar', roles: TODOS, mock: 'celular',
    muestra: ['Instalar app', 'Compartir', 'Agregar a inicio'],
    para: 'Oberlicht se instala como app en celular y computadora, sin tienda de apps.',
    pasos: [
      { t: 'Toca «Instalar app»', d: 'Está arriba en computadora y en «Más» en celular. En Chrome, Edge y Android se instala directo.' },
      { t: 'iPhone o iPad (Safari)', d: 'Toca Compartir (cuadro con flecha) → «Agregar a pantalla de inicio» → Agregar.' },
      { t: 'Mac con Safari', d: 'Menú Archivo → «Agregar al Dock».' },
      { t: 'Ábrela desde su ícono', d: 'Se abre a pantalla completa, como cualquier app.' },
    ],
  },

  {
    id: 'consola', titulo: 'Inicio: consola central', icon: 'LayoutDashboard', ruta: '/', grupo: 'empezar', roles: ['direccion', 'administracion', 'recepcion', 'coordinador'], mock: 'consola',
    muestra: ['Ingresos del mes', 'Socios activos', 'Adeudos', 'Ocupación'],
    para: 'El resumen del club en una sola pantalla: ingresos, adeudos, ocupación, alertas y, para Dirección y Administración, cómo va el dinero.',
    pasos: [
      { t: 'Lee las tarjetas de arriba', d: 'Cobrado este mes, por cobrar, alumnos activos y ocupación de los grupos.' },
      { t: 'Dirección y Administración: «Finanzas del club»', d: 'Cuánto le quedó al club el mes pasado y su margen, cómo va el mes en curso, lo que va del año contra el presupuesto y el cierre estimado del año con el pronóstico a 5 años. Abajo dice qué área dejó más, cuál no cubrió sus gastos y si falta cerrar el mes. «Ver finanzas» abre el detalle.' },
      { t: 'Pide al Copiloto', d: 'La tarjeta del Copiloto está arriba: escribe lo que necesitas o toca una sugerencia.' },
      { t: 'Revisa «Pendientes»', d: 'Una sola lista con lo que requiere atención hoy (adeudos vencidos, facturas por timbrar, lista de espera). Cada renglón trae su botón para resolverlo.' },
      { t: 'Usa los accesos rápidos', d: '«Registrar entrada», «Nueva familia», «Pasar lista» y «Reportes» están a un toque.' },
      { t: 'Gráficas por área', d: 'Ingresos por área y ocupación de los grupos del ciclo vigente.' },
    ],
  },
  {
    id: 'midia', titulo: 'Inicio: Mi día (coaches)', icon: 'Sun', ruta: '/', grupo: 'empezar', roles: ['coach'], mock: 'tarjetas',
    muestra: ['07:00 Natación N2', '08:00 Natación N3', 'Pasar lista'],
    para: 'Las clases que te tocan hoy, con acceso directo a pasar lista y ver alumnos.',
    pasos: [
      { t: 'Revisa tus clases de hoy', d: 'Aparecen en orden de hora, con salón y número de alumnos.' },
      { t: 'Toca «Pasar lista»', d: 'Abre la lista del grupo de esa clase.' },
      { t: 'Toca «Alumnos»', d: 'Ves quién está inscrito y su avance.' },
      { t: '«Ver horario completo» / «Ver reservas»', d: 'Para revisar la semana o tus sesiones reservadas.' },
    ],
    tips: ['Si no ves clases y deberías tener, avisa a tu coordinador para que te asigne al grupo.'],
  },
  {
    id: 'entrada', titulo: 'Registrar entrada', icon: 'ScanLine', ruta: '/entrada', grupo: 'recepcion', roles: FRONT, mock: 'busqueda',
    muestra: ['Sal', 'Salazar Aguilar #1065', 'Registrar entrada'],
    para: 'Recepción registra quién llega y quién se va, y ve al momento si la familia tiene adeudos.',
    pasos: [
      { t: 'Escribe el nombre o número de familia', d: 'Con dos letras basta. También sirve el número de socio.' },
      { t: 'Revisa la tarjeta de la persona', d: 'Verde: al corriente. Rojo: tiene adeudo o está bloqueada; aparece el botón «Cobrar».' },
      { t: 'Toca «Registrar entrada»', d: 'Queda la hora. Al irse, toca «Registrar salida».' },
      { t: '¿No aparece?', d: 'Revisa cómo se escribe o toca «Nueva familia» para darla de alta.' },
    ],
    tips: ['Si el club ya tiene torniquete o sistema de entradas, usa «Importar entradas y salidas» con su archivo de Excel.'],
  },
  {
    id: 'socios', titulo: 'Socios y familias', icon: 'Users', ruta: '/socios', grupo: 'socios', roles: ['direccion', 'administracion', 'recepcion', 'coordinador'], mock: 'tabla',
    muestra: ['#1065 Salazar Aguilar', 'Activa', '#1066 Pérez Ruiz', 'Bloqueada'],
    para: 'Cada familia tiene un titular que paga y sus miembros (hijos, pareja). Aquí está todo su expediente.',
    pasos: [
      { t: 'Busca o filtra', d: 'Pestañas Activas, Bloqueadas, Inactivas o Todas, y el buscador por nombre o número.' },
      { t: 'Alta: toca «Nueva familia»', d: 'Datos del titular, contacto y, si pide factura, sus datos fiscales. Luego agrega a los miembros.' },
      { t: 'Abre el expediente', d: 'Toca la familia. Pestañas: Miembros, Clases, Pagos, Facturas y Datos y facturación.' },
      { t: 'Inscribe a una clase', d: 'En Miembros toca «Inscribir a clase»: solo aparecen los grupos de su edad. Para Oberfit o terapia usa «Membresía o paquete».' },
      { t: 'Cambios del día a día', d: '«Avisar falta», «Cambiar» de grupo u horario, «Congelar» o «Baja». Al pedir la baja, la app ofrece congelar, descuento o cambio de horario antes de confirmarla.' },
      { t: 'Cobra desde el expediente', d: 'Si tiene saldo, el botón «Cobrar $…» aparece arriba.' },
    ],
    tips: ['Para cargar socios de otro sistema usa «Importar Excel o PDF»: la app te muestra qué columnas reconoce antes de guardar.'],
  },
  {
    id: 'niveles', titulo: 'Niveles y grupos', icon: 'Layers', ruta: '/niveles', grupo: 'clases', roles: ['direccion', 'administracion', 'recepcion', 'coordinador'], mock: 'tarjetas',
    muestra: ['Natación N1 · 4–6 años', '12/14 lugares', 'Nuevo grupo'],
    para: 'Cada nivel tiene rango de edad y su lista de habilidades; cada grupo, horario, instructor y cupo.',
    pasos: [
      { t: 'Elige el área', d: 'Natación, Oberfit, Ballet, Gimnasia… Verás los niveles con sus grupos y cupo ocupado.' },
      { t: 'Crea un grupo: «Nuevo grupo»', d: 'Días, hora, salón o carril, instructor y cupo máximo.' },
      { t: 'Abre un grupo', d: 'Ves alumnos inscritos, congelados y lista de espera. Desde ahí: «Pasar lista», «Evaluar», «Subir de nivel» o «Editar grupo».' },
      { t: 'Coordinación: «Nuevo nivel», «Editar nivel», «Habilidades»', d: 'Agrega, renombra, ordena o quita habilidades. Quitar desactiva y conserva el historial.' },
    ],
    tips: ['Cuando un grupo se llena, los nuevos pasan a lista de espera. Al liberarse un lugar, la app se lo ofrece al primero con un plazo para aceptar.'],
  },
  {
    id: 'clases', titulo: 'Horario de clases', icon: 'CalendarDays', ruta: '/clases', grupo: 'clases', roles: ['direccion', 'recepcion', 'coordinador', 'coach'], mock: 'calendario',
    muestra: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'],
    para: 'El horario semanal de todos los grupos.',
    pasos: [
      { t: 'Elige la vista', d: '«Mis clases», «Todo el equipo» o «Todas».' },
      { t: 'Toca una clase', d: 'Abre su lista de alumnos.' },
    ],
  },
  {
    id: 'asistencia', titulo: 'Pasar lista', icon: 'ClipboardCheck', ruta: '/asistencia', grupo: 'clases', roles: ['direccion', 'coordinador', 'coach'], mock: 'lista',
    muestra: ['Ana S.', 'Vino', 'Luis P.', 'Faltó'],
    para: 'Marca quién vino a clase. La asistencia alimenta rachas, retención y reportes.',
    pasos: [
      { t: 'Elige el grupo y la fecha', d: 'Por defecto sale la clase de ahora.' },
      { t: 'Marca a cada alumno', d: '«Vino», «Faltó», «Tarde» o «Justificó». Si todos llegaron, toca «Todos vinieron».' },
      { t: 'Invitados o reposiciones', d: 'Aparecen aparte; marca «Vino» o «No vino».' },
      { t: 'Toca «Guardar lista»', d: 'Puedes corregirla después; la app avisa si ya se había guardado.' },
    ],
  },
  {
    id: 'reservas', titulo: 'Reservas', icon: 'CalendarCheck', ruta: '/reservas', grupo: 'recepcion', roles: ['direccion', 'recepcion', 'coordinador', 'coach'], mock: 'calendario',
    muestra: ['Oberfit 7:00', '8/12', 'Terapia 10:00', '1/1'],
    para: 'Clases de Oberfit, sesiones de terapia o nutrición y clases privadas que se reservan por horario.',
    pasos: [
      { t: 'Elige el día', d: 'Botón «Hoy» o las flechas.' },
      { t: 'Abre horarios: «Abrir horario»', d: 'Área, hora, instructor y lugares. Las familias ya lo pueden reservar desde su app.' },
      { t: 'Reserva por alguien: «Reservar para un socio»', d: 'Útil cuando llaman por teléfono.' },
      { t: 'Marca asistencia', d: '«✓ Vino» o «✕ Faltó» en cada reserva. Para cerrar un horario: «Cancelar horario».' },
    ],
  },
  {
    id: 'privadas', titulo: 'Clases privadas', icon: 'UserCheck', ruta: '/privadas', grupo: 'clases', roles: ['direccion', 'administracion', 'recepcion', 'coordinador', 'coach'], mock: 'tabla',
    muestra: ['Lun 16:00', 'Ana S. con Coach Luis', 'Programada'],
    para: 'Agenda clases particulares; genera el cargo a la familia y calcula la comisión del instructor.',
    pasos: [
      { t: 'Toca «Agendar clase privada»', d: 'Elige alumno, instructor, fecha y hora. Se genera el cargo a la familia.' },
      { t: 'Después de la clase: «Marcar»', d: 'Realizada, No asistió o Cancelada.' },
      { t: 'Pestaña «Tarifas por instructor»', d: 'Precio y comisión de cada uno.' },
      { t: '«Descargar para nómina»', d: 'Lista de clases realizadas por instructor en el periodo.' },
    ],
  },
  {
    id: 'casilleros', titulo: 'Casilleros', icon: 'KeyRound', ruta: '/casilleros', grupo: 'recepcion', roles: FRONT, mock: 'casilleros',
    muestra: ['1', '2', '3', '4'],
    para: 'Renta, renovación y liberación de casilleros; la renta genera el cargo.',
    pasos: [
      { t: 'Toca un casillero', d: 'Verde libre, morado rentado, amarillo por vencer.' },
      { t: 'Rentar o renovar', d: 'Elige la familia y el periodo; el cargo se genera solo.' },
      { t: '«Liberar casillero»', d: 'Al terminar la renta. Confirma con «Sí, liberar».' },
      { t: 'Dirección: «Alta por rango»', d: 'Da de alta muchos casilleros a la vez (por ejemplo del 1 al 80).' },
    ],
  },

  // ───────────── Escuela y avance
  {
    id: 'evaluar', titulo: 'Evaluar habilidades', icon: 'Award', ruta: '/evaluar', grupo: 'clases', roles: ['direccion', 'coordinador', 'coach'], mock: 'lista',
    muestra: ['Flotar de espalda', 'Lograda', 'Patada de crol', 'En proceso'],
    para: 'Marca el avance de cada alumno; las familias lo ven en su app, con boleta y certificado.',
    pasos: [
      { t: 'Elige tu grupo', d: 'Natación, ballet o gimnasia.' },
      { t: 'Toca cada habilidad', d: 'Cambia: sin iniciar → en proceso → lograda.' },
      { t: 'Toca «Guardar evaluación»', d: 'La familia ve el avance al momento.' },
      { t: '«Boleta»', d: 'Genera la boleta del alumno para imprimir o compartir. Al lograr todo el nivel, sale su certificado.' },
    ],
    tips: ['Las habilidades actuales son de ejemplo. Coordinación las ajusta en Niveles y grupos → Habilidades.'],
  },

  // ───────────── Crecer y retener
  {
    id: 'prospectos', titulo: 'Prospectos y clases de prueba', icon: 'UserPlus', ruta: '/prospectos', grupo: 'socios', roles: ['direccion', 'administracion', 'recepcion', 'coordinador', 'ventas'], mock: 'kanban',
    muestra: ['Nuevo', 'Prueba agendada', 'Vino', 'Inscrito'],
    para: 'Registra a quien pregunta, agenda su clase de prueba y la app te dice a quién escribir cada día.',
    pasos: [
      { t: 'Toca «Nuevo prospecto»', d: 'Nombre, teléfono, área de interés y cómo se enteró.' },
      { t: 'Agenda su clase de prueba', d: 'El día de la prueba marca «Vino» o «No llegó».' },
      { t: 'Revisa «Para hoy»', d: 'A quién escribir hoy. Toca «WhatsApp»: el mensaje ya va escrito.' },
      { t: 'Cierra el prospecto', d: '«Inscribir» lo convierte en familia; «Perdido» pide el motivo.' },
    ],
    tips: ['Comparte la «Liga del formulario»: los interesados agendan solos su clase de prueba en /prueba.'],
  },
  {
    id: 'retencion', titulo: 'Retención y riesgo de baja', icon: 'HeartHandshake', ruta: '/retencion', grupo: 'socios', roles: ['direccion', 'administracion', 'recepcion', 'coordinador'], mock: 'tabla',
    muestra: ['Luis P.', 'Riesgo alto', 'Dejó de venir 3 semanas'],
    para: 'La app revisa asistencia, pagos, avance y encuestas, calcula el riesgo de baja y dice a quién contactar.',
    pasos: [
      { t: 'Abre «Qué hacer hoy»', d: 'Cada acción dice por qué: dejó de venir, adeudo, calificación baja…' },
      { t: 'Contacta', d: '«WhatsApp» o «Llamar». Luego cuenta cómo te fue y toca «Listo».' },
      { t: 'Pestaña «En riesgo»', d: 'Todos los socios ordenados por riesgo, con su expediente.' },
      { t: '«Bajas y salvadas»', d: 'Quién se fue, por qué, y a quién se logró salvar con congelar o descuento.' },
    ],
  },
  {
    id: 'encuestas', titulo: 'Satisfacción (encuestas NPS)', icon: 'Smile', ruta: '/encuestas', grupo: 'socios', roles: ['direccion', 'administracion', 'recepcion', 'coordinador'], mock: 'grafica',
    muestra: ['NPS 62', 'Promotores', 'Pasivos', 'Detractores'],
    para: '¿Qué tan probable es que nos recomienden? (0 a 10). Las calificaciones bajas suben el riesgo de baja.',
    pasos: [
      { t: 'Crea una: «Nueva encuesta»', d: 'Las familias la contestan desde su app y ganan puntos.' },
      { t: 'Revisa «Por atender»', d: 'Las calificaciones bajas. Toca «Registrar seguimiento» o «WhatsApp».' },
      { t: 'Cierra el caso', d: '«Marcar como atendida» o «No requiere».' },
      { t: 'Analiza', d: 'NPS general y por área; «Descargar» para Excel. ¿Te contestaron en persona? «Capturar respuesta».' },
    ],
  },
  {
    id: 'recordatorios', titulo: 'Recordatorios', icon: 'BellRing', ruta: '/recordatorios', grupo: 'socios', roles: ['direccion', 'administracion', 'recepcion', 'coordinador'], mock: 'tabla',
    muestra: ['Pagos por vencer', 'Clases de mañana', 'Dejaron de venir'],
    para: 'A quién escribirle hoy, con el mensaje ya redactado y registrado.',
    pasos: [
      { t: 'Elige la lista', d: 'Pagos por vencer, Pagos vencidos, Clases de mañana, Dejaron de venir, Casilleros por vencer.' },
      { t: 'Toca «WhatsApp» o «Correo»', d: 'Se abre con el mensaje escrito; solo envíalo. Queda registrado.' },
      { t: '«Editar mensaje»', d: 'Ajusta el texto de cada tipo de recordatorio.' },
    ],
  },
  {
    id: 'progresoclub', titulo: 'Progreso y retos del club', icon: 'Trophy', ruta: '/progreso-club', grupo: 'socios', roles: ['direccion', 'administracion', 'recepcion', 'coordinador', 'coach'], mock: 'retos',
    muestra: ['Racha 8 semanas', 'Reto noviembre', '64%'],
    para: 'Constancia, rachas y medallas de los socios (estilo Strava) y los retos del club.',
    pasos: [
      { t: 'Pestaña «Qué hacer»', d: 'Rachas en riesgo y socios cerca de una medalla: un mensaje a tiempo ayuda.' },
      { t: 'Crea un reto: «Nuevo reto»', d: 'Por días, semanas, habilidades o meta colectiva, con fechas y premio.' },
      { t: '«Tablas» y «Mejores rachas»', d: 'Por categoría infantil, juvenil y adultos. Menores solo con permiso del tutor, con nombre e inicial y sin foto.' },
    ],
  },

  // ───────────── Academia
  {
    id: 'rutinas', titulo: 'Rutinas con IA', icon: 'Sparkles', ruta: '/rutinas', grupo: 'academia', roles: ACADEMIA, mock: 'kanban',
    muestra: ['Calentamiento 8′', 'Parte principal 27′', 'Juego 6′', 'Calma 4′'],
    para: 'La IA arma la rutina de clase con ejercicios aprobados; coordinación la revisa antes de usarla.',
    pasos: [
      { t: 'Toca «Nueva rutina»', d: 'Elige área, nivel, edad y minutos.' },
      { t: '«Generar con IA» o «Armarla a mano»', d: 'La IA propone bloques con ejercicios de la biblioteca. Edita lo que quieras.' },
      { t: '«Mandar a revisión»', d: 'Coordinación la ve en «Por revisar» y toca «Aprobar» o «Devolver al coach» con comentarios.' },
      { t: 'En clase: «Dar la clase»', d: 'Muestra bloque por bloque («Siguiente bloque») con cronómetro. Al final, «Terminar clase».' },
    ],
  },
  {
    id: 'biblioteca', titulo: 'Biblioteca de ejercicios', icon: 'BookOpen', ruta: '/biblioteca', grupo: 'academia', roles: ACADEMIA, mock: 'video',
    muestra: ['Así no', 'Así sí'],
    para: 'Cada ejercicio con explicación, claves técnicas, errores comunes y videos «así no / así sí» con correcciones marcadas.',
    pasos: [
      { t: 'Filtra por área y nivel', d: 'O busca por nombre.' },
      { t: 'Abre un ejercicio', d: 'Compara los videos lado a lado; las marcas señalan el error y la corrección.' },
      { t: 'Coordinación: «Nuevo ejercicio» y «Agregar marca»', d: 'Agrega ejercicios y marca encima del video dónde está el error.' },
      { t: '«Copiar al club»', d: 'Convierte un ejercicio de ejemplo en uno propio del club para editarlo.' },
    ],
  },
  {
    id: 'programas', titulo: 'Programas por ciclo', icon: 'CalendarRange', ruta: '/programas', grupo: 'academia', roles: ACADEMIA, mock: 'calendario',
    muestra: ['Semana 1', 'Semana 2', 'Semana 3', 'Semana 4'],
    para: 'El plan de cada nivel semana por semana, para que todos los coaches avancen igual.',
    pasos: [
      { t: '«Nuevo programa»', d: 'Elige nivel y ciclo.' },
      { t: '«Agregar semana»', d: 'Enfoque, habilidades buscadas y ejercicios de la biblioteca.' },
      { t: 'Coaches: consulta la semana actual', d: 'Para preparar tu clase o pedir la rutina a la IA.' },
    ],
  },
  {
    id: 'eventos', titulo: 'Eventos y competencias', icon: 'CalendarHeart', ruta: '/eventos', grupo: 'academia', roles: ['direccion', 'administracion', 'recepcion', 'coordinador', 'coach'], mock: 'tarjetas',
    muestra: ['Festival de invierno', 'Inscripciones abiertas', '42 inscritos'],
    para: 'Festivales, torneos internos y exhibiciones. Las familias inscriben desde su app.',
    pasos: [
      { t: '«Nuevo evento»', d: 'Tipo, fecha, lugar y pruebas. Ponlo en «Inscripciones abiertas».' },
      { t: 'Inscripciones', d: 'Las familias inscriben desde su app; en recepción usa «Inscribir».' },
      { t: '«Asignar series y carriles»', d: 'La app arma las series automáticamente.' },
      { t: 'Captura resultados y «Calcular lugares y medallas»', d: 'Los resultados aparecen en la app de cada familia.' },
    ],
  },
  {
    id: 'escuela', titulo: 'Escuela de coaches', icon: 'GraduationCap', ruta: '/escuela-coaches', grupo: 'academia', roles: ACADEMIA, mock: 'retos',
    muestra: ['Inducción', 'Instructor', 'Mentor', '72%'],
    para: 'Ruta de formación del personal: lecciones, videos, exámenes y observación de clase.',
    pasos: [
      { t: '«Mi ruta»', d: 'Tus cursos de inducción a mentor y tu avance.' },
      { t: 'Toma una lección', d: 'Mira el video «Así no» y detecta los errores antes de ver las correcciones. Contesta el examen.' },
      { t: 'Coordinación: «Panel de formación»', d: '«Nuevo curso», «Observar» una clase y «Calificar». Alerta de certificados por vencer.' },
      { t: '«Certificado»', d: 'Lo aprobado queda en el expediente del coach.' },
    ],
  },

  // ───────────── Dinero
  {
    id: 'cobros', titulo: 'Cobros y corte de caja', icon: 'Wallet', ruta: '/cobros', grupo: 'dinero', roles: FRONT, mock: 'tabla',
    muestra: ['Salazar Aguilar', '$1,850', 'Vencido', 'Cobrar'],
    para: 'Cobra en mostrador, revisa adeudos y haz el corte de caja del día.',
    pasos: [
      { t: 'Pestaña «Por cobrar» o «Vencidos»', d: 'Familias con saldo; lo vencido en rojo.' },
      { t: 'Toca «Cobrar»', d: 'Elige los cargos, forma de pago (efectivo, tarjeta, transferencia) y, si aplica, cupón o puntos.' },
      { t: '«Corte de caja»', d: 'Lo cobrado hoy por forma de pago. Descárgalo para cuadrar la caja.' },
      { t: 'Administración: «Generar mensualidades»', d: 'Crea los cargos del mes de todas las inscripciones activas.' },
    ],
  },
  {
    id: 'flujo', titulo: 'Flujo de caja y cuentas por pagar', icon: 'Banknote', ruta: '/flujo', grupo: 'dinero', roles: MANAGER, mock: 'grafica',
    muestra: ['Entró', 'Salió', 'Próximas 8 semanas'],
    para: 'Lo que entra contra lo que sale, y lo que hay que pagar a proveedores.',
    pasos: [
      { t: '«Saldo en bancos» → «Capturar»', d: 'Pon el saldo actual para que el pronóstico sea real.' },
      { t: '«Nueva cuenta por pagar»', d: 'Proveedor, monto y vencimiento. Al pagar: «Marcar pagada».' },
      { t: 'Lee el pronóstico', d: '«Próximas 8 semanas (estimado)» y «En qué se fue este mes».' },
    ],
    tips: [
      'Las compras de Mantenimiento aparecen solas como cuentas por pagar.',
      'Al capturar una cuenta, elige su «Área» (natación, ballet…) si es solo de esa área; déjala en blanco si es del club en general. Así sale bien la utilidad por área en Finanzas.',
    ],
  },
  {
    id: 'finanzas', titulo: 'Finanzas: resumen y estado de resultados', icon: 'Calculator', ruta: '/finanzas', grupo: 'dinero', roles: MANAGER, mock: 'grafica',
    muestra: ['Entró', 'Salió', 'Le quedó al club'],
    para: 'Cuánto entra, en qué se va y cuánto le queda al club cada mes, en total y por área. Cuenta lo cobrado y lo pagado en el mes en que pasó.',
    pasos: [
      { t: 'Abre «Finanzas» en el grupo Dinero', d: 'Arriba eliges el año; en «Resumen», «Utilidad por área» y «Libro» también eliges el mes.' },
      { t: 'Pestaña «Resumen»', d: 'Lo que entró, lo que salió, la utilidad y el margen. Debajo vienen avisos en lenguaje sencillo: gastos que se pasaron, áreas que no cubren sus gastos o un mes sin cerrar.' },
      { t: 'Lee «Por alumno»', d: 'Ingreso y gasto por alumno, y cuántos alumnos necesitas para cubrir los gastos (punto de equilibrio).' },
      { t: 'Pestaña «Estado de resultados»', d: '«Mes por mes» muestra el año con los meses que faltan estimados. «Real contra presupuesto» compara cada rubro del mes y lo acumulado. «Descargar» lo baja en Excel (CSV).' },
      { t: 'Pestaña «Utilidad por área»', d: 'Qué deja cada área después de sus propios gastos y de su parte de los gastos generales (renta, luz, administración).' },
      { t: '«Ajustes»', d: 'Pon el margen meta y elige cómo repartir los gastos generales: según lo que vende cada área o según sus alumnos.' },
    ],
    tips: ['Solo Dirección y Administración ven esta sección.', 'Para comparar, usa un mes terminado: el mes en curso cambia conforme entran cobros y se pagan cuentas.'],
  },
  {
    id: 'presupuesto', titulo: 'Presupuesto y pronóstico a 5 años', icon: 'LineChart', ruta: '/finanzas', grupo: 'dinero', roles: MANAGER, mock: 'grafica',
    muestra: ['2026', '2027', '2028', '2029', '2030'],
    para: 'Pon la meta de cada mes y mira hacia dónde va el club los próximos 5 años, con gastos extraordinarios y préstamos, y si alcanza el efectivo. El pronóstico se actualiza solo con cada mes que termina.',
    pasos: [
      { t: 'Pestaña «Presupuesto»', d: 'Escribe un monto «al mes» por rubro y se llenan los 12 meses; con «Por mes» ajustas uno por uno. Toca «Guardar».' },
      { t: 'Atajos del presupuesto', d: '«Sugerir con lo real» usa el promedio de los últimos 3 meses; «Copiar año anterior» trae el presupuesto del año pasado.' },
      { t: 'Pestaña «Pronóstico a 5 años»', d: 'Los meses terminados son reales; desde el mes en curso es pronóstico. Las columnas con * son pronóstico.' },
      { t: 'Ajusta los «Supuestos»', d: 'Por año: aumento de mensualidades e inscripciones, crecimiento de alumnos, inflación, aumento de sueldos y de la renta. El pronóstico cambia al instante; toca «Guardar» para que lo vean todos.' },
      { t: 'Mes de aumentos y punto de partida', d: 'Elige en qué mes suben los precios (por ejemplo, enero o septiembre) y si el pronóstico parte del promedio de los últimos 3, 6 o 12 meses.' },
      { t: '«Conceptos y montos»: cambia un monto', d: 'Junto al promedio real de cada concepto escribe el monto al mes con el que quieres pronosticar (por ejemplo, la nueva renta). Vacío usa el promedio; «Quitar» lo regresa.' },
      { t: '«Agregar concepto»: gastos, ingresos y préstamos extraordinarios', d: 'Elige Gasto, Ingreso o Préstamo, ponle nombre, monto y mes, y si es una vez, cada mes o cada año. En un préstamo pon tasa y plazo: la app calcula el pago mensual. «Editar» o el bote de basura para cambiarlo o quitarlo.' },
      { t: '«¿Alcanza el efectivo?»', d: 'Muestra el efectivo en el banco mes a mes. Pon el «Efectivo mínimo» que quieres tener siempre; si en algún mes baja, te dice cuándo y cuánto financiamiento necesitarías. Parte del saldo del último cierre o del que captures.' },
      { t: '«Por año» o «Mes por mes»', d: 'Ve los 5 años juntos o un año mes por mes, con préstamos, pagos y efectivo al final. «Descargar» lo baja en Excel (CSV).' },
    ],
    tips: ['Cada vez que se cierra un mes, ese mes pasa a real y los meses y años siguientes se recalculan con lo más reciente.', 'Para saber si conviene un crédito: agrega el gasto grande, revisa si «No alcanza» y prueba un préstamo hasta que el aviso diga «El efectivo alcanza». Toca «Guardar» para conservarlo.', 'Los conceptos que dicen «(ejemplo)» son de demostración; bórralos cuando cargues los reales.'],
  },
  {
    id: 'cierre', titulo: 'Otros ingresos, libro y cierre de mes', icon: 'BookOpen', ruta: '/finanzas', grupo: 'dinero', roles: MANAGER, mock: 'tabla',
    muestra: ['Renta de alberca', '$8,500', 'Cerrado'],
    para: 'Registra lo que no pasa por cobros, revisa todos los movimientos y cierra cada mes contra el banco.',
    pasos: [
      { t: 'Pestaña «Otros ingresos» → «Nuevo ingreso»', d: 'Eventos y torneos, renta de espacios, patrocinios u otros. Elige el área si es de una sola.' },
      { t: 'Pestaña «Libro y cierre de mes»', d: 'Todos los cobros, ventas, otros ingresos y pagos del mes. Filtra o busca, y toca «Descargar para el contador».' },
      { t: '«Cerrar mes»', d: 'Revisa la lista de pendientes, escribe el saldo real del banco y una nota. La app muestra la diferencia contra el saldo que calcula.' },
      { t: 'Mes cerrado = protegido', d: 'Ya no se pueden cambiar pagos ni ingresos de ese mes. Si hay que corregir algo, Dirección toca «Reabrir mes» y escribe el motivo.' },
    ],
    tips: ['Cierra cada mes en los primeros días del siguiente: así el pronóstico a 5 años usa números revisados.'],
  },
  {
    id: 'facturacion', titulo: 'Facturación (CFDI 4.0)', icon: 'FileText', ruta: '/facturacion', grupo: 'dinero', roles: FRONT, mock: 'tabla',
    muestra: ['Individuales', 'Global del mes', 'Timbrar'],
    para: 'Cada pago de quien pidió factura genera su CFDI; el resto va a la factura global del mes.',
    pasos: [
      { t: 'Pestaña «Individuales»', d: 'Pagos con factura pendiente. Toca «Timbrar».' },
      { t: '«Global del mes»', d: 'Al cierre de mes, «Timbrar global» a público en general.' },
      { t: 'Cancelar', d: '«Cancelar» y elige el motivo del SAT.' },
    ],
    tips: ['El timbrado se activa cuando el club contrate su PAC (proveedor de timbrado).'],
  },
  {
    id: 'planes', titulo: 'Planes y precios', icon: 'Tags', ruta: '/planes', grupo: 'dinero', roles: MANAGER, mock: 'tarjetas',
    muestra: ['Natación mensual', '$1,350', 'Paquete 10 sesiones'],
    para: 'Lo que el club vende: cursos por nivel, membresías y paquetes de sesiones.',
    pasos: [
      { t: '«Nuevo plan»', d: 'Nombre, área, precio, inscripción y vigencia.' },
      { t: 'Edita un plan', d: 'Los cambios aplican a cargos nuevos, no a los ya generados.' },
    ],
    tips: ['Los precios actuales son de ejemplo hasta que el club confirme los reales.'],
  },
  {
    id: 'venta', titulo: 'Punto de venta (barra y tienda)', icon: 'ShoppingCart', ruta: '/venta', grupo: 'recepcion', roles: ['direccion', 'administracion', 'recepcion', 'ventas'], mock: 'pos',
    muestra: ['Smoothie', 'Agua', 'Goggles', 'Gorra'],
    para: 'Vende en barra saludable y tienda, cobra o carga a la cuenta de la familia.',
    pasos: [
      { t: 'Elige «Barra» o «Tienda»', d: 'Toca los productos para agregarlos al ticket.' },
      { t: 'Elige forma de pago', d: 'Efectivo, Tarjeta, Transferencia o «A la cuenta» de una familia. También se canjean Puntos Oberlicht.' },
      { t: 'Toca «Vender»', d: 'Sale el ticket. Para otro cliente: «Nueva venta».' },
      { t: '«Ventas y corte del día»', d: 'Totales por forma de pago; «Descargar» para cuadrar.' },
    ],
  },
  {
    id: 'productos', titulo: 'Productos e inventario', icon: 'Package', ruta: '/productos', grupo: 'dinero', roles: ['direccion', 'administracion', 'ventas'], mock: 'tabla',
    muestra: ['Agua 600 ml', '48 pzas', 'Goggles', '6 pzas'],
    para: 'Precios, existencias y movimientos de barra y tienda.',
    pasos: [
      { t: '«Nuevo producto»', d: 'Nombre, área (barra o tienda), precio, costo y mínimo de existencia.' },
      { t: 'Movimientos', d: '«Entrada» al recibir mercancía, «Merma» si se echa a perder, «Contar» para inventario físico.' },
      { t: 'Alertas', d: 'Lo que está por agotarse aparece marcado.' },
    ],
  },
  {
    id: 'cupones', titulo: 'Promociones, referidos y puntos', icon: 'TicketPercent', ruta: '/cupones', grupo: 'dinero', roles: FRONT, mock: 'tarjetas',
    muestra: ['VERANO10', '10%', 'Puntos Oberlicht', '1,240'],
    para: 'Cupones de descuento, recomendaciones entre familias y Puntos Oberlicht canjeables.',
    pasos: [
      { t: '«Nuevo cupón»', d: 'Código, % o monto, vigencia y límite de usos. Se aplica al cobrar.' },
      { t: '«Registrar recomendación»', d: 'Qué familia recomendó a otra. Al primer pago de la nueva, la que recomendó recibe su cupón.' },
      { t: 'Pestaña «Puntos»', d: 'Se ganan con constancia, medallas, retos, recomendaciones y encuestas. «Cambiar reglas» ajusta cuántos da cada cosa.' },
    ],
  },

  // ───────────── Club
  {
    id: 'analiticas', titulo: 'Analíticas', icon: 'LineChart', ruta: '/analiticas', grupo: 'club', roles: ['direccion', 'administracion', 'coordinador'], mock: 'grafica',
    muestra: ['Altas', 'Bajas', 'Regresaron', 'Ocupación'],
    para: 'Qué está pasando en el club y dónde conviene ajustar: socios y asistencia, y para Dirección y Administración, el dinero.',
    pasos: [
      { t: 'Elige la vista', d: '«Socios y asistencia» o «Dinero» (solo Dirección y Administración).' },
      { t: 'Elige el periodo', d: 'En «Socios y asistencia»: 7 días, 30 días, 3 meses o 12 meses, y el área.' },
      { t: 'Lee las señales', d: 'Altas, regresos y bajas; socios activos por mes; retención por generación.' },
      { t: 'Ocupación por día y hora', d: 'Lo oscuro es lo más lleno: útil para abrir o cerrar grupos.' },
      { t: 'Actúa', d: 'Desde «Dejaron de venir» toca «Enviar mensaje». Cada gráfica se descarga en CSV.' },
      { t: 'Vista «Dinero»', d: 'Ingresos y utilidad de los últimos meses, ingreso por alumno, alumnos para cubrir gastos, utilidad de cada mes, utilidad por área, real contra presupuesto y el pronóstico a 5 años. «Qué dicen los números» explica en una frase lo importante.' },
    ],
    tips: ['La vista «Dinero» usa los meses que ya terminaron y los mismos cálculos de Finanzas; los supuestos del pronóstico se cambian en Finanzas → Pronóstico a 5 años.'],
  },
  {
    id: 'reportes', titulo: 'Reportes', icon: 'BarChart3', ruta: '/reportes', grupo: 'club', roles: ['direccion', 'administracion', 'coordinador'], mock: 'tabla',
    muestra: ['Ingresos por área', 'Asistencia por área', 'CSV'],
    para: 'Tablas listas para Excel: ingresos, asistencia y ocupación.',
    pasos: [
      { t: 'Elige el periodo', d: 'Fechas de inicio y fin.' },
      { t: 'Toca «CSV»', d: 'En cada tabla, para abrirla en Excel.' },
    ],
  },
  {
    id: 'avisos', titulo: 'Avisos', icon: 'Megaphone', ruta: '/avisos', grupo: 'socios', roles: STAFF, mock: 'tarjetas',
    muestra: ['Cierre de alberca', 'Sábado 7 dic', 'Vigente'],
    para: 'Cierres, cambios de horario y eventos. Las familias los ven al entrar a su app.',
    pasos: [
      { t: '«Nuevo aviso»', d: 'Título, texto, vigencia y a quién va (todo el club o un área).' },
      { t: '«Editar» o «Retirar»', d: 'Al vencer, se retira solo.' },
    ],
  },
  {
    id: 'mantenimiento', titulo: 'Mantenimiento y alberca', icon: 'Wrench', ruta: '/mantenimiento', grupo: 'club', roles: ['direccion', 'administracion', 'recepcion', 'coordinador', 'mantenimiento'], mock: 'tabla',
    muestra: ['Cloro 1.8 ppm', 'pH 7.4', 'En rango'],
    para: 'Alberca, equipos e instalaciones: bitácoras, plan preventivo, materiales, compras y proveedores.',
    pasos: [
      { t: '«Capturar lectura» de alberca', d: 'Cloro, pH, temperatura. Si sale fuera de rango, la app avisa.' },
      { t: '«Reportar falla»', d: 'Cualquiera del personal puede reportar; se crea una orden de trabajo.' },
      { t: 'Órdenes de trabajo', d: 'Asigna, da seguimiento y cierra con costo de mano de obra.' },
      { t: 'Plan preventivo, materiales, compras y proveedores', d: 'Las compras con factura pasan a Flujo de caja.' },
    ],
  },
  {
    id: 'personal', titulo: 'Personal y permisos', icon: 'IdCard', ruta: '/personal', grupo: 'club', roles: MANAGER, mock: 'tabla',
    muestra: ['Rubí Z.', 'Administración', 'Luis M.', 'Coach · Natación'],
    para: 'Da acceso al equipo; cada persona ve solo las ventanas de su trabajo.',
    pasos: [
      { t: '«Dar acceso a alguien»', d: 'Correo, rol (Recepción, Coach, Coordinación…) y departamentos.' },
      { t: 'Si ya tiene cuenta', d: 'Se le asigna el rol al momento. Si no, queda invitación y entra con ese rol al registrarse.' },
      { t: 'Cambiar o quitar', d: 'Cambia rol o áreas, desactiva el acceso, o «Quitar» una invitación.' },
    ],
    tips: ['Los permisos se aplican también en la base de datos: aunque alguien escriba una dirección a mano, no ve lo que no le toca.'],
  },
  {
    id: 'configuracion', titulo: 'Configuración', icon: 'Settings', ruta: '/configuracion', grupo: 'club', roles: MANAGER, mock: 'formulario',
    muestra: ['Club y reglas', 'Ciclos', 'Niveles', 'Facturación y pagos'],
    para: 'Ajustes que cambian poco: datos del club, ciclos, reglas, facturación y pagos.',
    pasos: [
      { t: 'Elige la pestaña', d: 'Club y reglas, Ciclos, Niveles, Facturación y pagos, Privadas, referidos y avisos.' },
      { t: 'Cambia y toca «Guardar»', d: 'Todo cambio queda registrado.' },
      { t: '«Nuevo ciclo»', d: 'Al empezar un ciclo escolar o trimestre.' },
    ],
  },

  // ───────────── App de las familias
  {
    id: 'p-inicio', titulo: 'Inicio de la familia', icon: 'House', ruta: '/', grupo: 'portal', roles: ['titular'], mock: 'celular',
    muestra: ['Próximas clases', 'Avisos del club', 'Saldo'],
    para: 'Lo primero que ve la familia: próximas clases, avisos, saldo y encuesta.',
    pasos: [
      { t: 'Regístrate', d: 'En la pantalla de entrada toca «Soy nuevo», llena tus datos y toca «Crear mi cuenta». Luego «Registrar a mi familia».' },
      { t: 'Agrega a tus hijos', d: 'Botón «Agregar» en Inicio o en Mi familia.' },
      { t: 'Revisa próximas clases y avisos', d: '«Ver todo» o «Ver pagos» para más detalle.' },
    ],
  },
  {
    id: 'p-clases', titulo: 'Clases e inscripciones', icon: 'CalendarDays', ruta: '/mis-clases', grupo: 'portal', roles: ['titular'], mock: 'celular',
    muestra: ['Ana · Natación N2', 'Lun y Mié 17:00', 'Avisar falta'],
    para: 'Inscribir a cada miembro, avisar faltas y pedir bajas.',
    pasos: [
      { t: '«Inscribir»', d: 'Solo aparecen los grupos de la edad de cada quien. Si está lleno, entra a lista de espera.' },
      { t: '«Avisar falta»', d: 'Con aviso a tiempo te queda una reposición.' },
      { t: '«Dar de baja»', d: 'El club te ofrecerá opciones antes (congelar, cambio de horario).' },
    ],
  },
  {
    id: 'p-reservar', titulo: 'Reservar', icon: 'CalendarCheck', ruta: '/reservas', grupo: 'portal', roles: ['titular'], mock: 'celular',
    muestra: ['Oberfit 7:00', '4 lugares', 'Reservar'],
    para: 'Reserva Oberfit, terapia, nutrición o privadas hasta 14 días antes.',
    pasos: [
      { t: 'Elige un horario disponible', d: 'Toca «Reservar».' },
      { t: '«Cancelar reserva»', d: 'Con la anticipación que marca el club para no perder la sesión.' },
    ],
  },
  {
    id: 'p-pagos', titulo: 'Pagos y facturas', icon: 'Receipt', ruta: '/mis-pagos', grupo: 'portal', roles: ['titular'], mock: 'celular',
    muestra: ['Estado de cuenta', 'Nov $1,350', 'Facturas'],
    para: 'Estado de cuenta, pagos realizados y facturas descargables.',
    pasos: [
      { t: 'Revisa tu estado de cuenta', d: 'Lo vencido en rojo.' },
      { t: 'Descarga tus facturas', d: 'Si pediste factura, aparece aquí al timbrarse.' },
      { t: '«Pagar en línea»', d: 'Se activa cuando el club conecte su procesador de pagos.' },
    ],
  },
  {
    id: 'p-progreso', titulo: 'Mi progreso y retos', icon: 'Trophy', ruta: '/progreso', grupo: 'portal', roles: ['titular'], mock: 'retos',
    muestra: ['Racha 5 semanas', '3 medallas', 'Reto del mes'],
    para: 'Constancia, rachas, medallas, retos del club, habilidades y boletas de los hijos.',
    pasos: [
      { t: 'Toca «Empezar»', d: 'Elige la meta de días por semana.' },
      { t: 'Privado o público', d: 'Solo tú ves tu progreso, o «Activar retos del club» para aparecer en las tablas (menores con permiso).' },
      { t: 'Gana medallas y puntos', d: 'Una falta justificada o reposición no rompe la racha.' },
    ],
  },
  {
    id: 'p-encasa', titulo: 'En casa y eventos', icon: 'House', ruta: '/en-casa', grupo: 'portal', roles: ['titular'], mock: 'celular',
    muestra: ['Practicar en casa', 'Festival de invierno', 'Inscribir'],
    para: 'Ejercicios para practicar en casa e inscripción a festivales y torneos.',
    pasos: [
      { t: 'Pestaña «Practicar en casa»', d: 'Juegos y ejercicios de lo que ven en clase.' },
      { t: 'Pestaña «Eventos» → «Inscribir»', d: 'Y consulta los resultados de tu familia.' },
    ],
  },
  {
    id: 'p-cuenta', titulo: 'Mi familia', icon: 'CircleUser', ruta: '/mi-cuenta', grupo: 'portal', roles: ['titular'], mock: 'celular',
    muestra: ['Socio #1065', 'Datos de contacto', 'Factura'],
    para: 'Miembros, datos de contacto y datos de factura.',
    pasos: [
      { t: '«Editar»', d: 'Actualiza teléfono, correo o datos fiscales.' },
      { t: 'Agrega o edita miembros', d: 'Hijos o pareja con su fecha de nacimiento.' },
    ],
  },
  {
    id: 'torre', titulo: 'Torre de control (uso de la plataforma)', icon: 'RadioTower', ruta: '/torre-control', grupo: 'club', roles: ['direccion'], mock: 'grafica',
    muestra: ['Personas', 'Sesiones', 'Copiloto', 'En línea'],
    para: 'Saber cuántas personas usan la plataforma, quién está en línea, cuánto tiempo, desde qué equipo, qué pantallas usan, qué guardan y qué le preguntan al copiloto. Solo Dirección.',
    pasos: [
      { t: 'Elige el periodo', d: 'Hoy, 7 días, 30 días o 3 meses.' },
      { t: '«Uso real» o «Ejemplo»', d: 'El uso real se registra solo, desde que cada persona abre la plataforma. «Ejemplo» muestra 45 días de uso inventado para enseñarla.' },
      { t: 'Lee los indicadores', d: 'Personas que la usaron (personal y familias), sesiones y tiempo promedio, preguntas al copiloto y porcentaje desde celular o con la app instalada.' },
      { t: '«Cuentas y uso»', d: 'Cuántas cuentas del personal y de familias la usaron en los últimos 30 días y cuántas nunca han entrado.' },
      { t: 'Gráficas', d: 'Personas por día, uso por puesto, pantallas más usadas, horas de más uso y dispositivos, sistemas y navegadores.' },
      { t: 'Copiloto y acciones', d: 'Las últimas preguntas al copiloto, lo que más se guarda y las pantallas que casi nadie usa (candidatas a simplificar o a capacitar).' },
      { t: 'Personas', d: 'Busca por nombre o filtra por puesto. Toca una persona para ver su bitácora: cada sesión, pantalla abierta, acción guardada y pregunta.' },
      { t: '«Descargar CSV»', d: 'Baja la lista de personas con su uso del periodo para Excel.' },
    ],
    tips: [
      'Una sesión empieza al abrir la plataforma y termina tras 30 minutos sin actividad.',
      'El copiloto también responde «¿cuántas personas usaron la plataforma esta semana?».',
      'Lo de «Ejemplo» nunca se mezcla con el uso real y se borra junto con los demás datos demo.',
    ],
  },
];

/** Módulos que una persona con ese rol puede usar, en el orden del manual. */
export function modulosDe(role: AppRole | 'todos'): Modulo[] {
  return role === 'todos' ? MODULOS : MODULOS.filter((m) => m.roles.includes(role));
}

export function buscar(mods: Modulo[], q: string): Modulo[] {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const k = n(q.trim());
  if (!k) return mods;
  return mods.filter((m) => n([m.titulo, m.para, ...m.pasos.map((p) => `${p.t} ${p.d ?? ''}`), ...(m.tips ?? [])].join(' ')).includes(k));
}

// ── Avance (qué módulos ya revisó esta persona) y guía flotante sobre la pantalla real.
const VISTOS = 'ob-manual-vistos';
export function getVistos(): string[] {
  try { return JSON.parse(localStorage.getItem(VISTOS) ?? '[]'); } catch { return []; }
}
export function setVisto(id: string, v: boolean) {
  const s = new Set(getVistos());
  if (v) s.add(id); else s.delete(id);
  try { localStorage.setItem(VISTOS, JSON.stringify([...s])); } catch { /* sin almacenamiento */ }
}

const GUIA = 'ob-guia';
export interface GuiaActiva { id: string; paso: number; min?: boolean }
export function getGuia(): GuiaActiva | null {
  try { return JSON.parse(sessionStorage.getItem(GUIA) ?? 'null'); } catch { return null; }
}
export function setGuia(g: GuiaActiva | null) {
  try { if (g) sessionStorage.setItem(GUIA, JSON.stringify(g)); else sessionStorage.removeItem(GUIA); } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new Event('ob-guia'));
}
