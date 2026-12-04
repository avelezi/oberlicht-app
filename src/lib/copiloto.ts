import { supabase, friendlyError } from './supabase';
import { todayMx } from './format';
import { FUNCIONES_LECTURA, TABLAS_CONOCIDAS } from './copiloto-lectura';
import type { Pagina } from './nav';

// Copiloto: la IA decide qué hacer y la APP lo ejecuta con la sesión de la persona (aplican sus permisos).
// Consultas → al momento. Acciones (funciones que cambian datos o guardar registros) → la persona confirma.

export type Bloque =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };
export interface Mensaje { role: 'user' | 'assistant'; content: string | Bloque[] }

export type Evento =
  | { tipo: 'usuario'; texto: string }
  | { tipo: 'copiloto'; texto: string }
  | { tipo: 'consulta'; texto: string }
  | { tipo: 'navego'; ruta: string; texto: string }
  | { tipo: 'accion'; id: string; resumen: string; estado: 'pendiente' | 'hecha' | 'cancelada' | 'error'; detalle?: string }
  | { tipo: 'error'; texto: string };

export interface PaginaCop extends Pagina { modulo: string }

/** Acciones rápidas que el buscador ofrece sin IA (abren la pantalla exacta). */
export const ATAJOS: { label: string; href: string; palabras: string; ids: string[] }[] = [
  { label: 'Nueva familia', href: '/socios?nueva=1', palabras: 'alta inscribir registrar socio nuevo familia', ids: ['socios'] },
  { label: 'Cobrar a una familia', href: '/cobros', palabras: 'cobro pago pagar caja', ids: ['cobros'] },
  { label: 'Ver adeudos vencidos', href: '/cobros?filtro=vencido', palabras: 'deuda debe vencido adeudo', ids: ['cobros'] },
  { label: 'Registrar una entrada', href: '/entrada', palabras: 'check in llegada acceso', ids: ['entrada'] },
  { label: 'Reportar una falla', href: '/mantenimiento?tab=ordenes', palabras: 'descompuesto falla orden trabajo arreglar', ids: ['mant'] },
  { label: 'Vender en barra o tienda', href: '/venta', palabras: 'vender venta pos cafe barra tienda', ids: ['ventas'] },
  { label: 'Pasar lista', href: '/asistencia', palabras: 'asistencia lista faltas', ids: ['asistencia'] },
  { label: 'Generar una rutina con IA', href: '/rutinas', palabras: 'rutina clase plan ejercicio', ids: ['rutinas'] },
];

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Búsqueda instantánea (sin IA) entre pantallas y atajos del puesto. */
export function buscarLocal(q: string, paginas: PaginaCop[]) {
  const t = sinAcentos(q.trim());
  if (!t) return [];
  const palabras = t.split(/\s+/);
  const ids = new Set(paginas.map((p) => p.id));
  const items = [
    ...ATAJOS.filter((a) => a.ids.some((i) => ids.has(i))).map((a) => ({ label: a.label, href: a.href, sub: 'Atajo', hay: sinAcentos(`${a.label} ${a.palabras}`) })),
    ...paginas.map((p) => ({ label: p.label, href: p.href, sub: p.modulo ? `${p.modulo} · ${p.desc}` : p.desc, hay: sinAcentos(`${p.label} ${p.desc} ${p.modulo} ${p.corto}`) })),
  ];
  return items
    .map((i) => ({ ...i, score: palabras.reduce((s, w) => s + (i.hay.includes(w) ? (sinAcentos(i.label).startsWith(w) ? 3 : 1) : 0), 0) }))
    .filter((i) => i.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

/** Sugerencias de arranque según el puesto. */
export function sugerenciasPara(role: string): string[] {
  switch (role) {
    case 'direccion': case 'administracion':
      return ['¿Cuánto cobramos esta semana y cuánto está vencido?', '¿Qué alumnos están en riesgo de baja?', 'Registra un pago de $1,500 en efectivo a la familia…', '¿Qué grupos tienen lugar en natación?'];
    case 'recepcion':
      return ['Registra la entrada de…', '¿Cuánto debe la familia…?', 'Cobra la mensualidad de…', '¿Hay lugar en ballet los martes?'];
    case 'coordinador':
      return ['¿Qué grupos de mi área están llenos?', '¿Quién faltó más este mes?', 'Muéstrame la lista de espera', 'Abre la evaluación de habilidades'];
    case 'coach':
      return ['¿Qué clases tengo hoy?', 'Pasa lista del grupo…', 'Arma una rutina de 45 min para…', '¿Quién está por lograr una medalla?'];
    case 'ventas':
      return ['¿Qué productos se están acabando?', 'Abre el punto de venta', '¿Cuánto vendimos hoy?'];
    case 'mantenimiento':
      return ['¿Qué tareas de mantenimiento tengo pendientes?', 'Registra el cloro de hoy: 1.5 ppm', 'Reporta que la bomba 2 hace ruido'];
    default:
      return ['¿Qué clases tenemos esta semana?', '¿Cuánto debo?', 'Quiero reservar una clase', '¿Cómo va el progreso de mis hijos?'];
  }
}

const RUTAS_DETALLE = ['/familias/', '/grupos/', '/boleta/', '/certificado/'];
function rutaPermitida(ruta: string, paginas: PaginaCop[]) {
  const path = ruta.split('?')[0]!;
  return paginas.some((p) => p.href === path) || RUTAS_DETALLE.some((r) => path.startsWith(r));
}

const recorta = (v: unknown, max = 12000) => {
  const s = JSON.stringify(v ?? null);
  return s.length > max ? s.slice(0, max) + '… (recortado: pide menos columnas o filtra más)' : s;
};

// Datos que nunca se envían al proveedor de IA (LLM02 · LFPDPPP datos sensibles): salud y medios de pago.
// El personal los consulta en su pantalla; el Copiloto responde que ahí se ven.
const CAMPOS_PRIVADOS = new Set(['medical_notes', 'allergies', 'card_token', 'card_last4', 'card_brand', 'emergency_phone']);
function sinPrivados(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sinPrivados);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => [k, CAMPOS_PRIVADOS.has(k) ? (x == null ? x : '(privado: ver en la ficha)') : sinPrivados(x)]));
  }
  return v;
}

