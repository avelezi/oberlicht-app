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
export const k$ = (n: number) => (Math.abs(n) >= 1e6 ? `${n < 0 ? '−' : ''}$${(Math.abs(n) / 1e6).toFixed(1)}M` : Math.abs(n) >= 1000 ? `${n < 0 ? '−' : ''}$${Math.round(Math.abs(n) / 1000)}k` : `$${Math.round(n)}`);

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

// ─────────────────────────────────────────────────────────────
// Pronóstico a 5 años
// ─────────────────────────────────────────────────────────────
/** Supuestos de un año, en % anual. */
export interface SupuestosAnio { precio: number; alumnos: number; inflacion: number; nomina: number; renta: number }
/** Concepto extraordinario del pronóstico: ingreso o gasto no programado, o un préstamo. Montos fijos (no crecen con la inflación). */
export interface Concepto {
  id: string; nombre: string; tipo: 'ingreso' | 'gasto' | 'prestamo'; monto: number; desde: string;
  repetir: 'una' | 'mensual' | 'anual'; hasta?: string | null; tasa?: number; plazo?: number; demo?: boolean;
}
export interface PronosticoCfg {
  mes_aumento: number; base_meses: number; anios: Record<string, Partial<SupuestosAnio>>;
  /** Monto al mes de partida por concepto (`ingreso:mensualidades`, `gasto:renta`); reemplaza el promedio real. */
  montos?: Record<string, number>;
  conceptos?: Concepto[];
  /** Efectivo mínimo que el club quiere tener siempre en el banco. */
  saldo_minimo?: number;
  /** Efectivo de partida capturado a mano (si no, se usa el saldo del banco del último mes cerrado). */
  saldo_partida?: { mes: string; monto: number } | null;
}
export const TIPO_CONCEPTO: Record<Concepto['tipo'], string> = { ingreso: 'Ingreso extraordinario', gasto: 'Gasto extraordinario', prestamo: 'Préstamo o crédito' };
export const REPETIR: Record<Concepto['repetir'], string> = { una: 'Una sola vez', mensual: 'Cada mes', anual: 'Cada año' };
/** Pago mensual fijo de un préstamo (amortización con pagos iguales). */
export function cuotaPrestamo(monto: number, tasaAnual = 0, plazo = 12) {
  const n = Math.max(1, plazo), r = (tasaAnual || 0) / 1200;
  return r ? (monto * r) / (1 - Math.pow(1 + r, -n)) : monto / n;
}
const mesesEntre = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

export const SUPUESTOS_DEF: SupuestosAnio = { precio: 6, alumnos: 5, inflacion: 4, nomina: 6, renta: 4 };
export const PRONOSTICO_DEF: PronosticoCfg = { mes_aumento: 1, base_meses: 6, anios: {} };
export const SUPUESTOS: { key: keyof SupuestosAnio; label: string; hint: string }[] = [
  { key: 'precio', label: 'Aumento de mensualidades e inscripciones', hint: 'Cuánto suben los precios de membresías y clases' },
  { key: 'alumnos', label: 'Crecimiento de alumnos', hint: 'Cuántos alumnos más (o menos, con signo −) al año' },
  { key: 'inflacion', label: 'Inflación', hint: 'Servicios, alberca, insumos, publicidad, otros ingresos y gastos' },
  { key: 'nomina', label: 'Aumento de sueldos', hint: 'Nómina y honorarios' },
  { key: 'renta', label: 'Aumento de la renta', hint: 'Según el contrato del inmueble' },
];
export const supuestosAnio = (cfg: PronosticoCfg, y: number): SupuestosAnio => ({ ...SUPUESTOS_DEF, ...(cfg.anios[String(y)] ?? {}) });

/** Qué supuesto mueve cada rubro y si además crece con los alumnos. */
type Driver = 'precio' | 'inflacion' | 'nomina' | 'renta';
const DRIVER_ING: Record<string, [Driver, boolean]> = {
  mensualidades: ['precio', true], inscripciones: ['precio', true], descuentos: ['precio', true],
  privadas: ['inflacion', true], sesiones: ['inflacion', true], barra_tienda: ['inflacion', true], casilleros: ['inflacion', true],
};
const DRIVER_GAS: Record<string, [Driver, boolean]> = { nomina: ['nomina', false], honorarios: ['nomina', false], renta: ['renta', false], insumos: ['inflacion', true] };

export interface MesPron { key: string; ing: Record<string, number>; gas: Record<string, number>; alumnos: number; real: boolean; prestamo: number; pago: number }

