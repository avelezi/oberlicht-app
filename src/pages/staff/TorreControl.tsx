import { useMemo, useState } from 'react';
import { Bot, Download, Monitor, MousePointerClick, Smartphone, Sparkles, Users } from 'lucide-react';
import { Alert, Badge, Button, Card, CardHeader, Input, Modal, PageHeader, Segmented, Select, StatCard, Table } from '@/design-system';
import { useAuth, ROLE_NAME, deptName } from '@/lib/auth';
import { useAsync } from '@/lib/hooks';
import { supabase, must } from '@/lib/supabase';
import { dateTime, downloadCsv, todayMx } from '@/lib/format';
import { PANTALLAS } from '@/lib/uso';
import type { AppRole } from '@/lib/types';
import { ErrorBox, Loading, Pill } from '@/components/common';
import { GroupedBars, HBars, Heatmap } from '@/components/charts';

// Torre de control: quién usa la plataforma, cuánto, desde dónde y para qué. Solo Dirección.

interface Kpis {
  personas: number; personal: number; familias: number; sesiones: number; minutos_promedio: number | null; minutos_total: number | null;
  pantallas: number; acciones: number; copiloto: number; ia: number; en_linea: number; hoy: number; semana: number; mes: number;
  celular_pct: number | null; instalada_pct: number | null;
}
interface Persona {
  pkey: string; profile_id: string | null; nombre: string; rol: AppRole; deptos: string[]; primera: string; ultima: string;
  sesiones: number; dias: number; minutos: number; pantallas: number; acciones: number; dispositivo: string; instalada: boolean; en_linea: boolean; favorita: string | null;
}
interface Torre {
  kpis: Kpis;
  cuentas: { personal: number; familias: number; personal_usan: number; familias_usan: number; nunca: number };
  por_dia: { dia: string; personas: number; sesiones: number }[];
  por_rol: { rol: AppRole; personas: number; sesiones: number; minutos: number }[];
  por_area: { area: string; personas: number }[];
  dispositivos: { nombre: string; n: number }[]; sistemas: { nombre: string; n: number }[]; navegadores: { nombre: string; n: number }[];
  pantallas: { pantalla: string; ruta: string; vistas: number; personas: number }[];
  horas: { dow: number; hour: number; visitas: number }[];
  acciones_top: { accion: string; n: number }[];
  copiloto_ultimas: { pregunta: string; nombre: string; rol: AppRole; at: string }[];
  copiloto_personas: number;
  personas_lista: Persona[];
  sin_uso: { nombre: string; rol: AppRole; ultimo_acceso: string | null }[];
}

const PERIODOS = [{ id: '1', label: 'Hoy' }, { id: '7', label: '7 días' }, { id: '30', label: '30 días' }, { id: '90', label: '3 meses' }];
const DISP: Record<string, string> = { celular: 'Celular', tableta: 'Tableta', computadora: 'Computadora' };
// Pantallas que no cuentan para «casi nadie las usa» (documentos y ayudas)
const NO_CUENTAN = new Set(['/boleta', '/certificado', '/instalar', '/familias', '/grupos', '/torre-control']);

function restar(fecha: string, dias: number) {
  const d = new Date(`${fecha}T12:00:00`); d.setDate(d.getDate() - dias); return d.toISOString().slice(0, 10);
}
const rolName = (r: string) => ROLE_NAME[r as AppRole] ?? r;
function hace(iso: string | null | undefined) {
  if (!iso) return 'Nunca';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 5) return 'Ahora';
  if (m < 60) return `Hace ${m} min`;
  if (m < 24 * 60) return `Hace ${Math.round(m / 60)} h`;
  const d = Math.round(m / 1440);
  return d === 1 ? 'Ayer' : `Hace ${d} días`;
}
const horas = (min: number | null | undefined) => (min == null ? '—' : min < 90 ? `${Math.round(min)} min` : `${(min / 60).toFixed(1)} h`);
const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);

