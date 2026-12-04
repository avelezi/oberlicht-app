import type { NavGroup, NavItem } from '@/design-system';
import type { AppRole, DeptCode } from './types';

// Navegación por MÓDULOS. Antes Dirección veía ~35 entradas sueltas; ahora el menú muestra pocos módulos
// (Recepción, Socios, Clases, Academia, Dinero, Club) y dentro de cada uno, pestañas con sus pantallas.
// Los permisos reales viven en Supabase (RLS); esto solo decide qué ve cada puesto.

export interface Pagina extends NavItem { corto: string; desc: string }
export type ModuloId = 'recepcion' | 'socios' | 'clases' | 'academia' | 'dinero' | 'club';

const P = {
  consola:     { id: 'inicio', label: 'Inicio', corto: 'Inicio', icon: 'LayoutDashboard', href: '/', desc: 'Resumen del día, pendientes y alertas' },
  midia:       { id: 'inicio', label: 'Mi día', corto: 'Mi día', icon: 'Sun', href: '/', desc: 'Mis clases de hoy y pendientes' },
  entrada:     { id: 'entrada', label: 'Registrar entrada', corto: 'Entrada', icon: 'ScanLine', href: '/entrada', desc: 'Entradas y salidas de socios' },
  reservas:    { id: 'reservas', label: 'Reservas', corto: 'Reservas', icon: 'CalendarCheck', href: '/reservas', desc: 'Lugares en clases con cupo' },
  ventas:      { id: 'ventas', label: 'Punto de venta', corto: 'Venta', icon: 'ShoppingCart', href: '/venta', desc: 'Barra y tienda' },
  casilleros:  { id: 'casilleros', label: 'Casilleros', corto: 'Casilleros', icon: 'KeyRound', href: '/casilleros', desc: 'Renta y mapa de casilleros' },
  socios:      { id: 'socios', label: 'Socios y familias', corto: 'Familias', icon: 'Users', href: '/socios', desc: 'Expedientes, alumnos e inscripciones' },
  prospectos:  { id: 'prospectos', label: 'Prospectos y pruebas', corto: 'Prospectos', icon: 'UserPlus', href: '/prospectos', desc: 'Interesados y clases de prueba' },
  retencion:   { id: 'retencion', label: 'Retención', corto: 'Retención', icon: 'HeartHandshake', href: '/retencion', desc: 'Riesgo de baja y acciones' },
  encuestas:   { id: 'encuestas', label: 'Satisfacción', corto: 'Encuestas', icon: 'Smile', href: '/encuestas', desc: 'Encuestas NPS y seguimiento' },
  recordatorios: { id: 'recordatorios', label: 'Recordatorios', corto: 'Recordatorios', icon: 'BellRing', href: '/recordatorios', desc: 'Mensajes listos para WhatsApp o correo' },
  progresoclub: { id: 'progresoclub', label: 'Progreso y retos', corto: 'Retos', icon: 'Trophy', href: '/progreso-club', desc: 'Constancia, medallas y retos del club' },
  avisos:      { id: 'avisos', label: 'Avisos', corto: 'Avisos', icon: 'Megaphone', href: '/avisos', desc: 'Comunicados al personal y familias' },
  niveles:     { id: 'niveles', label: 'Niveles y grupos', corto: 'Grupos', icon: 'Layers', href: '/niveles', desc: 'Grupos, cupos, habilidades y lista de espera' },
  clases:      { id: 'clases', label: 'Horario de clases', corto: 'Horario', icon: 'CalendarDays', href: '/clases', desc: 'Horario semanal' },
  asistencia:  { id: 'asistencia', label: 'Pasar lista', corto: 'Lista', icon: 'ClipboardCheck', href: '/asistencia', desc: 'Asistencia de cada grupo' },
  evaluar:     { id: 'evaluar', label: 'Evaluar habilidades', corto: 'Evaluar', icon: 'Award', href: '/evaluar', desc: 'Habilidades, boletas y certificados' },
  privadas:    { id: 'privadas', label: 'Clases privadas', corto: 'Privadas', icon: 'UserCheck', href: '/privadas', desc: 'Agenda y comisiones' },
  rutinas:     { id: 'rutinas', label: 'Rutinas con IA', corto: 'Rutinas', icon: 'Sparkles', href: '/rutinas', desc: 'Rutinas de clase con IA' },
  biblioteca:  { id: 'biblioteca', label: 'Biblioteca de ejercicios', corto: 'Biblioteca', icon: 'BookOpen', href: '/biblioteca', desc: 'Videos «así no / así sí»' },
  programas:   { id: 'programas', label: 'Programas por ciclo', corto: 'Programas', icon: 'CalendarRange', href: '/programas', desc: 'Planeación por ciclo' },
  eventos:     { id: 'eventos', label: 'Eventos y competencias', corto: 'Eventos', icon: 'CalendarHeart', href: '/eventos', desc: 'Eventos, festivales y competencias' },
  escuela:     { id: 'escuela', label: 'Escuela de coaches', corto: 'Escuela', icon: 'GraduationCap', href: '/escuela-coaches', desc: 'Capacitación y certificación' },
  cobros:      { id: 'cobros', label: 'Cobros', corto: 'Cobros', icon: 'Wallet', href: '/cobros', desc: 'Cobrar, adeudos y corte de caja' },
  finanzas:    { id: 'finanzas', label: 'Finanzas', corto: 'Finanzas', icon: 'Calculator', href: '/finanzas', desc: 'Resultados, presupuesto, pronóstico y cierre' },
  flujo:       { id: 'flujo', label: 'Flujo de caja', corto: 'Flujo', icon: 'Banknote', href: '/flujo', desc: 'Efectivo y cuentas por pagar' },
  facturas:    { id: 'facturas', label: 'Facturación (CFDI)', corto: 'Facturas', icon: 'FileText', href: '/facturacion', desc: 'Facturas CFDI 4.0' },
  planes:      { id: 'planes', label: 'Planes y precios', corto: 'Precios', icon: 'Tags', href: '/planes', desc: 'Planes, paquetes y precios' },
  productos:   { id: 'productos', label: 'Productos e inventario', corto: 'Inventario', icon: 'Package', href: '/productos', desc: 'Productos, existencias y compras' },
  cupones:     { id: 'cupones', label: 'Promociones y puntos', corto: 'Promos', icon: 'TicketPercent', href: '/cupones', desc: 'Cupones, referidos y puntos' },
  analiticas:  { id: 'analiticas', label: 'Analíticas', corto: 'Analíticas', icon: 'LineChart', href: '/analiticas', desc: 'Gráficas de uso, retención y dinero' },
  reportes:    { id: 'reportes', label: 'Reportes', corto: 'Reportes', icon: 'BarChart3', href: '/reportes', desc: 'Reportes para descargar' },
  mant:        { id: 'mant', label: 'Mantenimiento', corto: 'Mantenim.', icon: 'Wrench', href: '/mantenimiento', desc: 'Alberca, equipos, órdenes y compras' },
  personal:    { id: 'personal', label: 'Personal y permisos', corto: 'Personal', icon: 'IdCard', href: '/personal', desc: 'Cuentas, puestos y áreas' },
  ajustes:     { id: 'ajustes', label: 'Configuración', corto: 'Ajustes', icon: 'Settings', href: '/configuracion', desc: 'Reglas, catálogos y datos del club' },
  torre:       { id: 'torre', label: 'Torre de control', corto: 'Torre', icon: 'RadioTower', href: '/torre-control', desc: 'Quién usa la plataforma y cómo' },
  // Portal de familias
  inicioFam:   { id: 'inicio', label: 'Inicio', corto: 'Inicio', icon: 'LayoutDashboard', href: '/', desc: 'Resumen de mi familia' },
  misclases:   { id: 'misclases', label: 'Clases e inscripciones', corto: 'Clases', icon: 'CalendarDays', href: '/mis-clases', desc: 'Clases e inscripciones' },
  progreso:    { id: 'progreso', label: 'Mi progreso y retos', corto: 'Progreso', icon: 'Trophy', href: '/progreso', desc: 'Constancia y retos' },
  encasa:      { id: 'encasa', label: 'En casa y eventos', corto: 'En casa', icon: 'House', href: '/en-casa', desc: 'Tareas en casa y eventos' },
  misreservas: { id: 'reservas', label: 'Reservar', corto: 'Reservar', icon: 'CalendarCheck', href: '/reservas', desc: 'Reservar lugar' },
  mispagos:    { id: 'mispagos', label: 'Pagos y facturas', corto: 'Pagos', icon: 'Receipt', href: '/mis-pagos', desc: 'Pagos y facturas' },
  micuenta:    { id: 'micuenta', label: 'Mi familia', corto: 'Familia', icon: 'CircleUser', href: '/mi-cuenta', desc: 'Datos de mi familia' },
  manual:      { id: 'manual', label: 'Manual de uso', corto: 'Manual', icon: 'BookOpenCheck', href: '/manual', desc: 'Cómo se usa cada pantalla' },
} satisfies Record<string, Pagina>;
type PId = keyof typeof P;