type Filtro = { columna: string; op: string; valor: unknown };
async function consultarTabla(i: Record<string, unknown>) {
  const tabla = String(i.tabla ?? '');
  if (!TABLAS_CONOCIDAS.has(tabla)) return { error: `No existe la tabla ${tabla}` };
  const solo = i.solo_contar === true;
  let q = supabase.from(tabla).select(solo ? 'id' : String(i.columnas || '*'), solo ? { count: 'exact', head: true } : undefined);
  for (const f of (i.filtros as Filtro[] | undefined) ?? []) {
    const v = f.valor as never;
    switch (f.op) {
      case 'eq': q = q.eq(f.columna, v); break;
      case 'neq': q = q.neq(f.columna, v); break;
      case 'gt': q = q.gt(f.columna, v); break;
      case 'gte': q = q.gte(f.columna, v); break;
      case 'lt': q = q.lt(f.columna, v); break;
      case 'lte': q = q.lte(f.columna, v); break;
      case 'ilike': q = q.ilike(f.columna, String(v)); break;
      case 'in': q = q.in(f.columna, Array.isArray(v) ? v : [v]); break;
      case 'is': q = q.is(f.columna, v); break;
    }
  }
  const orden = i.orden as { columna?: string; desc?: boolean } | undefined;
  if (orden?.columna && !solo) q = q.order(orden.columna, { ascending: !orden.desc });
  if (!solo) q = q.limit(Math.min(Number(i.limite) || 25, 200));
  const { data, error, count } = await q;
  if (error) return { error: friendlyError(error) + ` (${error.message})` };
  return solo ? { total: count } : { filas: sinPrivados(data) };
}

async function ejecutarFuncion(nombre: string, args: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(nombre, args ?? {});
  if (error) return { error: friendlyError(error) + ` (${error.message})` };
  return { resultado: sinPrivados(data) };
}

