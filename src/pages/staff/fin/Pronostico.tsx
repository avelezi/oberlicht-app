import { useMemo, useState, type ReactNode } from 'react';
import { Download, RotateCcw, Save } from 'lucide-react';
import { Alert, Button, Card, CardHeader, Segmented, Select, StatCard } from '@/design-system';
import { useAction, useAsync } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { downloadCsv, money0, todayMx } from '@/lib/format';
import { ErrorBox, Loading } from '@/components/common';
import { GroupedBars } from '@/components/charts';
import {
  GRUPOS_GASTO, INGRESOS, MESES, MESES_LARGO, PRONOSTICO_DEF, SUPUESTOS, k$, mesNombre, pct, pronostico, supuestosAnio,
  type AlumnosRow, type FinRow, type MesPron, type PronosticoCfg, type SupuestosAnio,
} from '@/lib/finanzas';
import type { FinCfg, FinData } from '../Finanzas';

const ANIOS = 5;
interface Col { key: string; label: ReactNode; csv: string; ing: Record<string, number>; gas: Record<string, number>; alumnos: number | null; est: boolean; sub?: string }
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
    return { key: String(y), label: String(y), csv: `${y} (${sub})`, ing, gas, alumnos: al, est: nReal < 12, sub };
  });
  const porMes: Col[] = res.meses.filter((m) => m.key.startsWith(`${anioMes}-`)).map((m) => {
    const mm = MESES[Number(m.key.slice(5, 7)) - 1];
    const sub = m.real ? (cerrados.has(m.key) ? 'cerrado' : 'sin cerrar') : m.key === hoyMes ? 'en curso' : '';
    return { key: m.key, label: mm, csv: `${mm} ${anioMes}${m.real ? '' : ' (pronóstico)'}`, ing: m.ing, gas: m.gas, alumnos: m.alumnos || null, est: !m.real, sub };
  });
  const cols = vista === 'anual' ? porAnio : porMes;

  const rubrosIng = Object.keys(INGRESOS).filter((r) => cols.some((c) => Math.abs(c.ing[r] ?? 0) >= 1));
  type Linea = { id: string; label: string; val: (c: Col, i: number) => number | null; kind: 'head' | 'row' | 'total' | 'result' | 'pct' | 'info' };
  const util = (c: Col) => sum(c.ing) - sum(c.gas);
  const lineas: Linea[] = [
    { id: 'hi', label: 'Ingresos', val: () => null, kind: 'head' },
    ...rubrosIng.map((r): Linea => ({ id: 'i' + r, label: INGRESOS[r], val: (c) => c.ing[r] ?? 0, kind: 'row' })),
    { id: 'ti', label: 'Total de ingresos', val: (c) => sum(c.ing), kind: 'total' },
    { id: 'hg', label: 'Gastos', val: () => null, kind: 'head' },
    ...GRUPOS_GASTO.filter((g) => cols.some((c) => sum(c.gas, g.rubros) >= 1)).map((g): Linea => ({ id: 'g' + g.id, label: g.label, val: (c) => sum(c.gas, g.rubros), kind: 'row' })),
    { id: 'tg', label: 'Total de gastos', val: (c) => sum(c.gas), kind: 'total' },
    { id: 'u', label: 'Utilidad (lo que le queda al club)', val: util, kind: 'result' },
    { id: 'm', label: 'Margen', val: (c) => pct(util(c), sum(c.ing)), kind: 'pct' },
    ...(vista === 'anual' ? [{ id: 'c', label: 'Crecimiento de ingresos', val: (c: Col, i: number) => (i ? pct(sum(c.ing) - sum(cols[i - 1].ing), sum(cols[i - 1].ing)) : null), kind: 'pct' as const }] : []),
    { id: 'a', label: vista === 'anual' ? 'Alumnos promedio' : 'Alumnos con mensualidad', val: (c) => c.alumnos, kind: 'info' },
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
                    const neg = v !== null && v < 0 && (l.kind === 'result' || l.kind === 'pct');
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
    </>
  );
}
