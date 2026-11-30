// Finanzas del club: rubros, agrupaciones y cálculos que usa la pantalla /finanzas.
// La base es efectivo: cuenta lo cobrado y lo pagado en el mes en que pasó.

export interface FinRow { mes: string; tipo: 'ingreso' | 'egreso'; rubro: string; area: string | null; monto: number }
export interface AlumnosRow { mes: string; area: string | null; alumnos: number }
export interface BudgetRow { year: number; kind: 'ingreso' | 'gasto'; category: string; month: number; amount: number }
export interface Closing { month: string; bank_balance: number | null; estimated_balance: number | null; totals: { ingresos?: number; gastos?: number; utilidad?: number }; notes: string | null; closed_at: string }

/** Ingresos de un club deportivo. «descuentos» es negativo (descuentos, hermanos y pagos con puntos). */
export const INGRESOS: Record<string, string> = {
  mensualidades: 'Mensualidades', inscripciones: 'Inscripciones', privadas: 'Clases privadas', sesiones: 'Sesiones y clases sueltas',
  casilleros: 'Renta de casilleros', barra_tienda: 'Barra y tienda', eventos: 'Eventos y torneos', renta_espacios: 'Renta de espacios',
  patrocinios: 'Patrocinios', otros: 'Otros ingresos', descuentos: 'Descuentos y puntos',
};
/** Rubros que se capturan a mano en «Otros ingresos». */
export const OTROS_INGRESOS: Record<string, string> = { eventos: 'Eventos y torneos', renta_espacios: 'Renta de espacios', patrocinios: 'Patrocinios', otros: 'Otros ingresos' };

export const GASTOS: Record<string, string> = {
  nomina: 'Nómina', honorarios: 'Honorarios', renta: 'Renta', servicios: 'Luz, agua, internet', alberca: 'Alberca (gas y químicos)',
  mantenimiento: 'Mantenimiento', insumos: 'Insumos de barra y tienda', marketing: 'Publicidad', otros: 'Otros gastos',
  impuestos: 'Impuestos', financiero: 'Seguros, créditos y comisiones',
};