/** Los 6 módulos del personal, en orden. Cada pantalla pertenece a uno solo. */
export const MODULOS_APP: { id: ModuloId; label: string; icon: string; desc: string; paginas: PId[] }[] = [
  { id: 'recepcion', label: 'Recepción', icon: 'ScanLine', desc: 'Entradas, reservas, venta y casilleros', paginas: ['entrada', 'reservas', 'ventas', 'casilleros'] },
  { id: 'socios', label: 'Socios', icon: 'Users', desc: 'Familias, prospectos, retención y comunicación', paginas: ['socios', 'prospectos', 'retencion', 'encuestas', 'recordatorios', 'progresoclub', 'avisos'] },
  { id: 'clases', label: 'Clases', icon: 'Layers', desc: 'Grupos, horario, lista, evaluaciones y privadas', paginas: ['niveles', 'clases', 'asistencia', 'evaluar', 'privadas'] },
  { id: 'academia', label: 'Academia', icon: 'GraduationCap', desc: 'Rutinas con IA, ejercicios, programas, eventos y escuela de coaches', paginas: ['rutinas', 'biblioteca', 'programas', 'eventos', 'escuela'] },
  { id: 'dinero', label: 'Dinero', icon: 'Wallet', desc: 'Cobros, finanzas, flujo, facturas, precios, inventario y promociones', paginas: ['cobros', 'finanzas', 'flujo', 'facturas', 'planes', 'productos', 'cupones'] },
  { id: 'club', label: 'Club', icon: 'Building2', desc: 'Analíticas, reportes, mantenimiento, personal y configuración', paginas: ['analiticas', 'reportes', 'mant', 'personal', 'ajustes', 'torre'] },
];

