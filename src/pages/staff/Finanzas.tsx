import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings2 } from 'lucide-react';
import { Alert, Button, Card, CardHeader, ConfirmFooter, Field, Input, Modal, PageHeader, Select, Segmented, StatCard, Tabs } from '@/design-system';
import { useAuth } from '@/lib/auth';
import { useAction, useAsync } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { money0, todayMx } from '@/lib/format';
import { ErrorBox, Loading } from '@/components/common';
import { GroupedBars, HBars } from '@/components/charts';
import {
  GASTOS, GRUPOS_GASTO, INGRESOS, MESES, alumnosMes, k$, mesAnterior, mesKey, mesNombre, pct, presupuestoMes, totalesMes, utilidadPorArea,
  type AlumnosRow, type BudgetRow, type Closing, type FinRow, type PronosticoCfg,
} from '@/lib/finanzas';
import { EstadoResultados } from './fin/EstadoResultados';
import { PorArea } from './fin/PorArea';
import { Presupuesto } from './fin/Presupuesto';
import { OtrosIngresos } from './fin/OtrosIngresos';
import { LibroCierre } from './fin/LibroCierre';
import { Pronostico } from './fin/Pronostico';

export interface FinCfg { reparto: 'ingresos' | 'alumnos'; meta_margen_pct: number; pronostico?: PronosticoCfg }
export interface FinData { rows: FinRow[]; alumnos: AlumnosRow[]; budget: BudgetRow[]; closings: Closing[]; cfg: FinCfg }

