import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Download, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Alert, Button, Card, CardHeader, ConfirmFooter, Field, Input, Modal, Segmented, Select, StatCard } from '@/design-system';
import { useAction, useAsync } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { downloadCsv, money0, todayMx } from '@/lib/format';
import { ErrorBox, Loading } from '@/components/common';
import { GroupedBars } from '@/components/charts';
import {
  GASTOS, GRUPOS_GASTO, INGRESOS, MESES, MESES_LARGO, PRONOSTICO_DEF, REPETIR, SUPUESTOS, TIPO_CONCEPTO, cuotaPrestamo, k$, mesNombre, pct, pronostico, supuestosAnio, totalesMes,
  type AlumnosRow, type Concepto, type FinRow, type MesPron, type PronosticoCfg, type SupuestosAnio,
} from '@/lib/finanzas';
import type { FinCfg, FinData } from '../Finanzas';

const ANIOS = 5;
interface Col { key: string; label: ReactNode; csv: string; ing: Record<string, number>; gas: Record<string, number>; alumnos: number | null; est: boolean; sub?: string; prestamo: number; pago: number; saldo: number | null; saldoMin: number | null }
const signo = (n: number) => `${n < 0 ? '−' : ''}${money0(Math.abs(n))}`;
const sum = (o: Record<string, number>, keys?: string[]) => (keys ?? Object.keys(o)).reduce((s, k) => s + (o[k] ?? 0), 0);