const BOOKABLE: DeptCode[] = ['oberfit', 'terapia', 'nutricion', 'natacion'];

/** Qué pantallas ve cada puesto (mismo alcance que antes de agrupar en módulos). */
function accesos(role: AppRole, depts: DeptCode[]): PId[] {
  const book: PId[] = depts.some((d) => BOOKABLE.includes(d)) ? ['reservas'] : [];
  const pool: PId[] = depts.includes('natacion') || depts.includes('mantenimiento') ? ['mant'] : [];
  switch (role) {
    case 'direccion':
      return ['consola', 'entrada', 'reservas', 'ventas', 'casilleros', 'socios', 'prospectos', 'retencion', 'encuestas', 'recordatorios', 'progresoclub', 'avisos',
        'niveles', 'clases', 'asistencia', 'evaluar', 'privadas', 'rutinas', 'biblioteca', 'programas', 'eventos', 'escuela',
        'cobros', 'finanzas', 'flujo', 'facturas', 'planes', 'productos', 'cupones', 'analiticas', 'reportes', 'mant', 'personal', 'ajustes', 'torre'];
    case 'administracion':
      return ['consola', 'ventas', 'casilleros', 'socios', 'prospectos', 'retencion', 'encuestas', 'recordatorios', 'progresoclub', 'avisos',
        'niveles', 'privadas', 'rutinas', 'biblioteca', 'programas', 'eventos', 'escuela',
        'cobros', 'finanzas', 'flujo', 'facturas', 'planes', 'productos', 'cupones', 'analiticas', 'reportes', 'mant', 'personal', 'ajustes'];
    case 'recepcion':
      return ['consola', 'entrada', 'reservas', 'ventas', 'casilleros', 'socios', 'prospectos', 'retencion', 'encuestas', 'recordatorios', 'progresoclub', 'avisos',
        'niveles', 'clases', 'privadas', 'eventos', 'cobros', 'mant'];
    case 'coordinador':
      return ['consola', ...book, 'socios', 'prospectos', 'retencion', 'encuestas', 'recordatorios', 'progresoclub', 'avisos',
        'niveles', 'clases', 'asistencia', 'evaluar', 'privadas', 'rutinas', 'biblioteca', 'programas', 'eventos', 'escuela', 'analiticas', 'reportes', 'mant'];
    case 'coach':
      return ['midia', ...book, 'progresoclub', 'asistencia', 'evaluar', 'clases', 'privadas', 'rutinas', 'biblioteca', 'programas', 'eventos', 'escuela', ...pool];
    case 'ventas':
      return ['ventas', 'productos', 'prospectos', 'avisos'];
    case 'mantenimiento':
      return ['mant', 'avisos'];
    case 'titular':
    default:
      return ['inicioFam', 'misclases', 'progreso', 'encasa', 'misreservas', 'mispagos', 'micuenta'];
  }
}

