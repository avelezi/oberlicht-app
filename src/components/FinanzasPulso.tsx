import { useNavigate } from 'react-router-dom';
import { Calculator, Lightbulb } from 'lucide-react';
import { Alert, Button, Card, CardHeader, StatCard } from '@/design-system';
import { useAuth } from '@/lib/auth';
import { useAsync } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { money0, todayMx } from '@/lib/format';
import { ErrorBox, Loading } from '@/components/common';
import { GroupedBars, HBars } from '@/components/charts';
import {
  GASTOS, MESES, PRONOSTICO_DEF, alumnosMes, k$, mesAnterior, mesKey, mesNombre, pct, presupuestoMes, pronostico, totalesMes, utilidadPorArea,
  type AlumnosRow, type BudgetRow, type FinRow, type PronosticoCfg,
} from '@/lib/finanzas';

// Resumen financiero para la Consola (Dirección y Administración) y la vista «Dinero» de Analíticas.
// Usa los mismos cálculos que la sección Finanzas.

interface Cfg { reparto: 'ingresos' | 'alumnos'; meta_margen_pct: number; pronostico?: PronosticoCfg }

function useFin() {
  const hoy = todayMx();
  const y = Number(hoy.slice(0, 4));
  return useAsync(async () => {
    const desde = `${y - 1}-01-01`;
    const [rows, alumnos, budget, closings, cfg] = await Promise.all([
      must(supabase.rpc('fin_resumen', { p_desde: desde, p_hasta: hoy })),
      must(supabase.rpc('fin_alumnos', { p_desde: desde, p_hasta: hoy })),
      must(supabase.from('budget_lines').select('year, kind, category, month, amount').eq('year', y)),
      must(supabase.from('month_closings').select('month')),
      must(supabase.from('settings').select('value').eq('key', 'finanzas').maybeSingle()),
    ]);
    return {
      rows: (rows as FinRow[]).map((r) => ({ ...r, monto: Number(r.monto) })),
      alumnos: alumnos as AlumnosRow[], budget: budget as BudgetRow[],
      cerrados: new Set((closings as { month: string }[]).map((c) => c.month)),
      cfg: { reparto: 'ingresos', meta_margen_pct: 15, ...((cfg as { value: Partial<Cfg> } | null)?.value ?? {}) } as Cfg,
    };
  }, []);
}
type Fin = NonNullable<ReturnType<typeof useFin>['data']>;

/** Cálculos comunes: último mes terminado, año a la fecha, utilidad por área y pronóstico. */
function calcular(d: Fin, areas: string[]) {
  const hoyMes = todayMx().slice(0, 7);
  const y = Number(hoyMes.slice(0, 4));
  const ult = mesAnterior(hoyMes);
  const tUlt = totalesMes(d.rows, ult);
  const tHoy = totalesMes(d.rows, hoyMes);
  const ytdMeses = Array.from({ length: 12 }, (_, i) => mesKey(y, i + 1)).filter((m) => m < hoyMes);
  const ytd = totalesMes(d.rows, ytdMeses);
  const pres = ytdMeses.reduce((acc, m) => { const p = presupuestoMes(d.budget, y, Number(m.slice(5, 7))); return { ing: acc.ing + p.ingresos, gas: acc.gas + p.gastos, hay: acc.hay || p.hay }; }, { ing: 0, gas: 0, hay: false });
  const ua = utilidadPorArea(tUlt, areas, Object.fromEntries(areas.map((a) => [a, alumnosMes(d.alumnos, ult, a)])), d.cfg.reparto).filas;
  const years = Array.from({ length: 5 }, (_, i) => y + i);
  const pron = pronostico(d.rows, d.alumnos, hoyMes, years, { ...PRONOSTICO_DEF, ...(d.cfg.pronostico ?? {}) });
  const utilAnio = years.map((yy) => {
    const ms = pron.meses.filter((m) => m.key.startsWith(`${yy}-`));
    const ing = ms.reduce((s, m) => s + Object.values(m.ing).reduce((a, b) => a + b, 0), 0);
    const gas = ms.reduce((s, m) => s + Object.values(m.gas).reduce((a, b) => a + b, 0), 0);
    return { y: yy, ing, gas, util: ing - gas };
  });
  const alumnos = alumnosMes(d.alumnos, ult);
  return { hoyMes, y, ult, tUlt, tHoy, ytd, ytdMeses, pres, ua, utilAnio, alumnos, sinCerrar: !d.cerrados.has(ult) };
}

const signo = (n: number) => `${n < 0 ? '−' : ''}${money0(Math.abs(n))}`;
const color = (n: number) => (n < 0 ? 'text-danger-700' : 'text-success-700');