async function guardarRegistro(i: Record<string, unknown>) {
  const tabla = String(i.tabla ?? '');
  if (!TABLAS_CONOCIDAS.has(tabla)) return { error: `No existe la tabla ${tabla}` };
  const valores = (i.valores ?? {}) as Record<string, unknown>;
  const r = i.accion === 'actualizar'
    ? await supabase.from(tabla).update(valores).eq('id', String(i.id ?? '')).select().maybeSingle()
    : await supabase.from(tabla).insert(valores).select().maybeSingle();
  if (r.error) return { error: friendlyError(r.error) + ` (${r.error.message})` };
  return { guardado: sinPrivados(r.data) };
}

/** ¿Esta herramienta necesita que la persona confirme? */
export function requiereConfirmar(b: { name: string; input: Record<string, unknown> }) {
  if (b.name === 'guardar_registro') return true;
  if (b.name === 'llamar_funcion') return !FUNCIONES_LECTURA.has(String(b.input.nombre ?? ''));
  return false;
}

export function resumenAccion(b: { name: string; input: Record<string, unknown> }) {
  return String(b.input.resumen ?? (b.name === 'guardar_registro' ? 'Guardar un registro' : 'Ejecutar una acción'));
}

/** Ejecuta una herramienta (ya confirmada si era acción) y devuelve el tool_result para la IA. */
export async function ejecutarHerramienta(
  b: { id: string; name: string; input: Record<string, unknown> },
  ctx: { paginas: PaginaCop[]; navegar: (r: string) => void },
): Promise<{ resultado: Bloque; evento?: Evento }> {
  const res = (v: unknown, err = false): Bloque => ({ type: 'tool_result', tool_use_id: b.id, content: recorta(v), ...(err ? { is_error: true } : {}) });
  try {
    if (b.name === 'ir_a') {
      const ruta = String(b.input.ruta ?? '/');
      if (!rutaPermitida(ruta, ctx.paginas)) return { resultado: res({ error: 'Esa pantalla no está disponible para este puesto' }, true) };
      ctx.navegar(ruta);
      const p = ctx.paginas.find((x) => x.href === ruta.split('?')[0]);
      return { resultado: res({ ok: true }), evento: { tipo: 'navego', ruta, texto: `Abrí ${p?.label ?? 'la pantalla'}` } };
    }
    if (b.name === 'consultar_tabla') {
      const r = await consultarTabla(b.input);
      return { resultado: res(r, 'error' in r), evento: { tipo: 'consulta', texto: 'Consulté los datos del club' } };
    }
    if (b.name === 'llamar_funcion') {
      const r = await ejecutarFuncion(String(b.input.nombre ?? ''), (b.input.argumentos ?? {}) as Record<string, unknown>);
      return { resultado: res(r, 'error' in r) };
    }
    if (b.name === 'guardar_registro') {
      const r = await guardarRegistro(b.input);
      return { resultado: res(r, 'error' in r) };
    }
    return { resultado: res({ error: 'Herramienta desconocida' }, true) };
  } catch (e) {
    return { resultado: res({ error: friendlyError(e) }, true) };
  }
}

/** Pide el siguiente turno a la IA. */
export async function pedirTurno(messages: Mensaje[], paginas: PaginaCop[], ruta: string) {
  const contexto = {
    ruta,
    hoy: todayMx(),
    paginas: paginas.map((p) => `${p.href} — ${p.label}${p.modulo ? ` · ${p.modulo}` : ''}`).join('\n'),
  };
  const { data, error } = await supabase.functions.invoke('copiloto', { body: { messages, contexto } });
  if (error) {
    let msg = friendlyError(error);
    try { const b = await (error as { context?: Response }).context?.json(); if (b?.error) msg = b.error; } catch { /* sin detalle */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data as { content: Bloque[]; stop_reason: string };
}

/** Texto con **negritas**, listas con «- » y saltos de línea → HTML seguro. */
export function miniMarkdown(t: string): string {
  const esc = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = esc.split('\n');
  let html = '';
  let enLista = false;
  for (const l of lines) {
    const m = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (m) { if (!enLista) { html += '<ul>'; enLista = true; } html += `<li>${m[1]}</li>`; continue; }
    if (enLista) { html += '</ul>'; enLista = false; }
    html += l.trim() ? `<p>${l}</p>` : '';
  }
  if (enLista) html += '</ul>';
  return html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}