/** Una entrada del menú principal: un módulo con sus pantallas, o una pantalla suelta. */
export interface Entrada extends NavItem { paginas: Pagina[]; desc: string }

/**
 * Menú principal del puesto. Los puestos con pocas pantallas (barra, mantenimiento, familias) ven sus pantallas
 * directas; los demás ven Inicio + módulos. Un módulo con una sola pantalla se muestra como esa pantalla.
 */
export function entradasFor(role: AppRole, depts: DeptCode[]): Entrada[] {
  const ids = accesos(role, depts);
  const pag = (id: PId): Pagina => P[id];
  if (ids.length <= 7) return ids.map((id) => ({ ...pag(id), paginas: [pag(id)] }));
  const out: Entrada[] = [];
  const inicio = ids.find((i) => i === 'consola' || i === 'midia');
  if (inicio) out.push({ ...pag(inicio), paginas: [pag(inicio)] });
  for (const m of MODULOS_APP) {
    // Pestañas en el orden del puesto (p. ej. el coach ve primero «Lista»)
    const ps = ids.filter((p) => m.paginas.includes(p)).map(pag);
    if (!ps.length) continue;
    if (ps.length === 1) out.push({ ...ps[0]!, paginas: ps });
    else out.push({ id: m.id, label: m.label, icon: m.icon, href: ps[0]!.href, desc: m.desc, paginas: ps });
  }
  return out;
}

/** Todas las pantallas del puesto (para el copiloto y el buscador). */
export function paginasFor(role: AppRole, depts: DeptCode[]): (Pagina & { modulo: string })[] {
  return [
    ...entradasFor(role, depts).flatMap((e) => e.paginas.map((p) => ({ ...p, modulo: e.paginas.length > 1 ? e.label : '' }))),
    { ...P.manual, modulo: 'Ayuda' },
  ];
}

/** Menú lateral (escritorio): una sola lista corta de módulos + Ayuda. */
export function navFor(role: AppRole, depts: DeptCode[]): NavGroup[] {
  return [{ items: entradasFor(role, depts) }, { label: 'Ayuda', items: [P.manual] }];
}

/** Qué entrada del menú y qué pestaña corresponden a la ruta actual. */
export function activoPara(pathname: string, entradas: Entrada[]): { entrada?: Entrada; pagina?: Pagina } {
  const alias = pathname.startsWith('/familias') ? '/socios'
    : pathname.startsWith('/grupos') ? '/niveles'
    : pathname.startsWith('/boleta') || pathname.startsWith('/certificado') ? '/evaluar'
    : pathname;
  for (const e of entradas) {
    const exacta = e.paginas.find((p) => p.href === alias);
    if (exacta) return { entrada: e, pagina: exacta };
  }
  for (const e of entradas) {
    const pref = e.paginas.filter((p) => p.href !== '/' && alias.startsWith(p.href)).sort((a, b) => b.href.length - a.href.length)[0];
    if (pref) return { entrada: e, pagina: pref };
  }
  if (pathname === '/manual') return {};
  return { entrada: entradas[0], pagina: entradas[0]?.paginas[0] };
}

/** Barra inferior en celular: Inicio + los módulos más usados por el puesto (máximo 4). El resto vive en «Más». */
const TABS_BY_ROLE: Record<AppRole, string[]> = {
  direccion: ['inicio', 'socios', 'dinero', 'clases'],
  administracion: ['inicio', 'dinero', 'socios', 'club'],
  recepcion: ['recepcion', 'socios', 'cobros', 'inicio'],
  coordinador: ['inicio', 'clases', 'socios', 'academia'],
  coach: ['inicio', 'clases', 'academia', 'progresoclub'],
  ventas: ['ventas', 'productos', 'prospectos', 'avisos'],
  mantenimiento: ['mant', 'avisos'],
  titular: ['inicio', 'misclases', 'reservas', 'mispagos'],
};

export function tabsFor(role: AppRole, entradas: Entrada[]): (Entrada & { corto: string })[] {
  return TABS_BY_ROLE[role]
    .map((id) => entradas.find((e) => e.id === id))
    .filter((e): e is Entrada => !!e)
    .map((e) => ({ ...e, corto: e.paginas.length > 1 ? e.label : (e.paginas[0] as Pagina).corto }));
}

/** Pantalla con la que abre cada rol: su tarea más frecuente. */
export const HOME_BY_ROLE: Record<AppRole, string> = {
  direccion: '/', administracion: '/', recepcion: '/entrada', coordinador: '/', coach: '/', ventas: '/venta', mantenimiento: '/mantenimiento', titular: '/',
};