/** Pronóstico a 5 años: lo real de los meses terminados y un pronóstico que se recalcula cada mes con los supuestos. */
export function Pronostico({ d, onSaved }: { d: FinData; onSaved: () => void }) {
  const hoy = todayMx();
  const hoyMes = hoy.slice(0, 7);
  const y0 = Number(hoy.slice(0, 4));
  const years = Array.from({ length: ANIOS }, (_, i) => y0 + i);

  // Datos propios: este año y el anterior completos, sin importar el año elegido arriba
  const { data, error, reload } = useAsync(async () => {
    const desde = `${y0 - 1}-01-01`;
    const [rows, alumnos] = await Promise.all([
      must(supabase.rpc('fin_resumen', { p_desde: desde, p_hasta: hoy })),
      must(supabase.rpc('fin_alumnos', { p_desde: desde, p_hasta: hoy })),
    ]);
    return { rows: (rows as FinRow[]).map((r) => ({ ...r, monto: Number(r.monto) })), alumnos: alumnos as AlumnosRow[] };
  }, []);

  const guardado: PronosticoCfg = { ...PRONOSTICO_DEF, ...(d.cfg.pronostico ?? {}), anios: { ...(d.cfg.pronostico?.anios ?? {}) } };
  const [cfg, setCfg] = useState<PronosticoCfg>(guardado);
  const [cambios, setCambios] = useState(false);
  const [vista, setVista] = useState('anual');
  const [anioMes, setAnioMes] = useState(y0);
  const [editConcepto, setEditConcepto] = useState<Concepto | null>(null);
  const { busy, run } = useAction();

  const res = useMemo(() => (data ? pronostico(data.rows, data.alumnos, hoyMes, years, cfg) : null), [data, cfg]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data || !res) return <Loading />;

  const cerrados = new Set(d.closings.map((c) => c.month));
  const reales = res.meses.filter((m) => m.real);
  const ultimoCerrado = [...cerrados].sort().pop();
  const setSup = (y: number, k: keyof SupuestosAnio, v: string) => {
    setCambios(true);
    setCfg((c) => ({ ...c, anios: { ...c.anios, [y]: { ...supuestosAnio(c, y), [k]: Number(v) } } }));
  };
  const setCampo = (k: 'mes_aumento' | 'base_meses', v: number) => { setCambios(true); setCfg((c) => ({ ...c, [k]: v })); };
  const setCfgX = (f: (c: PronosticoCfg) => PronosticoCfg) => { setCambios(true); setCfg(f); };
  const conceptos = cfg.conceptos ?? [];
  const nombreX = (k: string) => conceptos.find((c) => 'x:' + c.id === k)?.nombre ?? 'Extraordinario';

  // Efectivo: parte del saldo del banco del último mes cerrado (o del capturado a mano) y suma el flujo de cada mes
  const ultCierre = d.closings.filter((c) => c.bank_balance != null).sort((a, b) => b.month.localeCompare(a.month))[0];
  const partida = cfg.saldo_partida ?? (ultCierre ? { mes: ultCierre.month, monto: Number(ultCierre.bank_balance) } : null);
  const saldoMes = new Map<string, number>();
  if (partida) {
    let saldo = partida.monto;
    const primero = res.meses[0]?.key ?? hoyMes;
    // Meses reales entre el cierre y el primer mes de la tabla (si el cierre es del año anterior)
    const prev = [...new Set(data.rows.map((r) => r.mes))].filter((m) => m > partida.mes && m < primero).sort();
    for (const m of prev) { const t = totalesMes(data.rows, m); saldo += t.ingresos - t.gastos; }
    for (const m of res.meses) {
      if (m.key <= partida.mes) continue;
      saldo += sum(m.ing) - sum(m.gas) + m.prestamo - m.pago;
      saldoMes.set(m.key, saldo);
    }
  }
  const minimo = cfg.saldo_minimo ?? 0;
  const serie = res.meses.filter((m) => saldoMes.has(m.key)).map((m) => ({ key: m.key, v: saldoMes.get(m.key)! }));
  const peor = serie.reduce<{ key: string; v: number } | null>((a, b) => (!a || b.v < a.v ? b : a), null);
  const primeroBajo = serie.find((x) => x.v < minimo);
  const falta = peor ? Math.max(0, minimo - peor.v) : 0;

  const guardar = async () => {
    const value: FinCfg = { ...d.cfg, pronostico: cfg };
    const ok = await run(() => must(supabase.from('settings').upsert({ key: 'finanzas', value, description: 'Finanzas: reparto, margen meta y supuestos del pronóstico' }).select()), 'Supuestos guardados');
    if (ok) { setCambios(false); onSaved(); }
  };

  // Columnas: por año (5) o mes por mes de un año
  const juntar = (ms: MesPron[]) => {
    const ing: Record<string, number> = {}, gas: Record<string, number> = {};
    for (const m of ms) { for (const [k, v] of Object.entries(m.ing)) ing[k] = (ing[k] ?? 0) + v; for (const [k, v] of Object.entries(m.gas)) gas[k] = (gas[k] ?? 0) + v; }
    return { ing, gas };
  };
  const porAnio: Col[] = years.map((y) => {
    const ms = res.meses.filter((m) => m.key.startsWith(`${y}-`));
    const nReal = ms.filter((m) => m.real).length;
    const { ing, gas } = juntar(ms);
    const al = ms.length ? Math.round(ms.reduce((s, m) => s + m.alumnos, 0) / ms.length) : null;
    const sub = nReal === 12 ? 'real' : nReal ? `${nReal} reales + ${12 - nReal} pronóstico` : 'pronóstico';
    const sal = ms.map((m) => saldoMes.get(m.key)).filter((v): v is number => v !== undefined);
    return { key: String(y), label: String(y), csv: `${y} (${sub})`, ing, gas, alumnos: al, est: nReal < 12, sub,
      prestamo: ms.reduce((a, m) => a + m.prestamo, 0), pago: ms.reduce((a, m) => a + m.pago, 0),
      saldo: saldoMes.get(`${y}-12`) ?? null, saldoMin: sal.length ? Math.min(...sal) : null };
  });
  const porMes: Col[] = res.meses.filter((m) => m.key.startsWith(`${anioMes}-`)).map((m) => {
    const mm = MESES[Number(m.key.slice(5, 7)) - 1];
    const sub = m.real ? (cerrados.has(m.key) ? 'cerrado' : 'sin cerrar') : m.key === hoyMes ? 'en curso' : '';
    return { key: m.key, label: mm, csv: `${mm} ${anioMes}${m.real ? '' : ' (pronóstico)'}`, ing: m.ing, gas: m.gas, alumnos: m.alumnos || null, est: !m.real, sub,
      prestamo: m.prestamo, pago: m.pago, saldo: saldoMes.get(m.key) ?? null, saldoMin: null };
  });
  const cols = vista === 'anual' ? porAnio : porMes;

  const rubrosIng = Object.keys(INGRESOS).filter((r) => cols.some((c) => Math.abs(c.ing[r] ?? 0) >= 1));
  type Linea = { id: string; label: string; val: (c: Col, i: number) => number | null; kind: 'head' | 'row' | 'total' | 'result' | 'pct' | 'info' | 'cash' };
  const xIng = [...new Set(cols.flatMap((c) => Object.keys(c.ing).filter((k) => k.startsWith('x:'))))];
  const xGas = [...new Set(cols.flatMap((c) => Object.keys(c.gas).filter((k) => k.startsWith('x:'))))];
  const hayPrestamos = cols.some((c) => c.prestamo || c.pago);
  const util = (c: Col) => sum(c.ing) - sum(c.gas);
  const lineas: Linea[] = [
    { id: 'hi', label: 'Ingresos', val: () => null, kind: 'head' },
    ...rubrosIng.map((r): Linea => ({ id: 'i' + r, label: INGRESOS[r], val: (c) => c.ing[r] ?? 0, kind: 'row' })),
    ...xIng.map((k): Linea => ({ id: k, label: nombreX(k), val: (c) => c.ing[k] ?? 0, kind: 'row' })),
    { id: 'ti', label: 'Total de ingresos', val: (c) => sum(c.ing), kind: 'total' },
    { id: 'hg', label: 'Gastos', val: () => null, kind: 'head' },
    ...GRUPOS_GASTO.filter((g) => cols.some((c) => sum(c.gas, g.rubros) >= 1)).map((g): Linea => ({ id: 'g' + g.id, label: g.label, val: (c) => sum(c.gas, g.rubros), kind: 'row' })),
    ...xGas.map((k): Linea => ({ id: k, label: nombreX(k), val: (c) => c.gas[k] ?? 0, kind: 'row' })),
    { id: 'tg', label: 'Total de gastos', val: (c) => sum(c.gas), kind: 'total' },
    { id: 'u', label: 'Utilidad (lo que le queda al club)', val: util, kind: 'result' },
    { id: 'm', label: 'Margen', val: (c) => pct(util(c), sum(c.ing)), kind: 'pct' },
    ...(vista === 'anual' ? [{ id: 'c', label: 'Crecimiento de ingresos', val: (c: Col, i: number) => (i ? pct(sum(c.ing) - sum(cols[i - 1].ing), sum(cols[i - 1].ing)) : null), kind: 'pct' as const }] : []),
    { id: 'a', label: vista === 'anual' ? 'Alumnos promedio' : 'Alumnos con mensualidad', val: (c) => c.alumnos, kind: 'info' },
    ...(partida || hayPrestamos ? [{ id: 'he', label: 'Efectivo', val: () => null, kind: 'head' as const }] : []),
    ...(hayPrestamos ? [
      { id: 'pr', label: 'Préstamos recibidos', val: (c: Col) => c.prestamo, kind: 'row' as const },
      { id: 'pp', label: 'Pagos de préstamos', val: (c: Col) => (c.pago ? -c.pago : 0), kind: 'row' as const },
    ] : []),
    ...(partida ? [{ id: 's', label: vista === 'anual' ? 'Efectivo al cierre del año' : 'Efectivo al final del mes', val: (c: Col) => c.saldo, kind: 'cash' as const }] : []),
    ...(partida && vista === 'anual' ? [{ id: 'sm', label: 'Efectivo más bajo del año', val: (c: Col) => c.saldoMin, kind: 'cash' as const }] : []),
  ];
  const fmt = (l: Linea, v: number | null) => {
    if (v === null) return '';
    if (l.kind === 'pct') return `${v < 0 ? '−' : l.id === 'c' ? '+' : ''}${Math.abs(v).toFixed(0)}%`;
    if (l.id === 'a') return v ? String(Math.round(v)) : '—';
    return `${v < 0 ? '−' : ''}${money0(Math.abs(v))}`;
  };

  const ultimo = porAnio[ANIOS - 1], primero = porAnio[0];
  const acum = porAnio.reduce((s, c) => s + util(c), 0);

  return (
    <>
      <div className="mb-4"><Alert tone="info" title="Cómo funciona">
        Los meses que ya terminaron son <b>reales</b>{ultimoCerrado ? <> (cerrados hasta {mesNombre(ultimoCerrado)})</> : null}; desde {mesNombre(hoyMes)} es <b>pronóstico</b>.
        El punto de partida es el promedio de los últimos {res.base.length} meses terminados{res.base.length ? <> ({mesNombre(res.base[0])} a {mesNombre(res.base[res.base.length - 1])})</> : null},
        y crece con los supuestos de abajo. Cada mes que termina y se cierra pasa a real y los meses y años siguientes se recalculan solos.
      </Alert></div>

      <div className="ob-stats mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`Ingresos ${y0} (cierre estimado)`} value={money0(sum(primero.ing))} hint={`${reales.length} meses reales`} />
        <StatCard label={`Ingresos ${y0 + ANIOS - 1}`} value={money0(sum(ultimo.ing))} trend={{ value: `${pct(sum(ultimo.ing) - sum(primero.ing), sum(primero.ing)).toFixed(0)}% vs ${y0}`, positive: sum(ultimo.ing) >= sum(primero.ing) }} />
        <StatCard label={`Utilidad ${y0 + ANIOS - 1}`} value={<span className={util(ultimo) < 0 ? 'text-danger-700' : 'text-success-700'}>{util(ultimo) < 0 ? '−' : ''}{money0(Math.abs(util(ultimo)))}</span>}
          hint={`Margen ${pct(util(ultimo), sum(ultimo.ing)).toFixed(1)}%`} />
        <StatCard label={`Utilidad acumulada ${y0}–${y0 + ANIOS - 1}`} value={<span className={acum < 0 ? 'text-danger-700' : ''}>{acum < 0 ? '−' : ''}{money0(Math.abs(acum))}</span>}
          hint={ultimo.alumnos ? `${ultimo.alumnos} alumnos en ${y0 + ANIOS - 1}` : undefined} />
      </div>


      <Card className="mb-4">
        <CardHeader title="¿Alcanza el efectivo?" description="Efectivo en el banco mes a mes: lo que hay hoy, más lo que entra, menos lo que sale, más préstamos y menos sus pagos." />
        {!partida ? (
          <Alert tone="info" title="Falta el efectivo de partida">Cierra un mes en «Libro y cierre de mes» con el saldo del banco, o captúralo abajo en «Efectivo de partida».</Alert>
        ) : (
          <>
            {falta > 0 && primeroBajo ? (
              <Alert tone="danger" title={`No alcanza: en ${mesNombre(primeroBajo.key)} el efectivo baja de tu mínimo`}>
                Lo más bajo será {signo(peor!.v)} en {mesNombre(peor!.key)}. Para no bajar de {money0(minimo)} necesitarías unos <b>{money0(Math.ceil(falta / 1000) * 1000)}</b> de financiamiento
                (o recortar gastos, mover un gasto extraordinario o subir precios). Prueba agregando un préstamo en «Conceptos extraordinarios».
              </Alert>
            ) : peor ? (
              <Alert tone="success" title="El efectivo alcanza">
                Lo más bajo será {signo(peor.v)} en {mesNombre(peor.key)}{minimo ? <>, arriba de tu mínimo de {money0(minimo)}</> : null}. Al cierre de {years[ANIOS - 1]} habría {signo(serie[serie.length - 1]?.v ?? 0)}.
              </Alert>
            ) : null}
            <LineaEfectivo serie={serie} minimo={minimo} />
          </>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold">Efectivo mínimo que quieres tener siempre
            <Input type="number" min={0} step={10000} inputMode="numeric" value={cfg.saldo_minimo ?? ''} placeholder="0"
              onChange={(e) => setCfgX((c) => ({ ...c, saldo_minimo: e.target.value === '' ? undefined : Number(e.target.value) }))} />
            <span className="font-normal text-fg-muted">Un colchón para imprevistos; por ejemplo, un mes de gastos.</span>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Efectivo de partida
            <span className="flex gap-2">
              <Input type="month" aria-label="Mes del saldo" className="w-40" value={partida?.mes ?? ''} max={hoyMes}
                onChange={(e) => setCfgX((c) => ({ ...c, saldo_partida: { mes: e.target.value, monto: partida?.monto ?? 0 } }))} />
              <Input type="number" step={1000} inputMode="numeric" aria-label="Saldo del banco" value={partida?.monto ?? ''}
                onChange={(e) => setCfgX((c) => ({ ...c, saldo_partida: { mes: partida?.mes ?? hoyMes, monto: Number(e.target.value) } }))} />
            </span>
            <span className="font-normal text-fg-muted">
              {cfg.saldo_partida ? <>Capturado a mano. <button type="button" className="font-semibold text-primary underline" onClick={() => setCfgX((c) => ({ ...c, saldo_partida: null }))}>Usar el del último cierre</button></>
                : ultCierre ? <>Saldo del banco al cerrar {mesNombre(ultCierre.month)}. Se actualiza solo con cada cierre.</> : 'Saldo del banco al final de ese mes.'}
            </span>
          </label>
        </div>
      </Card>

      <div className="mb-4 space-y-4">
        <Card>
          <CardHeader title="Ingresos y gastos por año" description={`Lo real más el pronóstico de ${y0} a ${y0 + ANIOS - 1}.`} />
          <GroupedBars height={200} format={k$} series={[{ key: 'i', label: 'Ingresos' }, { key: 'g', label: 'Gastos' }]}
            data={porAnio.map((c) => ({ label: c.key, values: { i: sum(c.ing), g: sum(c.gas) } }))} />
          <ul className="mt-3 grid grid-cols-5 gap-2 text-sm">
            {porAnio.map((c) => <li key={c.key}><p className="text-fg-muted">{c.key}</p><p className={`font-semibold ob-num ${util(c) < 0 ? 'text-danger-700' : 'text-success-700'}`}>{k$(util(c))}</p></li>)}
          </ul>
        </Card>

        <Card padded={false}>
          <div className="p-4 sm:p-5">
            <CardHeader title="Supuestos" description="Porcentaje anual. Cambia un número y el pronóstico se recalcula al instante; guarda para que lo vean todos."
              actions={<div className="flex gap-2">
                {cambios && <Button size="sm" variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={() => { setCfg(guardado); setCambios(false); }}>Deshacer</Button>}
                <Button size="sm" icon={<Save className="h-4 w-4" />} disabled={!cambios} loading={busy} onClick={guardar}>Guardar</Button>
              </div>} />
          </div>
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-max border-collapse text-sm sm:text-base">
              <thead><tr className="bg-surface-sunken text-fg-muted">
                <th className="sticky left-0 z-10 bg-surface-sunken px-3 py-2 text-left font-semibold">Supuesto</th>
                {years.map((y) => <th key={y} className="px-2 py-2 text-right font-semibold">{y}</th>)}
              </tr></thead>
              <tbody>
                {SUPUESTOS.map((s) => (
                  <tr key={s.key} className="border-t border-border">
                    <th scope="row" className="sticky left-0 z-10 max-w-[11rem] bg-surface px-3 py-2 text-left font-normal sm:max-w-[16rem]">
                      <span className="block font-semibold">{s.label}</span><span className="block text-xs text-fg-muted">{s.hint}</span>
                    </th>
                    {years.map((y) => (
                      <td key={y} className="px-2 py-2 text-right">
                        <label className="inline-flex items-center gap-1">
                          <input type="number" step={0.5} inputMode="decimal" aria-label={`${s.label} ${y}`} value={supuestosAnio(cfg, y)[s.key]}
                            onChange={(e) => setSup(y, s.key, e.target.value)}
                            className="w-16 rounded-md border border-border-strong bg-surface px-2 py-1.5 text-right ob-num text-fg focus:outline-none focus:ring-2 focus:ring-primary" />
                          <span className="text-fg-muted">%</span>
                        </label>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2 sm:p-5">
            <label className="grid gap-1 text-sm font-semibold">Mes en que se aplican los aumentos
              <Select value={cfg.mes_aumento} onChange={(e) => setCampo('mes_aumento', Number(e.target.value))}>
                {MESES_LARGO.map((m, i) => <option key={m} value={i + 1}>{m[0].toUpperCase() + m.slice(1)}</option>)}
              </Select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Punto de partida
              <Select value={cfg.base_meses} onChange={(e) => setCampo('base_meses', Number(e.target.value))}>
                <option value={3}>Promedio de los últimos 3 meses</option>
                <option value={6}>Promedio de los últimos 6 meses</option>
                <option value={12}>Promedio de los últimos 12 meses</option>
              </Select>
            </label>
          </div>
        </Card>

        <Card padded={false}>
          <div className="p-4 sm:p-5">
            <CardHeader title="Conceptos y montos" description="Cambia el monto al mes con el que parte cada concepto (luego crece con los supuestos) y agrega gastos o ingresos extraordinarios y préstamos. Toca «Guardar» arriba en Supuestos."
              actions={<Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setEditConcepto({ id: '', nombre: '', tipo: 'gasto', monto: 0, desde: hoyMes, repetir: 'una' })}>Agregar concepto</Button>} />
          </div>
          <div className="border-t border-border p-4 sm:p-5">
            <h3 className="mb-2 text-base font-semibold">Conceptos extraordinarios</h3>
            {conceptos.length === 0 ? <p className="text-base text-fg-muted">Ninguno. Agrega, por ejemplo, una remodelación, la compra de un equipo, un torneo o un crédito.</p> : (
              <ul className="divide-y divide-border">
                {conceptos.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{c.nombre}</p>
                      <p className="text-sm text-fg-muted">{TIPO_CONCEPTO[c.tipo]} · {c.tipo === 'prestamo'
                        ? `${money0(c.monto)} en ${mesNombre(c.desde)} · ${c.plazo || 12} pagos de ${money0(cuotaPrestamo(c.monto, c.tasa, c.plazo || 12))}${c.tasa ? ` (${c.tasa}% anual)` : ''}`
                        : `${money0(c.monto)} · ${REPETIR[c.repetir].toLowerCase()} ${c.repetir === 'una' ? 'en' : 'desde'} ${mesNombre(c.desde)}${c.hasta && c.repetir !== 'una' ? ` hasta ${mesNombre(c.hasta)}` : ''}`}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditConcepto(c)}>Editar</Button>
                      <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} aria-label={`Quitar ${c.nombre}`} onClick={() => setCfgX((x) => ({ ...x, conceptos: (x.conceptos ?? []).filter((y) => y.id !== c.id) }))} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-max border-collapse text-sm sm:text-base">
              <thead><tr className="bg-surface-sunken text-fg-muted">
                <th className="sticky left-0 z-10 bg-surface-sunken px-3 py-2 text-left font-semibold">Concepto</th>
                <th className="px-3 py-2 text-right font-semibold">Promedio real al mes</th>
                <th className="px-3 py-2 text-right font-semibold">Monto al mes para pronosticar</th>
              </tr></thead>
              <tbody>
                {([['ingreso', INGRESOS], ['gasto', GASTOS]] as const).map(([tipo, cat]) => (
                  <Fragment key={tipo}>
                    <tr><th colSpan={3} className="bg-surface px-3 pt-3 text-left text-xs font-bold uppercase tracking-wide text-fg-muted">{tipo === 'ingreso' ? 'Ingresos' : 'Gastos'}</th></tr>
                    {Object.entries(cat).map(([r, label]) => {
                      const key = `${tipo}:${r}`, promedio = (tipo === 'ingreso' ? res.promedio.ing : res.promedio.gas)[r] ?? 0, val = cfg.montos?.[key];
                      if (!promedio && val === undefined && r !== 'otros') return null;
                      return (
                        <tr key={key} className="border-t border-border">
                          <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2 text-left font-normal">{label}</th>
                          <td className="px-3 py-2 text-right ob-num text-fg-muted">{money0(promedio)}</td>
                          <td className="px-3 py-2 text-right">
                            <span className="inline-flex items-center gap-1">
                              <input type="number" step={500} inputMode="numeric" aria-label={`Monto al mes de ${label}`} value={val ?? ''} placeholder={String(Math.round(promedio))}
                                onChange={(e) => setCfgX((c) => { const m = { ...(c.montos ?? {}) }; if (e.target.value === '') delete m[key]; else m[key] = Number(e.target.value); return { ...c, montos: m }; })}
                                className={`w-32 rounded-md border bg-surface px-2 py-1.5 text-right ob-num text-fg focus:outline-none focus:ring-2 focus:ring-primary ${val !== undefined ? 'border-primary font-semibold' : 'border-border-strong'}`} />
                              {val !== undefined && <button type="button" className="text-sm font-semibold text-primary" onClick={() => setCfgX((c) => { const m = { ...(c.montos ?? {}) }; delete m[key]; return { ...c, montos: m }; })}>Quitar</button>}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented value={vista} onChange={setVista} options={[{ id: 'anual', label: 'Por año' }, { id: 'mensual', label: 'Mes por mes' }]} />
            {vista === 'mensual' && <Select aria-label="Año" value={anioMes} onChange={(e) => setAnioMes(Number(e.target.value))} className="w-auto">{years.map((y) => <option key={y} value={y}>{y}</option>)}</Select>}
          </div>
          <Button variant="secondary" icon={<Download className="h-5 w-5" />} onClick={() => downloadCsv(`pronostico-${y0}-${y0 + ANIOS - 1}${vista === 'mensual' ? `-${anioMes}` : ''}`, lineas.map((l) => ({
            Concepto: l.label, ...Object.fromEntries(cols.map((c, i) => { const v = l.val(c, i); return [c.csv, v === null ? '' : Math.round(v * 100) / 100]; })),
          })))}>Descargar</Button>
        </div>
        <p className="px-4 pb-3 text-sm text-fg-muted sm:px-5">Las columnas sombreadas con * son <b>pronóstico</b>.</p>
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full min-w-max border-collapse text-sm sm:text-base">
            <thead>
              <tr className="bg-surface-sunken text-fg-muted">
                <th className="sticky left-0 z-10 bg-surface-sunken px-3 py-2 text-left font-semibold sm:px-4">Concepto</th>
                {cols.map((c) => (
                  <th key={c.key} className={`px-3 py-2 text-right font-semibold ${c.est ? 'italic' : ''}`}>
                    {c.label}{c.est ? '*' : ''}{c.sub && <span className="block text-xs font-normal not-italic">{c.sub}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lineas.map((l) => (
                <tr key={l.id} className={l.kind === 'head' ? 'bg-surface' : l.kind === 'result' ? 'border-t-2 border-border-strong bg-primary-soft' : 'border-t border-border'}>
                  <th scope="row" className={`sticky left-0 z-10 max-w-[13rem] px-3 py-2 text-left sm:max-w-none sm:px-4 ${l.kind === 'result' ? 'bg-primary-soft' : 'bg-surface'}
                    ${l.kind === 'head' ? 'pt-4 text-xs font-bold uppercase tracking-wide text-fg-muted' : l.kind === 'row' ? 'pl-6 font-normal sm:pl-8' : 'font-semibold'}`}>{l.label}</th>
                  {cols.map((c, i) => {
                    const v = l.val(c, i);
                    const neg = v !== null && ((v < 0 && (l.kind === 'result' || l.kind === 'pct' || l.kind === 'cash')) || (l.kind === 'cash' && v < minimo));
                    return (
                      <td key={c.key} className={`whitespace-nowrap px-3 py-2 text-right ob-num ${c.est && vista === 'mensual' ? 'bg-surface-sunken italic text-fg-muted' : ''}
                        ${l.kind === 'row' ? '' : 'font-semibold'} ${l.kind === 'result' ? 'font-bold' : ''} ${neg ? 'text-danger-700' : l.kind === 'result' && v !== null && v > 0 ? 'text-success-700' : ''}`}>
                        {fmt(l, v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {editConcepto && <ConceptoModal c={editConcepto} hoyMes={hoyMes} onClose={() => setEditConcepto(null)}
        onSave={(c) => { setCfgX((x) => ({ ...x, conceptos: c.id && (x.conceptos ?? []).some((y) => y.id === c.id) ? (x.conceptos ?? []).map((y) => (y.id === c.id ? c : y)) : [...(x.conceptos ?? []), { ...c, id: c.id || crypto.randomUUID().slice(0, 8) }] })); setEditConcepto(null); }} />}
    </>
  );
}

/** Línea del efectivo mes a mes, con el mínimo deseado y el cero. */
function LineaEfectivo({ serie, minimo }: { serie: { key: string; v: number }[]; minimo: number }) {
  if (serie.length < 2) return null;
  const W = 640, H = 170, L = 52, R = 8, T = 10, B = 24;
  const vals = serie.map((x) => x.v);
  const lo = Math.min(0, minimo, ...vals), hi = Math.max(minimo, ...vals, 1);
  const y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
  const x = (i: number) => L + ((W - L - R) * i) / (serie.length - 1);
  const pts = serie.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label="Efectivo al final de cada mes">
      {ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--border)" /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--fg-muted)">{k$(t)}</text></g>)}
      {lo < 0 && <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--fg-muted)" />}
      {minimo > 0 && <g><line x1={L} x2={W - R} y1={y(minimo)} y2={y(minimo)} stroke="var(--danger-600, #dc2626)" strokeDasharray="5 4" /><text x={W - R} y={y(minimo) - 4} textAnchor="end" fontSize="11" fill="var(--danger-600, #dc2626)">mínimo {k$(minimo)}</text></g>}
      <polyline points={pts} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round" />
      {serie.map((p, i) => p.v < minimo && <circle key={p.key} cx={x(i)} cy={y(p.v)} r="3" fill="var(--danger-600, #dc2626)" />)}
      {serie.map((p, i) => p.key.endsWith('-01') && <text key={'t' + p.key} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--fg-muted)">{p.key.slice(0, 4)}</text>)}
    </svg>
  );
}

/** Alta o edición de un concepto extraordinario. */
function ConceptoModal({ c, hoyMes, onClose, onSave }: { c: Concepto; hoyMes: string; onClose: () => void; onSave: (c: Concepto) => void }) {
  const [f, setF] = useState<Concepto>(c);
  const set = <K extends keyof Concepto>(k: K, v: Concepto[K]) => setF((x) => ({ ...x, [k]: v }));
  const ok = f.nombre.trim() && Number(f.monto) > 0 && f.desde;
  return (
    <Modal open onClose={onClose} title={c.id ? 'Editar concepto' : 'Agregar concepto'}
      footer={<ConfirmFooter onCancel={onClose} confirmLabel="Listo" onConfirm={() => ok && onSave({ ...f, nombre: f.nombre.trim(), monto: Number(f.monto) })} />}>
      <div className="grid gap-4">
        <div>
          <p className="mb-2 text-base font-semibold">Tipo</p>
          <Segmented value={f.tipo} onChange={(v) => set('tipo', v as Concepto['tipo'])} options={[{ id: 'gasto', label: 'Gasto' }, { id: 'ingreso', label: 'Ingreso' }, { id: 'prestamo', label: 'Préstamo' }]} />
        </div>
        <Field required label="Nombre" hint={f.tipo === 'prestamo' ? 'Por ejemplo: Crédito bancario para remodelación' : 'Por ejemplo: Remodelación de vestidores, Torneo regional'}>
          {(p) => <Input {...p} value={f.nombre} onChange={(e) => set('nombre', e.target.value)} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field required label={f.tipo === 'prestamo' ? 'Monto del préstamo' : 'Monto'}>
            {(p) => <Input {...p} type="number" min={0} step={1000} inputMode="numeric" value={f.monto || ''} onChange={(e) => set('monto', Number(e.target.value))} />}
          </Field>
          <Field required label={f.tipo === 'prestamo' ? 'Mes en que se recibe' : f.repetir === 'una' ? 'Mes' : 'Desde'}>
            {(p) => <Input {...p} type="month" min={hoyMes} value={f.desde} onChange={(e) => set('desde', e.target.value)} />}
          </Field>
        </div>
        {f.tipo === 'prestamo' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tasa de interés anual (%)">{(p) => <Input {...p} type="number" min={0} step={0.5} value={f.tasa ?? ''} onChange={(e) => set('tasa', Number(e.target.value))} />}</Field>
            <Field required label="Plazo (meses)" hint={Number(f.monto) > 0 ? `Pago mensual: ${money0(cuotaPrestamo(Number(f.monto), f.tasa, f.plazo || 12))}` : undefined}>
              {(p) => <Input {...p} type="number" min={1} step={1} value={f.plazo ?? 12} onChange={(e) => set('plazo', Number(e.target.value))} />}
            </Field>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field required label="Se repite">{(p) => <Select {...p} value={f.repetir} onChange={(e) => set('repetir', e.target.value as Concepto['repetir'])}>
              {Object.entries(REPETIR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
            {f.repetir !== 'una' && <Field label="Hasta">{(p) => <Input {...p} type="month" min={f.desde} value={f.hasta ?? ''} onChange={(e) => set('hasta', e.target.value || null)} />}</Field>}
          </div>
        )}
        <p className="text-sm text-fg-muted">Los montos extraordinarios son fijos: no crecen con la inflación. Solo cuentan en los meses de pronóstico.</p>
      </div>
    </Modal>
  );
}