const sigMes = (k: string) => { const y = Number(k.slice(0, 4)), m = Number(k.slice(5, 7)); return m === 12 ? mesKey(y + 1, 1) : mesKey(y, m + 1); };

/**
 * Meses terminados = lo real. El mes en curso y los siguientes = pronóstico.
 * El punto de partida es el promedio de los últimos meses terminados (solo los que ya tienen ingresos y gastos),
 * así que cada mes que termina y se cierra, el pronóstico se vuelve a calcular con lo más reciente.
 * Los aumentos de precio, sueldos, renta e inflación se aplican en el «mes de aumentos» de cada año;
 * el crecimiento de alumnos se reparte mes a mes.
 */
export function pronostico(rows: FinRow[], alumnos: AlumnosRow[], hoyMes: string, years: number[], cfg: PronosticoCfg): { meses: MesPron[]; base: string[]; promedio: { ing: Record<string, number>; gas: Record<string, number> } } {
  const conIng = new Set(rows.filter((r) => r.tipo === 'ingreso').map((r) => r.mes));
  const conGas = new Set(rows.filter((r) => r.tipo === 'egreso').map((r) => r.mes));
  const completos = [...conIng].filter((m) => m < hoyMes && conGas.has(m)).sort();
  const base = completos.slice(-Math.max(1, cfg.base_meses));
  const t = totalesMes(rows, base);
  const n = Math.max(1, base.length);
  const prom = { ing: Object.fromEntries(Object.entries(t.ing).map(([k, v]) => [k, v / n])), gas: Object.fromEntries(Object.entries(t.gas).map(([k, v]) => [k, v / n])) };
  // Montos de partida editados a mano (al mes) reemplazan el promedio real
  for (const [k, v] of Object.entries(cfg.montos ?? {})) {
    const [tipo, r] = k.split(':');
    (tipo === 'ingreso' ? t.ing : t.gas)[r] = Number(v) * n;
  }
  const conceptos = cfg.conceptos ?? [];
  const ultimo = base[base.length - 1];
  const alumnosBase = ultimo ? alumnosMes(alumnos, ultimo) : 0;

  const meses: MesPron[] = [];
  const f: Record<Driver, number> = { precio: 1, inflacion: 1, nomina: 1, renta: 1 };
  let fa = 1, cur = hoyMes;
  const fin = mesKey(years[years.length - 1], 12);
  // Meses reales del primer año
  for (let m = 1; m <= 12; m++) {
    const k = mesKey(years[0], m);
    if (k >= hoyMes) break;
    const tm = totalesMes(rows, k);
    meses.push({ key: k, ing: tm.ing, gas: tm.gas, alumnos: alumnosMes(alumnos, k), real: true, prestamo: 0, pago: 0 });
  }
  while (cur <= fin) {
    const y = Number(cur.slice(0, 4)), s = supuestosAnio(cfg, y);
    fa *= Math.pow(1 + s.alumnos / 100, 1 / 12);
    if (Number(cur.slice(5, 7)) === cfg.mes_aumento) for (const d of Object.keys(f) as Driver[]) f[d] *= 1 + s[d] / 100;
    if (y >= years[0]) {
      const proj = (o: Record<string, number>, drv: Record<string, [Driver, boolean]>) =>
        Object.fromEntries(Object.entries(o).map(([r, v]) => { const [d, al] = drv[r] ?? ['inflacion', false]; return [r, (v / n) * f[d] * (al ? fa : 1)]; }));
      const ing = proj(t.ing, DRIVER_ING), gas = proj(t.gas, DRIVER_GAS);
      let prestamo = 0, pago = 0;
      for (const c of conceptos) {
        const m = Number(c.monto) || 0;
        if (!m || !c.desde) continue;
        if (c.tipo === 'prestamo') {
          if (cur === c.desde) prestamo += m;
          const k = mesesEntre(c.desde, cur);
          if (k >= 1 && k <= (c.plazo || 12)) pago += cuotaPrestamo(m, c.tasa, c.plazo || 12);
          continue;
        }
        const enRango = cur >= c.desde && (!c.hasta || cur <= c.hasta);
        const toca = c.repetir === 'una' ? cur === c.desde : c.repetir === 'mensual' ? enRango : enRango && cur.slice(5, 7) === c.desde.slice(5, 7);
        if (toca) (c.tipo === 'ingreso' ? ing : gas)['x:' + c.id] = ((c.tipo === 'ingreso' ? ing : gas)['x:' + c.id] ?? 0) + m;
      }
      meses.push({ key: cur, ing, gas, alumnos: Math.round(alumnosBase * fa), real: false, prestamo, pago });
    }
    cur = sigMes(cur);
  }
  return { meses, base, promedio: prom };
}