/** Finanzas y contabilidad del club (Dirección y Administración). */
export default function Finanzas() {
  const hoy = todayMx();
  const [year, setYear] = useState(Number(hoy.slice(0, 4)));
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [tab, setTab] = useState('resumen');
  const [ajustes, setAjustes] = useState(false);
  const { allDepartments } = useAuth();

  const { data, error, reload } = useAsync(async () => {
    const desde = `${year - 1}-10-01`, hasta = `${year}-12-31`;
    const [rows, alumnos, budget, closings, cfg] = await Promise.all([
      must(supabase.rpc('fin_resumen', { p_desde: desde, p_hasta: hasta })),
      must(supabase.rpc('fin_alumnos', { p_desde: desde, p_hasta: hasta })),
      must(supabase.from('budget_lines').select('year, kind, category, month, amount').in('year', [year, year - 1])),
      must(supabase.from('month_closings').select('*').order('month', { ascending: false })),
      must(supabase.from('settings').select('value').eq('key', 'finanzas').maybeSingle()),
    ]);
    return {
      rows: (rows as FinRow[]).map((r) => ({ ...r, monto: Number(r.monto) })),
      alumnos: alumnos as AlumnosRow[], budget: budget as BudgetRow[], closings: closings as Closing[],
      cfg: { reparto: 'ingresos', meta_margen_pct: 15, ...((cfg as { value: Partial<FinCfg> } | null)?.value ?? {}) } as FinCfg,
    } satisfies FinData;
  }, [year]);

  const areas = useMemo(() => allDepartments.filter((d) => d.is_area || d.code === 'cafeteria' || d.code === 'tienda').map((d) => d.code), [allDepartments]);
  const areaName = (c: string) => (c === 'general' ? 'Club en general' : allDepartments.find((d) => d.code === c)?.name ?? c);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const mesesDelAnio = Array.from({ length: 12 }, (_, i) => mesKey(year, i + 1)).filter((m) => m <= hoy.slice(0, 7));
  const mesSel = mesesDelAnio.includes(mes) ? mes : mesesDelAnio[mesesDelAnio.length - 1] ?? mesKey(year, 1);

  return (
    <>
      <PageHeader title="Finanzas y contabilidad"
        description="Cuánto entra, en qué se va y cuánto le queda al club, por mes y por área. Base efectivo: cuenta lo cobrado y lo pagado en el mes en que pasó. Solo Dirección y Administración."
        actions={<>
          <Select aria-label="Año" value={year} onChange={(e) => { const y = Number(e.target.value); setYear(y); setMes(y === Number(hoy.slice(0, 4)) ? hoy.slice(0, 7) : mesKey(y, 12)); }}>
            {[0, 1, 2].map((d) => Number(hoy.slice(0, 4)) - d).map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
          <Button variant="secondary" icon={<Settings2 className="h-5 w-5" />} onClick={() => setAjustes(true)}>Ajustes</Button>
        </>} />

      <Tabs className="mb-5" value={tab} onChange={setTab} items={[
        { id: 'resumen', label: 'Resumen' }, { id: 'estado', label: 'Estado de resultados' }, { id: 'areas', label: 'Utilidad por área' },
        { id: 'presupuesto', label: 'Presupuesto' }, { id: 'pronostico', label: 'Pronóstico a 5 años' }, { id: 'otros', label: 'Otros ingresos' }, { id: 'libro', label: 'Libro y cierre de mes' },
      ]} />

      {(tab === 'resumen' || tab === 'areas' || tab === 'libro') && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-fg-muted">Mes:</span>
          <Select aria-label="Mes" value={mesSel} onChange={(e) => setMes(e.target.value)} className="w-auto">
            {mesesDelAnio.slice().reverse().map((m) => <option key={m} value={m}>{mesNombre(m)}{m === hoy.slice(0, 7) ? ' (en curso)' : ''}</option>)}
          </Select>
        </div>
      )}

      {tab === 'resumen' && <Resumen d={data} mes={mesSel} year={year} areas={areas} areaName={areaName} goTab={setTab} />}
      {tab === 'estado' && <EstadoResultados d={data} year={year} />}
      {tab === 'areas' && <PorArea d={data} mes={mesSel} year={year} areas={areas} areaName={areaName} />}
      {tab === 'presupuesto' && <Presupuesto key={year} d={data} year={year} onSaved={reload} />}
      {tab === 'pronostico' && <Pronostico d={data} onSaved={reload} />}
      {tab === 'otros' && <OtrosIngresos year={year} onChanged={reload} />}
      {tab === 'libro' && <LibroCierre d={data} mes={mesSel} year={year} areaName={areaName} onChanged={reload} />}

      {ajustes && <AjustesModal cfg={data.cfg} onClose={() => setAjustes(false)} onSaved={() => { setAjustes(false); reload(); }} />}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Resumen del mes
// ─────────────────────────────────────────────────────────────
interface Aviso { tone: 'danger' | 'warning' | 'info' | 'success'; title: string; text: string; tab?: string }

function Resumen({ d, mes, year, areas, areaName, goTab }: { d: FinData; mes: string; year: number; areas: string[]; areaName: (c: string) => string; goTab: (t: string) => void }) {
  const nav = useNavigate();
  const hoy = todayMx();
  const t = totalesMes(d.rows, mes);
  const prev = totalesMes(d.rows, mesAnterior(mes));
  const alumnos = alumnosMes(d.alumnos, mes);
  const alumnosPrev = alumnosMes(d.alumnos, mesAnterior(mes));
  const m = Number(mes.slice(5, 7));
  const pres = presupuestoMes(d.budget, year, m);
  const enCurso = mes === hoy.slice(0, 7);
  const porAlumno = alumnos ? t.ingresos / alumnos : 0;
  const costoAlumno = alumnos ? t.gastos / alumnos : 0;
  const equilibrio = porAlumno > 0 ? Math.ceil(t.gastos / porAlumno) : 0;
  const delta = (a: number, b: number) => (b ? { value: `${Math.abs(pct(a - b, b)).toFixed(0)}% vs mes anterior`, positive: a >= b } : undefined);

  // Avisos en lenguaje sencillo
  const avisos: Aviso[] = [];
  if (enCurso) avisos.push({ tone: 'info', title: 'Este mes aún no termina', text: 'Las cifras van a cambiar conforme entren cobros y se paguen cuentas. Para comparar, usa un mes cerrado.' });
  if (t.utilidad < 0) avisos.push({ tone: 'danger', title: `En ${mesNombre(mes)} salió más de lo que entró`, text: `Faltaron ${money0(-t.utilidad)}. Revisa los gastos más grandes y la cobranza vencida.` });
  else if (t.ingresos > 0 && t.margen < d.cfg.meta_margen_pct && !enCurso)
    avisos.push({ tone: 'warning', title: `Margen de ${t.margen.toFixed(0)}%, abajo de la meta de ${d.cfg.meta_margen_pct}%`, text: 'Quedó utilidad, pero menos de la que se busca.' });
  else if (t.ingresos > 0 && !enCurso) avisos.push({ tone: 'success', title: `Margen de ${t.margen.toFixed(0)}%`, text: `Arriba de la meta de ${d.cfg.meta_margen_pct}%.` });
  if (pres.hay) {
    const sobre = Object.entries(t.gas).map(([r, v]) => ({ r, v, p: pres.gas[r] ?? 0 })).filter((x) => x.p > 0 && x.v > x.p * 1.1).sort((a, b) => (b.v - b.p) - (a.v - a.p));
    if (sobre.length) avisos.push({ tone: 'warning', title: 'Gastos arriba del presupuesto', text: sobre.slice(0, 3).map((x) => `${GASTOS[x.r] ?? x.r}: ${money0(x.v)} contra ${money0(x.p)}`).join(' · '), tab: 'estado' });
    if (!enCurso && pres.ingresos > 0 && t.ingresos < pres.ingresos * 0.9)
      avisos.push({ tone: 'warning', title: `Entró ${(100 - pct(t.ingresos, pres.ingresos)).toFixed(0)}% menos de lo presupuestado`, text: `${money0(t.ingresos)} contra ${money0(pres.ingresos)}.`, tab: 'estado' });
  } else avisos.push({ tone: 'info', title: `No hay presupuesto para ${year}`, text: 'Con un presupuesto, la app avisa cuando un gasto se pasa o los ingresos se quedan cortos.', tab: 'presupuesto' });
  // Gasto que creció mucho contra el promedio de los 3 meses anteriores
  const tres = [mesAnterior(mes), mesAnterior(mesAnterior(mes)), mesAnterior(mesAnterior(mesAnterior(mes)))];
  const prom = totalesMes(d.rows, tres);
  if (!enCurso) for (const [r, v] of Object.entries(t.gas)) {
    const p = (prom.gas[r] ?? 0) / 3;
    if (p > 2000 && v > p * 1.3) { avisos.push({ tone: 'warning', title: `${GASTOS[r] ?? r} subió ${pct(v - p, p).toFixed(0)}%`, text: `${money0(v)} este mes contra ${money0(p)} de promedio en los 3 meses anteriores.` }); break; }
  }
  const ua = utilidadPorArea(t, areas, Object.fromEntries(areas.map((a) => [a, alumnosMes(d.alumnos, mes, a)])), d.cfg.reparto);
  const perdedoras = ua.filas.filter((f) => f.utilidad < 0 && f.ingresos > 0);
  if (perdedoras.length && !enCurso) avisos.push({ tone: 'warning', title: `${perdedoras.map((f) => areaName(f.area)).join(', ')} ${perdedoras.length === 1 ? 'no alcanzó' : 'no alcanzaron'} a cubrir sus gastos`, text: 'Ya contando su parte de los gastos generales (renta, servicios, administración).', tab: 'areas' });
  const anterior = mesAnterior(hoy.slice(0, 7));
  if (Number(hoy.slice(8, 10)) >= 5 && anterior >= `${year}-01` && !d.closings.some((c) => c.month === anterior))
    avisos.push({ tone: 'info', title: `Falta cerrar ${mesNombre(anterior)}`, text: 'Compara el saldo real del banco contra el que calcula la app y deja el mes protegido.', tab: 'libro' });

  const serie = Array.from({ length: 12 }, (_, i) => mesKey(year, i + 1)).filter((x) => x <= hoy.slice(0, 7));
  const ingLista = Object.entries(t.ing).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const gasGrupos = GRUPOS_GASTO.map((g) => ({ label: g.label, value: g.rubros.reduce((s, r) => s + (t.gas[r] ?? 0), 0) })).filter((g) => g.value > 0);
  const share = (r: string) => pct(t.gas[r] ?? 0, t.ingresos);

  return (
    <>
      <div className="ob-stats mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`Entró en ${mesNombre(mes).split(' ')[0]}`} value={money0(t.ingresos)} trend={delta(t.ingresos, prev.ingresos)}
          hint={pres.ingresos ? `Presupuesto ${money0(pres.ingresos)}` : undefined} />
        <StatCard label="Salió" value={money0(t.gastos)} hint={pres.gastos ? `Presupuesto ${money0(pres.gastos)}` : `Mes anterior ${money0(prev.gastos)}`} />
        <StatCard label="Le quedó al club" value={<span className={t.utilidad < 0 ? 'text-danger-700' : 'text-success-700'}>{t.utilidad < 0 ? '−' : ''}{money0(Math.abs(t.utilidad))}</span>}
          hint={t.ingresos ? `Margen ${t.margen.toFixed(1)}% · meta ${d.cfg.meta_margen_pct}%` : undefined} />
        <StatCard label="Alumnos con mensualidad" value={alumnos} trend={alumnosPrev ? { value: `${alumnos - alumnosPrev >= 0 ? '+' : ''}${alumnos - alumnosPrev} vs mes anterior`, positive: alumnos >= alumnosPrev } : undefined} />
      </div>

      <div className="mb-6 grid gap-3">
        {avisos.map((a, i) => (
          <Alert key={i} tone={a.tone} title={a.title} action={a.tab ? <Button size="sm" variant="secondary" onClick={() => goTab(a.tab!)}>Ver</Button> : undefined}>{a.text}</Alert>
        ))}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title={`Entradas y salidas de ${year}`} description="Lo cobrado contra lo pagado cada mes." />
          <GroupedBars height={230} format={(n) => k$(n)} series={[{ key: 'i', label: 'Entró' }, { key: 'g', label: 'Salió' }]}
            data={serie.map((x) => { const tm = totalesMes(d.rows, x); return { label: MESES[Number(x.slice(5, 7)) - 1], values: { i: tm.ingresos, g: tm.gastos } }; })} />
          <ul className="mt-3 grid grid-cols-3 gap-2 text-sm sm:grid-cols-6">
            {serie.map((x) => { const u = totalesMes(d.rows, x).utilidad; return (
              <li key={x}><p className="text-fg-muted">{MESES[Number(x.slice(5, 7)) - 1]}</p><p className={`font-semibold ob-num ${u < 0 ? 'text-danger-700' : 'text-success-700'}`}>{k$(u)}</p></li>); })}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Por alumno" description="Promedio del mes entre los alumnos con mensualidad." />
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 text-base">
            <dt>Ingreso por alumno</dt><dd className="text-right font-semibold ob-num">{alumnos ? money0(porAlumno) : '—'}</dd>
            <dt>Gasto por alumno</dt><dd className="text-right font-semibold ob-num">{alumnos ? money0(costoAlumno) : '—'}</dd>
            <dt>Le queda por alumno</dt><dd className={`text-right font-bold ob-num ${porAlumno - costoAlumno < 0 ? 'text-danger-700' : 'text-success-700'}`}>{alumnos ? money0(porAlumno - costoAlumno) : '—'}</dd>
            <dt className="border-t border-border pt-3">Alumnos para cubrir los gastos <span className="block text-sm text-fg-muted">Punto de equilibrio con el ingreso actual por alumno</span></dt>
            <dd className="border-t border-border pt-3 text-right font-bold ob-num">{equilibrio || '—'}{equilibrio > 0 && <span className={`block text-sm font-semibold ${alumnos >= equilibrio ? 'text-success-700' : 'text-danger-700'}`}>{alumnos >= equilibrio ? `sobran ${alumnos - equilibrio}` : `faltan ${equilibrio - alumnos}`}</span>}</dd>
            <dt>Nómina y honorarios</dt><dd className="text-right ob-num">{(share('nomina') + share('honorarios')).toFixed(0)}% <span className="text-sm text-fg-muted">del ingreso</span></dd>
            <dt>Renta</dt><dd className="text-right ob-num">{share('renta').toFixed(0)}% <span className="text-sm text-fg-muted">del ingreso</span></dd>
          </dl>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="De dónde viene el dinero" />
          <HBars format={money0} data={ingLista.map(([r, v]) => ({ label: INGRESOS[r] ?? r, value: v }))} />
          {(t.ing.descuentos ?? 0) < 0 && <p className="mt-2 text-sm text-fg-muted">Descuentos y pagos con puntos: −{money0(-t.ing.descuentos)}</p>}
        </Card>
        <Card>
          <CardHeader title="En qué se va" actions={<Button size="sm" variant="ghost" onClick={() => nav('/flujo')}>Cuentas por pagar</Button>} />
          <HBars format={money0} color="var(--chart-2)" data={gasGrupos} />
        </Card>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Ajustes: meta de margen y reparto de gastos generales
// ─────────────────────────────────────────────────────────────
function AjustesModal({ cfg, onClose, onSaved }: { cfg: FinCfg; onClose: () => void; onSaved: () => void }) {
  const [meta, setMeta] = useState(String(cfg.meta_margen_pct));
  const [reparto, setReparto] = useState(cfg.reparto);
  const { busy, run } = useAction();
  return (
    <Modal open onClose={onClose} title="Ajustes de finanzas"
      footer={<ConfirmFooter onCancel={onClose} confirmLabel="Guardar" loading={busy} onConfirm={async () => {
        const value = { ...cfg, reparto, meta_margen_pct: Math.max(0, Math.min(100, Number(meta) || 0)) };
        const ok = await run(() => must(supabase.from('settings').upsert({ key: 'finanzas', value, description: 'Finanzas: reparto de gastos generales y margen meta' }).select()), 'Ajustes guardados');
        if (ok) onSaved();
      }} />}>
      <div className="grid gap-4">
        <Field label="Margen de utilidad meta (%)" hint="Qué parte de lo que entra debería quedarle al club. Se usa para los avisos del resumen.">
          {(f) => <Input {...f} type="number" min={0} max={100} value={meta} onChange={(e) => setMeta(e.target.value)} />}
        </Field>
        <div>
          <p className="mb-2 text-base font-semibold">Cómo repartir los gastos generales entre las áreas</p>
          <Segmented value={reparto} onChange={(v) => setReparto(v as FinCfg['reparto'])} options={[{ id: 'ingresos', label: 'Según lo que vende cada área' }, { id: 'alumnos', label: 'Según sus alumnos' }]} />
          <p className="mt-2 text-sm text-fg-muted">Renta, luz, agua, administración y todo gasto sin área se reparte con esta regla en «Utilidad por área».</p>
        </div>
      </div>
    </Modal>
  );
}