/** Cómo se agrupan los gastos en el estado de resultados (lenguaje sencillo). */
export const GRUPOS_GASTO: { id: string; label: string; rubros: string[] }[] = [
  { id: 'personal', label: 'Personal', rubros: ['nomina', 'honorarios'] },
  { id: 'instalaciones', label: 'Instalaciones', rubros: ['renta', 'servicios', 'alberca', 'mantenimiento'] },
  { id: 'operacion', label: 'Operación y ventas', rubros: ['insumos', 'marketing', 'otros'] },
  { id: 'impuestos', label: 'Impuestos y financieros', rubros: ['impuestos', 'financiero'] },
];

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const mesKey = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;
export const mesNombre = (k: string) => `${MESES_LARGO[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
export function mesAnterior(k: string) { const y = Number(k.slice(0, 4)), m = Number(k.slice(5, 7)); return m === 1 ? mesKey(y - 1, 12) : mesKey(y, m - 1); }

export const pct = (a: number, b: number) => (b ? (a / b) * 100 : 0);
export const k$ = (n: number) => (Math.abs(n) >= 1000 ? `${n < 0 ? '−' : ''}$${Math.round(Math.abs(n) / 1000)}k` : `$${Math.round(n)}`);

/** Totales de un mes: por rubro, por área y en conjunto. */
export interface MesTotales {
  ingresos: number; gastos: number; utilidad: number; margen: number;
  ing: Record<string, number>; gas: Record<string, number>;
  ingArea: Record<string, number>; gasArea: Record<string, number>;
}

export function totalesMes(rows: FinRow[], mes: string | string[]): MesTotales {
  const set = new Set(Array.isArray(mes) ? mes : [mes]);
  const t: MesTotales = { ingresos: 0, gastos: 0, utilidad: 0, margen: 0, ing: {}, gas: {}, ingArea: {}, gasArea: {} };
  for (const r of rows) {
    if (!set.has(r.mes)) continue;
    const v = Number(r.monto), a = r.area ?? 'general';
    if (r.tipo === 'ingreso') { t.ingresos += v; t.ing[r.rubro] = (t.ing[r.rubro] ?? 0) + v; t.ingArea[a] = (t.ingArea[a] ?? 0) + v; }
    else { t.gastos += v; t.gas[r.rubro] = (t.gas[r.rubro] ?? 0) + v; t.gasArea[a] = (t.gasArea[a] ?? 0) + v; }
  }
  t.utilidad = t.ingresos - t.gastos;
  t.margen = pct(t.utilidad, t.ingresos);
  return t;
}

export function alumnosMes(rows: AlumnosRow[], mes: string, area: string | null = null) {
  return rows.find((r) => r.mes === mes && (r.area ?? null) === area)?.alumnos ?? 0;
}

/** Presupuesto de un mes por rubro. */
export function presupuestoMes(b: BudgetRow[], year: number, month: number) {
  const ing: Record<string, number> = {}, gas: Record<string, number> = {};
  for (const r of b) if (r.year === year && r.month === month) (r.kind === 'ingreso' ? ing : gas)[r.category] = Number(r.amount);
  const sum = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);
  return { ing, gas, ingresos: sum(ing), gastos: sum(gas), hay: b.some((r) => r.year === year && r.month === month && Number(r.amount) > 0) };
}

/** Utilidad por área: ingresos y gastos directos de cada área, más su parte de los gastos generales. */
export interface AreaUtil { area: string; ingresos: number; directos: number; contribucion: number; generales: number; utilidad: number; margen: number; alumnos: number }

export function utilidadPorArea(t: MesTotales, areas: string[], alumnos: Record<string, number>, reparto: 'ingresos' | 'alumnos'): { filas: AreaUtil[]; general: AreaUtil } {
  const gastoGeneral = t.gasArea.general ?? 0;
  const base = areas.map((a) => (reparto === 'alumnos' ? alumnos[a] ?? 0 : Math.max(0, t.ingArea[a] ?? 0)));
  const totalBase = base.reduce((s, v) => s + v, 0);
  const filas = areas.map((a, i) => {
    const ingresos = t.ingArea[a] ?? 0, directos = t.gasArea[a] ?? 0;
    const generales = totalBase > 0 ? (gastoGeneral * base[i]) / totalBase : 0;
    const utilidad = ingresos - directos - generales;
    return { area: a, ingresos, directos, contribucion: ingresos - directos, generales, utilidad, margen: pct(utilidad, ingresos), alumnos: alumnos[a] ?? 0 };
  }).filter((f) => f.ingresos || f.directos || f.generales);
  const ingG = t.ingArea.general ?? 0;
  const general = { area: 'general', ingresos: ingG, directos: 0, contribucion: ingG, generales: totalBase > 0 ? 0 : gastoGeneral, utilidad: ingG - (totalBase > 0 ? 0 : gastoGeneral), margen: 0, alumnos: 0 };
  return { filas, general };
}

/** Estimado de un mes futuro: presupuesto si existe; si no, promedio de los últimos 3 meses reales. */
export function estimadoMes(rows: FinRow[], budget: BudgetRow[], year: number, month: number, ultimosReales: string[]): { ing: Record<string, number>; gas: Record<string, number>; fuente: 'presupuesto' | 'promedio' } {
  const p = presupuestoMes(budget, year, month);
  if (p.hay) return { ing: p.ing, gas: p.gas, fuente: 'presupuesto' };
  const t = totalesMes(rows, ultimosReales);
  const n = Math.max(1, ultimosReales.length);
  const div = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v / n]));
  return { ing: div(t.ing), gas: div(t.gas), fuente: 'promedio' };
}
