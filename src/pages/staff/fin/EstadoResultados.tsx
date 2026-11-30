import { useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Button, Card, Segmented, Select, Switch } from '@/design-system';
import { downloadCsv, money0, todayMx } from '@/lib/format';
import {
  GASTOS, GRUPOS_GASTO, INGRESOS, MESES, alumnosMes, estimadoMes, mesKey, mesNombre, pct, presupuestoMes, totalesMes,
} from '@/lib/finanzas';
import type { FinData } from '../Finanzas';

interface Col { key: string; label: string; ing: Record<string, number>; gas: Record<string, number>; alumnos: number | null; est?: boolean; strong?: boolean }
interface Linea { id: string; label: ReactNode; csv: string; val: (c: Col) => number | null; kind: 'head' | 'row' | 'sub' | 'total' | 'result' | 'pct' | 'info'; indent?: boolean }

const sum = (o: Record<string, number>, keys?: string[]) => (keys ?? Object.keys(o)).reduce((s, k) => s + (o[k] ?? 0), 0);

/** Estado de resultados del año: mes por mes (con estimado de lo que falta) o real contra presupuesto. */
export function EstadoResultados({ d, year }: { d: FinData; year: number }) {
  const hoy = todayMx();
  const actual = hoy.slice(0, 7);
  const [vista, setVista] = useState('mensual');
  const [estimar, setEstimar] = useState(true);
  const mesesReales = Array.from({ length: 12 }, (_, i) => mesKey(year, i + 1)).filter((m) => m <= actual);
  const [mesP, setMesP] = useState(mesesReales[mesesReales.length - 1] ?? mesKey(year, 1));

  // Últimos 3 meses completos para estimar lo que falta (si no hay presupuesto)
  const completos = mesesReales.filter((m) => m < actual).slice(-3);
  const reales = Array.from({ length: 12 }, (_, i) => {
    const key = mesKey(year, i + 1);
    if (key <= actual) { const t = totalesMes(d.rows, key); return { key, label: MESES[i], ing: t.ing, gas: t.gas, alumnos: alumnosMes(d.alumnos, key) } as Col; }
    if (!estimar) return null;
    const e = estimadoMes(d.rows, d.budget, year, i + 1, completos);
    return { key, label: MESES[i], ing: e.ing, gas: e.gas, alumnos: null, est: true } as Col;
  }).filter((c): c is Col => !!c);
  const totalCol = (cols: Col[], label: string): Col => {
    const ing: Record<string, number> = {}, gas: Record<string, number> = {};
    for (const c of cols) { for (const [k, v] of Object.entries(c.ing)) ing[k] = (ing[k] ?? 0) + v; for (const [k, v] of Object.entries(c.gas)) gas[k] = (gas[k] ?? 0) + v; }
    return { key: label, label, ing, gas, alumnos: null, strong: true };
  };

  let cols: Col[];
  let nota: ReactNode;
  if (vista === 'mensual') {
    cols = [...reales, totalCol(reales, estimar && reales.some((c) => c.est) ? 'Cierre estimado' : `Total ${year}`)];
    const fuente = d.budget.some((b) => b.year === year && Number(b.amount) > 0) ? 'el presupuesto' : 'el promedio de los últimos 3 meses';
    nota = estimar && reales.some((c) => c.est) ? <>Los meses sombreados con * son <b>estimados</b> con {fuente}. «Cierre estimado» suma lo real y lo estimado.</> : null;
  } else {
    const m = Number(mesP.slice(5, 7));
    const p = presupuestoMes(d.budget, year, m);
    const acumMeses = mesesReales.filter((x) => x <= mesP);
    const realMes = reales.find((c) => c.key === mesP)!;
    const realAcum = totalCol(reales.filter((c) => acumMeses.includes(c.key)), 'Real acumulado');
    const presAcum = totalCol(acumMeses.map((x) => { const pp = presupuestoMes(d.budget, year, Number(x.slice(5, 7))); return { key: x, label: x, ing: pp.ing, gas: pp.gas, alumnos: null }; }), 'Presupuesto acumulado');
    const dif = (a: Col, b: Col, label: string): Col => {
      const keys = (o1: Record<string, number>, o2: Record<string, number>) => [...new Set([...Object.keys(o1), ...Object.keys(o2)])];
      return { key: label, label, ing: Object.fromEntries(keys(a.ing, b.ing).map((k) => [k, (a.ing[k] ?? 0) - (b.ing[k] ?? 0)])),
        gas: Object.fromEntries(keys(a.gas, b.gas).map((k) => [k, (a.gas[k] ?? 0) - (b.gas[k] ?? 0)])), alumnos: null, est: true };
    };
    const presMes: Col = { key: 'p', label: 'Presupuesto', ing: p.ing, gas: p.gas, alumnos: null };
    const realM = { ...realMes, label: `Real ${MESES[m - 1]}` };
    cols = [realM, presMes, dif(realM, presMes, 'Diferencia'), realAcum, presAcum, dif(realAcum, presAcum, 'Diferencia acumulada')];
    nota = !p.hay ? <>No hay presupuesto capturado para {mesNombre(mesP)}. Captúralo en la pestaña «Presupuesto».</> : <>En ingresos, una diferencia positiva es buena; en gastos, una diferencia positiva significa que se gastó de más.</>;
  }

  const rubrosIng = Object.keys(INGRESOS).filter((r) => cols.some((c) => (c.ing[r] ?? 0) !== 0));
  const lineas: Linea[] = [
    { id: 'hi', label: 'Ingresos', csv: 'INGRESOS', val: () => null, kind: 'head' },
    ...rubrosIng.map((r): Linea => ({ id: 'i' + r, label: INGRESOS[r], csv: INGRESOS[r], val: (c) => c.ing[r] ?? 0, kind: 'row', indent: true })),
    { id: 'ti', label: 'Total de ingresos', csv: 'Total de ingresos', val: (c) => sum(c.ing), kind: 'total' },
    { id: 'hg', label: 'Gastos', csv: 'GASTOS', val: () => null, kind: 'head' },
    ...GRUPOS_GASTO.flatMap((g): Linea[] => {
      const rs = g.rubros.filter((r) => cols.some((c) => (c.gas[r] ?? 0) !== 0));
      if (!rs.length) return [];
      return [
        { id: 'g' + g.id, label: g.label, csv: g.label, val: (c) => sum(c.gas, g.rubros), kind: 'sub' },
        ...rs.map((r): Linea => ({ id: 'r' + r, label: GASTOS[r], csv: '  ' + GASTOS[r], val: (c) => c.gas[r] ?? 0, kind: 'row', indent: true })),
      ];
    }),
    { id: 'tg', label: 'Total de gastos', csv: 'Total de gastos', val: (c) => sum(c.gas), kind: 'total' },
    { id: 'u', label: 'Utilidad (lo que le queda al club)', csv: 'Utilidad', val: (c) => sum(c.ing) - sum(c.gas), kind: 'result' },
    ...(vista === 'mensual' ? [
      { id: 'm', label: 'Margen', csv: 'Margen %', val: (c: Col) => pct(sum(c.ing) - sum(c.gas), sum(c.ing)), kind: 'pct' as const },
      { id: 'a', label: 'Alumnos con mensualidad', csv: 'Alumnos', val: (c: Col) => c.alumnos, kind: 'info' as const },
      { id: 'pa', label: 'Ingreso por alumno', csv: 'Ingreso por alumno', val: (c: Col) => (c.alumnos ? sum(c.ing) / c.alumnos : null), kind: 'info' as const },
    ] : []),
  ];

  const fmt = (l: Linea, v: number | null) => {
    if (v === null) return '';
    if (l.kind === 'pct') return `${v.toFixed(0)}%`;
    if (l.id === 'a') return String(v);
    return `${v < 0 ? '−' : ''}${money0(Math.abs(v))}`;
  };

  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented value={vista} onChange={setVista} options={[{ id: 'mensual', label: 'Mes por mes' }, { id: 'presupuesto', label: 'Real contra presupuesto' }]} />
          {vista === 'mensual'
            ? <Switch checked={estimar} onChange={setEstimar} label="Estimar los meses que faltan" />
            : <Select aria-label="Mes" value={mesP} onChange={(e) => setMesP(e.target.value)} className="w-auto">{mesesReales.slice().reverse().map((m) => <option key={m} value={m}>{mesNombre(m)}</option>)}</Select>}
        </div>
        <Button variant="secondary" icon={<Download className="h-5 w-5" />} onClick={() => downloadCsv(`estado-de-resultados-${year}`, lineas.map((l) => ({
          Concepto: l.csv, ...Object.fromEntries(cols.map((c) => [c.label + (c.est && vista === 'mensual' ? ' (estimado)' : ''), l.val(c) === null ? '' : Math.round(Number(l.val(c)) * 100) / 100])),
        })))}>Descargar</Button>
      </div>
      {nota && <p className="px-4 pb-3 text-sm text-fg-muted sm:px-5">{nota}</p>}
      <div className="overflow-x-auto border-t border-border">
        <table className="w-full min-w-max border-collapse text-sm sm:text-base">
          <thead>
            <tr className="bg-surface-sunken text-fg-muted">
              <th className="sticky left-0 z-10 bg-surface-sunken px-3 py-2 text-left font-semibold sm:px-4">Concepto</th>
              {cols.map((c) => <th key={c.key} className={`px-3 py-2 text-right font-semibold ${c.strong ? 'text-fg' : ''} ${c.est && vista === 'mensual' ? 'italic' : ''}`}>{c.label}{c.est && vista === 'mensual' ? '*' : ''}</th>)}
            </tr>
          </thead>
          <tbody>
            {lineas.map((l) => (
              <tr key={l.id} className={l.kind === 'head' ? 'bg-surface' : l.kind === 'result' ? 'border-t-2 border-border-strong bg-primary-soft' : 'border-t border-border'}>
                <th scope="row" className={`sticky left-0 z-10 max-w-[13rem] px-3 py-2 text-left sm:max-w-none sm:px-4 ${l.kind === 'result' ? 'bg-primary-soft' : 'bg-surface'}
                  ${l.kind === 'head' ? 'pt-4 text-xs font-bold uppercase tracking-wide text-fg-muted' : l.kind === 'row' ? 'font-normal' : 'font-semibold'} ${l.indent ? 'pl-6 sm:pl-8' : ''}`}>{l.label}</th>
                {cols.map((c) => {
                  const v = l.val(c);
                  const neg = v !== null && v < 0 && (l.kind === 'result' || l.kind === 'pct' || (vista !== 'mensual' && c.est));
                  return (
                    <td key={c.key} className={`whitespace-nowrap px-3 py-2 text-right ob-num ${c.est && vista === 'mensual' ? 'bg-surface-sunken italic text-fg-muted' : ''}
                      ${l.kind === 'row' ? '' : 'font-semibold'} ${l.kind === 'result' ? 'font-bold' : ''} ${neg ? 'text-danger-700' : l.kind === 'result' && v !== null && v > 0 ? 'text-success-700' : ''} ${c.strong ? 'font-semibold' : ''}`}>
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
  );
}