export default function TorreControl() {
  const { allDepartments } = useAuth();
  const [periodo, setPeriodo] = useState('7');
  const [fuente, setFuente] = useState<'real' | 'demo' | null>(null);
  const [q, setQ] = useState('');
  const [rol, setRol] = useState('');
  const [sel, setSel] = useState<Persona | null>(null);
  const hasta = todayMx();
  const desde = restar(hasta, Number(periodo) - 1);

  // Si aún casi no hay uso real, abre en «Ejemplo» para poder mostrarla
  const { data, error, reload } = useAsync(async () => {
    const real = (await must(supabase.rpc('torre_uso', { p_desde: desde, p_hasta: hasta, p_demo: false }))) as Torre;
    const auto = fuente ?? (real.kpis.sesiones < 20 && periodo !== '1' ? 'demo' : 'real');
    const t = auto === 'real' ? real : ((await must(supabase.rpc('torre_uso', { p_desde: desde, p_hasta: hasta, p_demo: true }))) as Torre);
    return { t, modo: auto, realSesiones: real.kpis.sesiones };
  }, [desde, hasta, fuente]);

  const personas = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.t.personas_lista ?? []).filter((p) => (!rol || p.rol === rol) && (!s || p.nombre.toLowerCase().includes(s)));
  }, [data, q, rol]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Loading label="Leyendo el uso de la plataforma…" />;
  const { t, modo } = data;
  const k = t.kpis;
  const demo = modo === 'demo';

  // Personas por día (por semana si el periodo es largo)
  const serie = Number(periodo) > 31
    ? Object.values(t.por_dia.reduce<Record<string, { label: string; values: Record<string, number> }>>((acc, d, i) => {
        const w = Math.floor(i / 7); const key = String(w);
        acc[key] ??= { label: d.dia.slice(8, 10) + '/' + d.dia.slice(5, 7), values: { personas: 0, sesiones: 0 } };
        acc[key].values.personas = Math.max(acc[key].values.personas, d.personas); acc[key].values.sesiones += d.sesiones;
        return acc;
      }, {}))
    : t.por_dia.map((d) => ({ label: d.dia.slice(8, 10) + '/' + d.dia.slice(5, 7), values: { personas: d.personas, sesiones: d.sesiones } }));

  const usadas = new Set(t.pantallas.map((p) => p.ruta));
  const sinUsar = Object.entries(PANTALLAS).filter(([r]) => !NO_CUENTAN.has(r) && !usadas.has(r)).map(([, n]) => n);
  const poco = t.pantallas.filter((p) => !NO_CUENTAN.has(p.ruta) && p.personas <= 1 && k.personas >= 5).map((p) => p.pantalla);

  const exportar = () => downloadCsv(`uso-plataforma-${desde}-a-${hasta}${demo ? '-ejemplo' : ''}`, t.personas_lista.map((p) => ({
    Nombre: p.nombre, Puesto: rolName(p.rol), Areas: p.deptos.map((d) => deptName(allDepartments, d)).join(', '), 'Último uso': dateTime(p.ultima),
    Sesiones: p.sesiones, 'Días activos': p.dias, Minutos: p.minutos, Pantallas: p.pantallas, Acciones: p.acciones,
    'Pantalla favorita': p.favorita ?? '', Dispositivo: DISP[p.dispositivo] ?? p.dispositivo, 'App instalada': p.instalada ? 'Sí' : 'No',
  })));

  return (
    <>
      <PageHeader title="Torre de control"
        description="Cuántas personas usan la plataforma, cuánto tiempo, desde qué dispositivo, qué pantallas y qué le preguntan al copiloto. Solo la ve Dirección."
        actions={<Button variant="secondary" icon={<Download className="h-5 w-5" />} onClick={exportar}>Descargar CSV</Button>} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented value={periodo} onChange={setPeriodo} options={PERIODOS} />
        <Segmented value={modo} onChange={(v) => setFuente(v as 'real' | 'demo')} options={[{ id: 'real', label: 'Uso real' }, { id: 'demo', label: 'Ejemplo' }]} />
        {k.en_linea > 0 && <Badge tone="success"><span className="mr-1 inline-block h-2 w-2 animate-pulse rounded-full bg-success-600" />{k.en_linea} en línea ahora</Badge>}
      </div>
      {demo && (
        <Alert tone="info" title="Estás viendo datos de ejemplo">
          Son 45 días de uso inventado del personal y las familias de demostración, para mostrar cómo se ve la Torre. El uso real se registra desde hoy
          {data.realSesiones ? ` (lleva ${data.realSesiones} ${data.realSesiones === 1 ? 'sesión' : 'sesiones'} en el periodo)` : ''}; cambia a «Uso real» cuando quieras verlo.
        </Alert>
      )}

      <div className="ob-stats my-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Personas que la usaron" value={String(k.personas)} icon={<Users className="h-5 w-5" />} hint={`${k.personal} del personal · ${k.familias} familias`} />
        <StatCard label="Sesiones" value={String(k.sesiones)} icon={<MousePointerClick className="h-5 w-5" />} hint={`${horas(k.minutos_promedio)} en promedio · ${horas(k.minutos_total)} en total`} />
        <StatCard label="Preguntas al copiloto" value={String(k.copiloto)} icon={<Bot className="h-5 w-5" />} hint={`${t.copiloto_personas} personas · ${k.ia} usos de IA en rutinas`} />
        <StatCard label="Desde celular o tableta" value={`${k.celular_pct ?? 0}%`} icon={<Smartphone className="h-5 w-5" />} hint={`${k.instalada_pct ?? 0}% con la app instalada`} />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Cuentas y uso" description="Últimos 30 días, sin importar el periodo elegido." />
          <ul className="space-y-4">
            {[['Personal', t.cuentas.personal_usan, t.cuentas.personal], ['Familias', t.cuentas.familias_usan, t.cuentas.familias]].map(([l, u, tot]) => (
              <li key={String(l)}>
                <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{l}</span><span className="ob-num">{u} de {tot} · {pct(Number(u), Number(tot))}%</span></div>
                <div className="h-3 overflow-hidden rounded-full bg-surface-sunken"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pct(Number(u), Number(tot)))}%` }} /></div>
              </li>
            ))}
          </ul>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[['Hoy', k.hoy], ['7 días', k.semana], ['30 días', k.mes]].map(([l, v]) => (
              <div key={String(l)} className="rounded-lg bg-surface-sunken p-2"><dt className="text-xs text-fg-muted">{l}</dt><dd className="text-xl font-bold ob-num">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-fg-muted">{t.cuentas.nunca > 0 ? `${t.cuentas.nunca} ${demo ? 'familias no han abierto la app' : 'cuentas nunca han entrado'}.` : 'Todas las cuentas han entrado al menos una vez.'}</p>
        </Card>
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title={Number(periodo) > 31 ? 'Personas y sesiones por semana' : 'Personas y sesiones por día'} />
          <GroupedBars data={serie} series={[{ key: 'personas', label: 'Personas' }, { key: 'sesiones', label: 'Sesiones' }]} height={220} />
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Por puesto" description="Quién la usa más y cuánto tiempo." />
          <Table dense rows={t.por_rol} rowKey={(r) => r.rol} empty="Sin uso en el periodo."
            columns={[
              { key: 'rol', header: 'Puesto', cell: (r) => <span className="font-semibold">{rolName(r.rol)}</span> },
              { key: 'p', header: 'Personas', align: 'right', cell: (r) => r.personas },
              { key: 's', header: 'Sesiones', align: 'right', cell: (r) => r.sesiones },
              { key: 'm', header: 'Tiempo', align: 'right', cell: (r) => horas(r.minutos) },
            ]} />
          {t.por_area.length > 0 && (
            <p className="mt-3 text-sm text-fg-muted">Por área: {t.por_area.map((a) => `${deptName(allDepartments, a.area)} ${a.personas}`).join(' · ')}</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Pantallas más usadas" description="Veces que se abrió cada pantalla (y cuántas personas distintas)." />
          <HBars data={t.pantallas.slice(0, 12).map((p) => ({ label: p.pantalla, value: p.vistas, detail: `${p.personas} personas` }))} />
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title="Horas de más uso" description="Pantallas y acciones por día y hora. Lo oscuro es cuando más se usa." />
          <Heatmap cells={t.horas} />
        </Card>
        <Card>
          <CardHeader title="Dispositivos" description="Sesiones por tipo de equipo." />
          <HBars data={t.dispositivos.map((d) => ({ label: DISP[d.nombre] ?? d.nombre, value: d.n }))} />
          <p className="mb-2 mt-5 text-sm font-semibold">Sistema</p>
          <HBars data={t.sistemas.map((d) => ({ label: d.nombre, value: d.n }))} color="var(--chart-2)" />
          <p className="mb-2 mt-5 text-sm font-semibold">Navegador</p>
          <HBars data={t.navegadores.map((d) => ({ label: d.nombre, value: d.n }))} color="var(--chart-3)" />
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={<span className="inline-flex items-center gap-2"><Bot className="h-5 w-5 text-primary" /> Lo que le preguntan al copiloto</span>}
            description={`${k.copiloto} preguntas de ${t.copiloto_personas} personas en el periodo.`} />
          {t.copiloto_ultimas.length === 0 ? <p className="py-6 text-center text-fg-muted">Nadie le ha preguntado nada en este periodo.</p> : (
            <ul className="divide-y divide-border">
              {t.copiloto_ultimas.map((c, i) => (
                <li key={i} className="py-2">
                  <p className="text-base">«{c.pregunta}»</p>
                  <p className="text-sm text-fg-muted">{c.nombre} · {rolName(c.rol)} · {hace(c.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title={<span className="inline-flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /> Qué se hace en la plataforma</span>}
            description={`${k.acciones} acciones guardadas y ${k.pantallas} pantallas abiertas.`} />
          <HBars data={t.acciones_top.map((a) => ({ label: a.accion, value: a.n }))} color="var(--chart-2)" />
          {(sinUsar.length > 0 || poco.length > 0) && (
            <div className="mt-5 rounded-lg bg-surface-sunken p-3 text-sm">
              <p className="font-semibold">Pantallas que casi nadie usa</p>
              <p className="mt-1 text-fg-muted">Candidatas a simplificar o a enseñar mejor.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[...sinUsar.map((n) => ({ n, c: 'sin uso' })), ...poco.map((n) => ({ n, c: '1 persona' }))].slice(0, 24).map((x) =>
                  <Pill key={x.n} tone={x.c === 'sin uso' ? 'bad' : 'warn'}>{x.n} · {x.c}</Pill>)}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title="Personas" description="Toca una persona para ver su bitácora: cada sesión, pantalla y acción."
          actions={<div className="flex flex-wrap gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nombre" className="w-48" />
            <Select value={rol} onChange={(e) => setRol(e.target.value)}>
              <option value="">Todos los puestos</option>
              {Object.entries(ROLE_NAME).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
            </Select>
          </div>} />
        <Table rows={personas} rowKey={(p) => p.pkey} onRowClick={setSel} empty="Nadie con ese filtro en el periodo."
          columns={[
            { key: 'n', header: 'Persona', cell: (p) => (
              <span className="inline-flex items-center gap-2">
                <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${p.en_linea ? 'bg-success-600' : 'bg-border-strong'}`} aria-label={p.en_linea ? 'En línea' : undefined} />
                <span><span className="font-semibold">{p.nombre}</span><br /><span className="text-sm text-fg-muted">{rolName(p.rol)}{p.deptos.length ? ` · ${p.deptos.map((d) => deptName(allDepartments, d)).join(', ')}` : ''}</span></span>
              </span>) },
            { key: 'u', header: 'Último uso', cell: (p) => (p.en_linea ? <Badge tone="success">En línea</Badge> : hace(p.ultima)) },
            { key: 's', header: 'Sesiones', align: 'right', cell: (p) => p.sesiones },
            { key: 'd', header: 'Días', align: 'right', cell: (p) => p.dias, hideOnMobile: true },
            { key: 'm', header: 'Tiempo', align: 'right', cell: (p) => horas(p.minutos) },
            { key: 'f', header: 'Pantalla favorita', cell: (p) => p.favorita ?? '—', hideOnMobile: true },
            { key: 'x', header: 'Equipo', cell: (p) => <span className="inline-flex items-center gap-1">{p.dispositivo === 'computadora' ? <Monitor className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}{DISP[p.dispositivo] ?? p.dispositivo}{p.instalada ? ' · app' : ''}</span>, hideOnMobile: true },
          ]} />
      </Card>

      {!demo && t.sin_uso.length > 0 && (
        <Card className="mb-6">
          <CardHeader title="Cuentas que no la usaron en el periodo" description="Personas con acceso que no abrieron la plataforma. Útil para dar seguimiento o capacitar." />
          <ul className="divide-y divide-border">
            {t.sin_uso.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2">
                <span><span className="font-semibold">{p.nombre}</span> <span className="text-sm text-fg-muted">· {rolName(p.rol)}</span></span>
                <span className="text-sm text-fg-muted">Último acceso: {p.ultimo_acceso ? hace(p.ultimo_acceso) : 'nunca'}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {sel && <Bitacora persona={sel} desde={desde} hasta={hasta} demo={demo} onClose={() => setSel(null)} />}
    </>
  );
}

interface Detalle {
  sesiones: { inicio: string; fin: string; dispositivo: string; sistema: string | null; navegador: string | null; instalada: boolean; pantallas: number; acciones: number }[];
  eventos: { at: string; tipo: 'pantalla' | 'accion' | 'copiloto' | 'ia'; pantalla: string | null; detalle: string | null }[];
}
const TIPO: Record<string, string> = { pantalla: 'Abrió', accion: 'Guardó', copiloto: 'Preguntó al copiloto', ia: 'Usó IA' };

function Bitacora({ persona: p, desde, hasta, demo, onClose }: { persona: Persona; desde: string; hasta: string; demo: boolean; onClose: () => void }) {
  const { data, error } = useAsync(async () => (await must(supabase.rpc('torre_persona', { p_key: p.pkey, p_desde: desde, p_hasta: hasta, p_demo: demo }))) as Detalle, [p.pkey, desde, hasta, demo]);
  return (
    <Modal open onClose={onClose} title={p.nombre} size="lg">
      <p className="mb-3 text-base text-fg-muted">{rolName(p.rol)} · {p.sesiones} sesiones en {p.dias} días · {horas(p.minutos)} · último uso {hace(p.ultima).toLowerCase()}</p>
      {error ? <ErrorBox error={error} /> : !data ? <Loading /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[['Pantallas', p.pantallas], ['Acciones', p.acciones], ['Favorita', p.favorita ?? '—'], ['Equipo', `${DISP[p.dispositivo] ?? p.dispositivo}${p.instalada ? ' (app)' : ''}`]].map(([l, v]) => (
              <div key={String(l)} className="rounded-lg bg-surface-sunken p-2"><p className="text-xs text-fg-muted">{l}</p><p className="truncate font-semibold">{v}</p></div>
            ))}
          </div>
          <h3 className="mb-2 font-bold">Sesiones</h3>
          <ul className="mb-4 max-h-48 divide-y divide-border overflow-y-auto rounded-lg border border-border text-sm">
            {data.sesiones.slice(0, 40).map((s, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span className="font-semibold">{dateTime(s.inicio)}</span>
                <span className="text-fg-muted">{horas(Math.max(1, (new Date(s.fin).getTime() - new Date(s.inicio).getTime()) / 60000))} · {s.pantallas} pantallas · {s.acciones} acciones · {DISP[s.dispositivo]} {s.sistema ?? ''} {s.navegador ?? ''}{s.instalada ? ' (app)' : ''}</span>
              </li>
            ))}
          </ul>
          <h3 className="mb-2 font-bold">Bitácora</h3>
          <ol className="space-y-1.5 text-sm">
            {data.eventos.map((e, i) => (
              <li key={i} className="grid grid-cols-[110px_1fr] gap-2">
                <span className="text-fg-muted ob-num">{dateTime(e.at)}</span>
                <span>{e.tipo === 'copiloto' || e.tipo === 'ia' ? <Bot className="mr-1 inline h-4 w-4 text-primary" /> : null}<b>{TIPO[e.tipo]}</b> {e.tipo === 'pantalla' ? e.pantalla : `«${e.detalle ?? ''}»`}{e.tipo !== 'pantalla' && e.pantalla ? <span className="text-fg-muted"> en {e.pantalla}</span> : null}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </Modal>
  );
}

