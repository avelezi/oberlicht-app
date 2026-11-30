import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Save, Wand2 } from 'lucide-react';
import { Alert, Button, Card, CardHeader, StatCard } from '@/design-system';
import { useAction } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { money0, todayMx } from '@/lib/format';
import { GASTOS, INGRESOS, MESES, mesKey, totalesMes } from '@/lib/finanzas';
import type { FinData } from '../Finanzas';

type Kind = 'ingreso' | 'gasto';
type Grid = Record<string, number[]>; // `${kind}:${categoria}` → 12 meses
const RUBROS: { kind: Kind; cats: Record<string, string> }[] = [
  { kind: 'ingreso', cats: Object.fromEntries(Object.entries(INGRESOS).filter(([k]) => k !== 'descuentos')) },
  { kind: 'gasto', cats: GASTOS },
];

/** Presupuesto anual: un monto por mes para cada rubro, con ayudas para llenarlo. */
export function Presupuesto({ d, year, onSaved }: { d: FinData; year: number; onSaved: () => void }) {
  const desdeBase = (y: number): Grid => {
    const g: Grid = {};
    for (const b of d.budget) if (b.year === y) (g[`${b.kind}:${b.category}`] ??= Array(12).fill(0))[b.month - 1] = Number(b.amount);
    return g;
  };
  const inicial = useMemo(() => desdeBase(year), [d.budget, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const [grid, setGrid] = useState<Grid>(inicial);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [cambios, setCambios] = useState(false);
  const { busy, run } = useAction();

  const hoy = todayMx();
  const completos = Array.from({ length: 24 }, (_, i) => mesKey(year - 1 + Math.floor(i / 12), (i % 12) + 1)).filter((m) => m < hoy.slice(0, 7)).slice(-3);
  const prom = totalesMes(d.rows, completos);
  const promedio = (kind: Kind, cat: string) => ((kind === 'ingreso' ? prom.ing[cat] : prom.gas[cat]) ?? 0) / Math.max(1, completos.length);
  const hayAnterior = d.budget.some((b) => b.year === year - 1);

  const set = (key: string, i: number | 'all', v: number) => {
    setCambios(true);
    setGrid((g) => { const row = [...(g[key] ?? Array(12).fill(0))]; if (i === 'all') row.fill(v); else row[i] = v; return { ...g, [key]: row }; });
  };
  const total = (kind: Kind) => Object.entries(grid).filter(([k]) => k.startsWith(kind + ':')).reduce((s, [, r]) => s + r.reduce((a, b) => a + b, 0), 0);
  const ti = total('ingreso'), tg = total('gasto');

  async function guardar() {
    const rows = Object.entries(grid).flatMap(([key, vals]) => {
      const [kind, category] = key.split(':');
      return vals.map((amount, i) => ({ year, kind, category, month: i + 1, amount: Math.max(0, Math.round(amount * 100) / 100), updated_at: new Date().toISOString() }));
    });
    if (!rows.length) throw new Error('No hay montos que guardar.');
    await must(supabase.from('budget_lines').upsert(rows, { onConflict: 'year,kind,category,month' }).select('year'));
    return true;
  }

  return (
    <>
      <div className="ob-stats mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`Ingresos ${year}`} value={money0(ti)} hint={`${money0(ti / 12)} al mes`} />
        <StatCard label={`Gastos ${year}`} value={money0(tg)} hint={`${money0(tg / 12)} al mes`} />
        <StatCard label="Utilidad presupuestada" value={<span className={ti - tg < 0 ? 'text-danger-700' : 'text-success-700'}>{money0(ti - tg)}</span>} />
        <StatCard label="Margen presupuestado" value={ti ? `${(((ti - tg) / ti) * 100).toFixed(0)}%` : '—'} hint={`Meta ${d.cfg.meta_margen_pct}%`} />
      </div>

      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-base text-fg-muted">Escribe cuánto esperas cobrar y gastar al mes en cada rubro. Si un mes es distinto (aguinaldos, vacaciones, festival), ábrelo con «Por mes».</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Wand2 className="h-5 w-5" />} disabled={!completos.length} onClick={() => {
              setCambios(true);
              setGrid((g) => {
                const n = { ...g };
                for (const { kind, cats } of RUBROS) for (const c of Object.keys(cats)) { const p = Math.round(promedio(kind, c) / 100) * 100; if (p > 0) n[`${kind}:${c}`] = Array(12).fill(p); }
                return n;
              });
            }}>Sugerir con lo real</Button>
            {hayAnterior && <Button variant="secondary" icon={<Copy className="h-5 w-5" />} onClick={() => { setCambios(true); setGrid(desdeBase(year - 1)); }}>Copiar {year - 1}</Button>}
            <Button icon={<Save className="h-5 w-5" />} loading={busy} disabled={!cambios} onClick={async () => { if (await run(guardar, 'Presupuesto guardado')) { setCambios(false); onSaved(); } }}>Guardar</Button>
          </div>
        </div>
        {cambios && <div className="mt-3"><Alert tone="warning" title="Hay cambios sin guardar" /></div>}
      </Card>

      {RUBROS.map(({ kind, cats }) => (
        <Card key={kind} className="mb-4">
          <CardHeader title={kind === 'ingreso' ? 'Ingresos' : 'Gastos'} description={`Total del año: ${money0(total(kind))}`} />
          <ul className="divide-y divide-border">
            {Object.entries(cats).map(([c, label]) => {
              const key = `${kind}:${c}`, row = grid[key] ?? Array(12).fill(0);
              const iguales = row.every((v) => v === row[0]);
              const p = promedio(kind, c);
              return (
                <li key={key} className="py-3">
                  <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[1fr_10rem_8rem_auto]">
                    <div className="min-w-0"><p className="font-semibold">{label}</p>{p > 0 && <p className="text-sm text-fg-muted">Real reciente: {money0(p)} al mes</p>}</div>
                    <label className="col-start-1 row-start-2 sm:col-start-auto sm:row-start-auto">
                      <span className="sr-only">{label}: monto al mes</span>
                      <input type="number" min={0} step={100} inputMode="numeric" placeholder={iguales ? '0' : 'Varía por mes'}
                        className="h-11 w-full rounded-md border border-border-strong bg-surface px-3 text-right text-base ob-num focus:outline-none focus:ring-2 focus:ring-primary"
                        value={iguales ? (row[0] || '') : ''} onChange={(e) => set(key, 'all', Number(e.target.value) || 0)} />
                    </label>
                    <p className="text-right text-sm text-fg-muted ob-num sm:text-base">{money0(row.reduce((a, b) => a + b, 0))}<span className="block text-xs">al año</span></p>
                    <Button size="sm" variant="ghost" className="col-start-2 row-start-2 sm:col-start-auto sm:row-start-auto" onClick={() => setAbierto(abierto === key ? null : key)}
                      icon={abierto === key ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}>Por mes</Button>
                  </div>
                  {abierto === key && (
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
                      {MESES.map((m, i) => (
                        <label key={m} className="text-sm">
                          <span className="text-fg-muted">{m}</span>
                          <input type="number" min={0} step={100} inputMode="numeric" value={row[i] || ''} onChange={(e) => set(key, i, Number(e.target.value) || 0)}
                            className="mt-0.5 h-10 w-full rounded-md border border-border-strong bg-surface px-2 text-right ob-num focus:outline-none focus:ring-2 focus:ring-primary" />
                        </label>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}