function useAreas() {
  const { allDepartments } = useAuth();
  const areas = allDepartments.filter((x) => x.is_area || x.code === 'cafeteria' || x.code === 'tienda').map((x) => x.code);
  const name = (c: string) => allDepartments.find((x) => x.code === c)?.name ?? c;
  return { areas, name };
}

function Dato({ t, v, s, cls }: { t: string; v: string; s?: string; cls?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-sunken p-3">
      <p className="text-sm text-fg-muted">{t}</p>
      <p className={`font-heading text-xl font-bold ob-num sm:text-2xl ${cls ?? ''}`}>{v}</p>
      {s && <p className="text-sm text-fg-muted">{s}</p>}
    </div>
  );
}

/** Tarjeta de la Consola: cómo va el dinero del club, en una mirada. */
export function PulsoFinanciero({ className }: { className?: string }) {
  const nav = useNavigate();
  const { data, error, reload } = useFin();
  const { areas, name } = useAreas();
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Card className={className}><Loading /></Card>;
  const c = calcular(data, areas);
  const mesUlt = mesNombre(c.ult).split(' ')[0];
  const mejor = [...c.ua].sort((a, b) => b.utilidad - a.utilidad)[0];
  const pierden = c.ua.filter((f) => f.utilidad < 0 && f.ingresos > 0);
  const utilYtd = c.ytd.utilidad, presYtd = c.pres.ing - c.pres.gas;
  const cierre = c.utilAnio[0], quinto = c.utilAnio[4];
  return (
    <Card className={className}>
      <CardHeader title={<span className="inline-flex items-center gap-2"><Calculator className="h-5 w-5 text-primary" /> Finanzas del club</span>}
        description="Lo cobrado contra lo pagado. Solo lo ven Dirección y Administración."
        actions={<Button size="sm" variant="secondary" onClick={() => nav('/finanzas')}>Ver finanzas</Button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Dato t={`Le quedó en ${mesUlt}`} v={signo(c.tUlt.utilidad)} cls={color(c.tUlt.utilidad)}
          s={c.tUlt.ingresos ? `Margen ${c.tUlt.margen.toFixed(0)}% · meta ${data.cfg.meta_margen_pct}%` : undefined} />
        <Dato t="Este mes, hasta hoy" v={signo(c.tHoy.utilidad)} cls={color(c.tHoy.utilidad)} s={`Entró ${k$(c.tHoy.ingresos)} · salió ${k$(c.tHoy.gastos)}`} />
        <Dato t={`En lo que va de ${c.y}`} v={signo(utilYtd)} cls={color(utilYtd)}
          s={c.pres.hay ? `${utilYtd >= presYtd ? 'Arriba' : 'Abajo'} del presupuesto por ${k$(Math.abs(utilYtd - presYtd))}` : 'Sin presupuesto capturado'} />
        <Dato t={`Cierre estimado ${c.y}`} v={signo(cierre.util)} cls={color(cierre.util)} s={`Pronóstico ${quinto.y}: ${k$(quinto.util)}`} />
      </div>
      <ul className="mt-3 space-y-1.5 text-base">
        {mejor && mejor.utilidad > 0 && <li><span aria-hidden className="text-primary">• </span>En {mesUlt}, el área que más dejó fue <b>{name(mejor.area)}</b> ({money0(mejor.utilidad)}).</li>}
        {pierden.length > 0 && <li><span aria-hidden className="text-danger-700">• </span><b>{pierden.map((f) => name(f.area)).join(', ')}</b> no {pierden.length === 1 ? 'cubrió sus' : 'cubrieron sus'} gastos en {mesUlt}.</li>}
        {c.sinCerrar && <li><span aria-hidden className="text-warning-600">• </span>Falta cerrar {mesNombre(c.ult)} contra el banco.</li>}
      </ul>
    </Card>
  );
}

/** Vista «Dinero» de Analíticas: tendencia de 12 meses, rentabilidad por área, presupuesto y pronóstico. */
export function AnaliticaDinero() {
  const nav = useNavigate();
  const { data, error, reload } = useFin();
  const { areas, name } = useAreas();
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const c = calcular(data, areas);
  const meses12 = Array.from({ length: 12 }, (_, i) => { let m = c.hoyMes; for (let j = 0; j < 12 - i; j++) m = mesAnterior(m); return m; });
  const t12 = meses12.map((m) => ({ m, t: totalesMes(data.rows, m), al: alumnosMes(data.alumnos, m) })).filter((x) => x.t.ingresos && x.t.gastos);
  const tot = totalesMes(data.rows, t12.map((x) => x.m));
  const maxU = Math.max(0, ...t12.map((x) => Math.abs(x.t.utilidad)));
  const lbl = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
  const porAlumno = c.alumnos ? c.tUlt.ingresos / c.alumnos : 0;
  const equilibrio = porAlumno > 0 ? Math.ceil(c.tUlt.gastos / porAlumno) : 0;
  const hace3 = t12.length > 3 ? t12[t12.length - 4] : null;
  const pa3 = hace3 && hace3.al ? hace3.t.ingresos / hace3.al : 0;

  // Utilidad por área de los meses con datos (reparto de Ajustes)
  const tArea = utilidadPorArea(tot, areas, Object.fromEntries(areas.map((a) => [a, alumnosMes(data.alumnos, c.ult, a)])), data.cfg.reparto).filas.sort((a, b) => b.utilidad - a.utilidad);

  // Señales en lenguaje sencillo
  const tips: string[] = [];
  const u3 = t12.slice(-3), p3 = t12.slice(-6, -3);
  const sumG = (xs: typeof t12, r: string) => xs.reduce((s, x) => s + (x.t.gas[r] ?? 0), 0);
  if (u3.length === 3 && p3.length === 3) {
    const sube = Object.keys(GASTOS).map((r) => ({ r, a: sumG(u3, r) / 3, b: sumG(p3, r) / 3 })).filter((x) => x.b > 2000 && x.a > x.b * 1.15).sort((a, b) => (b.a - b.b) - (a.a - a.b))[0];
    if (sube) tips.push(`${GASTOS[sube.r]} subió ${pct(sube.a - sube.b, sube.b).toFixed(0)}% en los últimos 3 meses (de ${money0(sube.b)} a ${money0(sube.a)} al mes).`);
    const ingA = u3.reduce((s, x) => s + x.t.ingresos, 0), ingB = p3.reduce((s, x) => s + x.t.ingresos, 0);
    if (ingB) tips.push(`Los ingresos de los últimos 3 meses ${ingA >= ingB ? 'crecieron' : 'bajaron'} ${Math.abs(pct(ingA - ingB, ingB)).toFixed(0)}% contra los 3 anteriores.`);
  }
  if (pa3 && porAlumno) tips.push(`Cada alumno deja ${money0(porAlumno)} al mes; hace 3 meses dejaba ${money0(pa3)}.`);
  if (c.alumnos && equilibrio) tips.push(c.alumnos >= equilibrio ? `Con ${c.alumnos} alumnos el club cubre sus gastos; el punto de equilibrio es ${equilibrio}.` : `Faltan ${equilibrio - c.alumnos} alumnos para cubrir los gastos del mes (equilibrio: ${equilibrio}).`);
  const pierde = tArea.filter((f) => f.utilidad < 0 && f.ingresos > 0);
  if (pierde.length) tips.push(`${pierde.map((f) => name(f.area)).join(', ')} ${pierde.length === 1 ? 'pierde' : 'pierden'} dinero en esos meses, ya contando su parte de los gastos generales.`);

  const presRows = [
    { l: 'Ingresos', r: c.ytd.ingresos, p: c.pres.ing, buenoArriba: true },
    { l: 'Gastos', r: c.ytd.gastos, p: c.pres.gas, buenoArriba: false },
    { l: 'Utilidad', r: c.ytd.utilidad, p: c.pres.ing - c.pres.gas, buenoArriba: true },
  ];

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`Ingresos, últimos ${t12.length} meses`} value={money0(tot.ingresos)} hint={t12.length < 12 ? "Solo meses con ingresos y gastos" : undefined} />
        <StatCard label={`Utilidad, últimos ${t12.length} meses`} value={<span className={color(tot.utilidad)}>{signo(tot.utilidad)}</span>} hint={`Margen ${tot.margen.toFixed(1)}% · meta ${data.cfg.meta_margen_pct}%`} />
        <StatCard label={`Ingreso por alumno (${MESES[Number(c.ult.slice(5, 7)) - 1]})`} value={porAlumno ? money0(porAlumno) : '—'}
          trend={pa3 && porAlumno ? { value: `${pct(porAlumno - pa3, pa3).toFixed(0)}% vs hace 3 meses`, positive: porAlumno >= pa3 } : undefined} />
        <StatCard label="Alumnos para cubrir gastos" value={equilibrio || '—'} hint={c.alumnos ? `Hoy hay ${c.alumnos}` : undefined} />
      </div>

      {tips.length > 0 && (
        <Card className="mb-6">
          <CardHeader title={<span className="inline-flex items-center gap-2"><Lightbulb className="h-5 w-5 text-primary" /> Qué dicen los números</span>} description="Calculado con los meses terminados." />
          <ul className="space-y-2">{tips.map((t, i) => <li key={i} className="flex gap-2 text-base"><span aria-hidden className="text-primary">•</span><span>{t}</span></li>)}</ul>
        </Card>
      )}

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Entradas y salidas" description="Últimos 12 meses terminados" />
          <GroupedBars height={220} format={k$} series={[{ key: 'i', label: 'Entró' }, { key: 'g', label: 'Salió' }]}
            data={t12.map((x) => ({ label: lbl(x.m), values: { i: x.t.ingresos, g: x.t.gastos } }))} />
        </Card>
        <Card>
          <CardHeader title="Utilidad de cada mes" description={`Lo que le quedó al club y su margen. Meta: ${data.cfg.meta_margen_pct}%`} />
          <ul className="space-y-1.5">
            {t12.map((x) => { const w = maxU ? (Math.abs(x.t.utilidad) / maxU) * 50 : 0; return (
              <li key={x.m} className="grid grid-cols-[3.5rem_1fr_6.5rem] items-center gap-2 text-sm" title={`${lbl(x.m)} · ${signo(x.t.utilidad)}`}>
                <span className="text-fg-muted">{lbl(x.m)}</span>
                <span className="relative h-4 rounded bg-surface-sunken">
                  <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
                  <span aria-hidden className={`absolute inset-y-0.5 rounded ${x.t.utilidad < 0 ? 'bg-danger-600' : 'bg-success-600'}`}
                    style={x.t.utilidad < 0 ? { right: '50%', width: `${w}%` } : { left: '50%', width: `${w}%` }} />
                </span>
                <span className={`text-right font-semibold ob-num ${color(x.t.utilidad)}`}>{k$(x.t.utilidad)} <span className="font-normal text-fg-muted">{x.t.margen.toFixed(0)}%</span></span>
              </li>); })}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Utilidad por área" description="Mismos meses, ya con su parte de los gastos generales." actions={<Button size="sm" variant="ghost" onClick={() => nav('/finanzas')}>Detalle</Button>} />
          <HBars format={(n) => signo(n)} data={tArea.filter((f) => f.utilidad > 0).map((f) => ({ label: name(f.area), value: f.utilidad }))} />
          {pierde.length > 0 && <p className="mt-2 text-sm text-danger-700">Con pérdida: {pierde.map((f) => `${name(f.area)} (${signo(f.utilidad)})`).join(' · ')}</p>}
        </Card>
        <div className="space-y-6">
        <Card>
          <CardHeader title={`Real contra presupuesto, ${c.y}`} description={c.ytdMeses.length ? `De enero a ${mesNombre(c.ytdMeses[c.ytdMeses.length - 1]).split(' ')[0]}` : 'Aún no termina el primer mes'} />
          {c.pres.hay ? (
            <table className="w-full text-base">
              <thead><tr className="text-left text-sm text-fg-muted"><th className="py-1 font-semibold" /><th className="py-1 text-right font-semibold">Real</th><th className="py-1 text-right font-semibold">Presupuesto</th><th className="py-1 text-right font-semibold">Diferencia</th></tr></thead>
              <tbody>{presRows.map((r) => { const dif = r.r - r.p; const bueno = r.buenoArriba ? dif >= 0 : dif <= 0; return (
                <tr key={r.l} className="border-t border-border"><td className="py-2 font-semibold">{r.l}</td><td className="py-2 text-right ob-num">{k$(r.r)}</td><td className="py-2 text-right ob-num">{k$(r.p)}</td>
                  <td className={`py-2 text-right font-semibold ob-num ${bueno ? 'text-success-700' : 'text-danger-700'}`}>{dif >= 0 ? '+' : ''}{k$(dif)}</td></tr>); })}</tbody>
            </table>
          ) : <Alert tone="info" title="Sin presupuesto" action={<Button size="sm" variant="secondary" onClick={() => nav('/finanzas')}>Capturar</Button>}>Captúralo en Finanzas → Presupuesto para comparar.</Alert>}
        </Card>
          <Card>
            <CardHeader title="Pronóstico a 5 años" description="Lo real de los meses terminados más el pronóstico con los supuestos guardados en Finanzas." actions={<Button size="sm" variant="ghost" onClick={() => nav('/finanzas')}>Ajustar supuestos</Button>} />
            <GroupedBars height={180} format={k$} series={[{ key: 'i', label: 'Ingresos' }, { key: 'g', label: 'Gastos' }]}
              data={c.utilAnio.map((a) => ({ label: String(a.y), values: { i: a.ing, g: a.gas } }))} />
            <ul className="mt-3 grid grid-cols-5 gap-2 text-sm">
              {c.utilAnio.map((a) => <li key={a.y}><p className="text-fg-muted">{a.y}</p><p className={`font-semibold ob-num ${color(a.util)}`}>{k$(a.util)}</p></li>)}
            </ul>
          </Card>
        </div>
      </div>

    </>
  );
}
