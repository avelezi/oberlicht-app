import type { ReactNode } from 'react';
import type { MockKind } from '@/lib/manual';
import { NavIcon } from './Icon';

// Maquetas ilustrativas de cada pantalla (no son capturas): muestran la forma de la pantalla
// y resaltan en amarillo la zona que corresponde al paso que se está leyendo.

interface Props { kind: MockKind; titulo: string; icon: string; muestra?: string[]; paso: number; total: number }

export function ManualMock({ kind, titulo, icon, muestra = [], paso, total }: Props) {
  const zonas = ZONAS[kind];
  const activa = total > 0 ? Math.min(zonas - 1, Math.floor((paso / Math.max(total, 1)) * zonas)) : -1;
  const Z = ({ i, children, className = '' }: { i: number; children: ReactNode; className?: string }) => (
    <div className={`relative rounded-md transition-all duration-300 ${i === activa ? 'ob-manual-hl' : ''} ${className}`}>{children}</div>
  );
  const s = (i: number, def: string) => muestra[i] ?? def;

  if (kind === 'celular') {
    return (
      <div className="mx-auto w-[220px] rounded-[2rem] border-[6px] border-neutral-800 bg-bg p-2 shadow-lg" aria-hidden>
        <div className="mb-2 flex h-8 items-center gap-2 rounded-lg bg-sidebar px-2 text-[11px] font-semibold text-white">
          <span className="grid h-5 w-5 place-items-center rounded bg-white/15"><span className="scale-75"><NavIcon name={icon} /></span></span>{titulo}
        </div>
        <div className="space-y-2">
          <Z i={0}><div className="rounded-lg bg-surface p-2 shadow-xs"><p className="text-[11px] font-bold">{s(0, 'Resumen')}</p><div className="mt-1 h-1.5 w-3/4 rounded bg-border" /></div></Z>
          <Z i={1}><div className="rounded-lg bg-surface p-2 shadow-xs"><p className="text-[11px] font-bold">{s(1, 'Detalle')}</p><div className="mt-1 h-1.5 w-1/2 rounded bg-border" /><div className="mt-1 h-1.5 w-2/3 rounded bg-border" /></div></Z>
          <Z i={2}><div className="rounded-lg bg-primary p-2 text-center text-[11px] font-bold text-primary-fg">{s(2, 'Continuar')}</div></Z>
        </div>
        <Z i={3} className="mt-3"><div className="flex justify-around rounded-lg border-t border-border pt-1.5 text-[9px] text-fg-muted">
          {[s(3, 'Inicio'), 'Clases', 'Pagos', 'Más'].map((t, k) => <span key={k} className={k === 0 ? 'font-bold text-primary' : ''}>{t}</span>)}
        </div></Z>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-bg shadow-md" aria-hidden>
      <div className="flex h-7 items-center gap-1.5 border-b border-border bg-surface-sunken px-3">
        <span className="h-2.5 w-2.5 rounded-full bg-danger-500/70" /><span className="h-2.5 w-2.5 rounded-full bg-warning-500/70" /><span className="h-2.5 w-2.5 rounded-full bg-success-500/70" />
        <span className="ml-2 truncate text-[11px] text-fg-muted">oberlicht-app.netlify.app</span>
      </div>
      <div className="flex min-h-[230px]">
        <div className="hidden w-24 shrink-0 space-y-1.5 bg-sidebar p-2 sm:block">
          <div className="mb-3 h-3 w-14 rounded bg-white/30" />
          {[0, 1, 2, 3, 4, 5].map((k) => <div key={k} className={`h-2 rounded ${k === 2 ? 'w-16 bg-gold-400' : 'w-12 bg-white/15'}`} />)}
        </div>
        <div className="min-w-0 flex-1 p-3">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-primary-soft text-primary"><NavIcon name={icon} /></span>
            <p className="truncate text-sm font-extrabold">{titulo}</p>
          </div>
          <Cuerpo kind={kind} s={s} Z={Z} />
        </div>
      </div>
    </div>
  );
}

const ZONAS: Record<MockKind, number> = {
  consola: 4, busqueda: 4, tabla: 4, lista: 4, pos: 4, calendario: 3, grafica: 3, video: 3, formulario: 4, tarjetas: 3, retos: 3, celular: 4, kanban: 4, casilleros: 3,
};

type ZT = (p: { i: number; children: ReactNode; className?: string }) => ReactNode;

function Cuerpo({ kind, s, Z }: { kind: MockKind; s: (i: number, d: string) => string; Z: ZT }) {
  switch (kind) {
    case 'consola':
      return (
        <>
          <Z i={0}><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[0, 1, 2, 3].map((k) => <div key={k} className="rounded-md bg-surface p-2 shadow-xs"><p className="truncate text-[10px] text-fg-muted">{s(k, 'Dato')}</p><p className="text-sm font-extrabold">{['$184k', '246', '$12k', '82%'][k]}</p></div>)}
          </div></Z>
          <Z i={1} className="mt-2"><div className="rounded-md border border-warning-500/40 bg-warning-50 p-2 text-[11px] font-semibold text-warning-700">⚠ 3 socios en riesgo de baja · Ver</div></Z>
          <Z i={2} className="mt-2"><div className="flex gap-1.5">{['Registrar entrada', 'Nueva familia', 'Pasar lista'].map((t) => <span key={t} className="rounded bg-primary px-2 py-1 text-[10px] font-bold text-primary-fg">{t}</span>)}</div></Z>
          <Z i={3} className="mt-2"><Barras /></Z>
        </>
      );
    case 'busqueda':
      return (
        <>
          <Z i={0}><div className="flex h-9 items-center rounded-md border-2 border-primary bg-surface px-2 text-sm">🔍 {s(0, 'Nombre')}<span className="ml-0.5 h-4 w-0.5 animate-pulse bg-primary" /></div></Z>
          <Z i={1} className="mt-2"><div className="flex items-center justify-between rounded-md bg-surface p-2 shadow-xs">
            <div><p className="text-[12px] font-bold">{s(1, 'Familia')}</p><p className="text-[10px] text-success-700">● Al corriente</p></div>
          </div></Z>
          <Z i={2} className="mt-2"><div className="rounded-md bg-success-600 p-2 text-center text-[12px] font-bold text-white">{s(2, 'Registrar entrada')}</div></Z>
          <Z i={3} className="mt-2"><div className="rounded-md border border-dashed border-border-strong p-2 text-center text-[11px] text-fg-muted">+ Nueva familia</div></Z>
        </>
      );
    case 'tabla':
    case 'lista':
      return (
        <>
          <Z i={0}><div className="flex gap-1.5">{['Todas', 'Activas', 'Vencidos'].map((t, k) => <span key={t} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${k === 0 ? 'bg-primary text-primary-fg' : 'bg-surface-sunken text-fg-muted'}`}>{t}</span>)}</div></Z>
          <Z i={1} className="mt-2"><div className="divide-y divide-border rounded-md bg-surface shadow-xs">
            {[0, 2].map((k) => (
              <div key={k} className="flex items-center justify-between gap-2 p-2 text-[11px]">
                <span className="truncate font-semibold">{s(k, 'Registro')}</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${kind === 'lista' ? (k === 0 ? 'bg-success-100 text-success-700' : 'bg-danger-100 text-danger-700') : 'bg-brand-100 text-brand-700'}`}>{s(k + 1, 'Estado')}</span>
              </div>
            ))}
          </div></Z>
          <Z i={2} className="mt-2"><div className="h-2 w-2/3 rounded bg-border" /><div className="mt-1.5 h-2 w-1/2 rounded bg-border" /></Z>
          <Z i={3} className="mt-3"><div className="ml-auto w-fit rounded-md bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-fg">{kind === 'lista' ? 'Guardar' : s(3, 'Acción')}</div></Z>
        </>
      );
    case 'pos':
      return (
        <div className="grid grid-cols-3 gap-2">
          <Z i={0} className="col-span-2"><div className="grid grid-cols-2 gap-1.5">
            {[0, 1, 2, 3].map((k) => <div key={k} className="rounded-md bg-surface p-2 text-center text-[11px] font-semibold shadow-xs">{s(k, 'Producto')}<p className="text-[10px] text-fg-muted">${[45, 18, 290, 220][k]}</p></div>)}
          </div></Z>
          <div className="space-y-1.5">
            <Z i={1}><div className="rounded-md bg-surface p-1.5 text-[10px] shadow-xs">Ticket<br /><b>$63</b></div></Z>
            <Z i={2}><div className="rounded-md bg-surface-sunken p-1.5 text-[10px]">Efectivo · Tarjeta · A la cuenta</div></Z>
            <Z i={3}><div className="rounded-md bg-success-600 p-1.5 text-center text-[11px] font-bold text-white">Vender</div></Z>
          </div>
        </div>
      );
    case 'calendario':
      return (
        <>
          <Z i={0}><div className="grid grid-cols-5 gap-1 text-center text-[10px] font-bold text-fg-muted">{[0, 1, 2, 3, 4].map((k) => <span key={k}>{s(k, ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'][k])}</span>)}</div></Z>
          <Z i={1} className="mt-1"><div className="grid grid-cols-5 gap-1">
            {Array.from({ length: 15 }).map((_, k) => <div key={k} className={`h-6 rounded ${[1, 4, 7, 8, 12].includes(k) ? 'bg-aqua-500/80' : [2, 10].includes(k) ? 'bg-primary/70' : 'bg-surface-sunken'}`} />)}
          </div></Z>
          <Z i={2} className="mt-2"><div className="w-fit rounded-md bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-fg">+ Abrir horario</div></Z>
        </>
      );
    case 'grafica':
      return (
        <>
          <Z i={0}><div className="flex gap-1.5">{[0, 1, 2, 3].map((k) => <span key={k} className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold shadow-xs">{s(k, 'Dato')}</span>)}</div></Z>
          <Z i={1} className="mt-2"><Barras /></Z>
          <Z i={2} className="mt-2"><div className="rounded-md bg-surface p-2 text-[11px] shadow-xs">💡 Señal: los martes a las 18:00 están al 95%.</div></Z>
        </>
      );
    case 'video':
      return (
        <>
          <Z i={0}><div className="grid grid-cols-2 gap-2">
            {[0, 1].map((k) => (
              <div key={k} className={`relative grid aspect-video place-items-center rounded-md ${k === 0 ? 'bg-danger-600/80' : 'bg-success-600/80'}`}>
                <span className="text-xl text-white">▶</span>
                <span className="absolute left-1 top-1 rounded bg-black/50 px-1 text-[10px] font-bold text-white">{s(k, k ? 'Así sí' : 'Así no')}</span>
                {k === 0 && <span className="absolute bottom-2 right-3 h-5 w-5 rounded-full border-2 border-gold-400" />}
              </div>
            ))}
          </div></Z>
          <Z i={1} className="mt-2"><div className="rounded-md bg-surface p-2 text-[11px] shadow-xs"><b>Error común:</b> la cabeza fuera del agua.</div></Z>
          <Z i={2} className="mt-2"><div className="w-fit rounded-md bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-fg">+ Agregar marca</div></Z>
        </>
      );
    case 'formulario':
      return (
        <div className="space-y-2">
          {[0, 1, 2].map((k) => (
            <Z key={k} i={k}><p className="text-[10px] font-semibold text-fg-muted">{s(k, 'Campo')}</p><div className="h-7 rounded-md border border-border bg-surface" /></Z>
          ))}
          <Z i={3}><div className="rounded-md bg-primary p-1.5 text-center text-[11px] font-bold text-primary-fg">{s(3, 'Guardar')}</div></Z>
        </div>
      );
    case 'tarjetas':
      return (
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((k) => (
            <Z key={k} i={k}><div className="h-full rounded-md bg-surface p-2 shadow-xs">
              <div className="mb-1 h-1 w-6 rounded bg-gold-400" />
              <p className="text-[11px] font-bold leading-tight">{s(k, 'Tarjeta')}</p>
              <div className="mt-1.5 h-1.5 w-2/3 rounded bg-border" />
            </div></Z>
          ))}
        </div>
      );
    case 'retos':
      return (
        <>
          <Z i={0}><div className="flex items-center gap-2 rounded-md bg-surface p-2 shadow-xs">
            <span className="text-2xl">🔥</span><div><p className="text-[12px] font-extrabold">{s(0, 'Racha')}</p><p className="text-[10px] text-fg-muted">Meta 3 días por semana</p></div>
          </div></Z>
          <Z i={1} className="mt-2"><div className="flex gap-1.5">{['🥇', '🏊', '⭐', '🎯'].map((m) => <span key={m} className="grid h-8 w-8 place-items-center rounded-full bg-gold-100 text-base">{m}</span>)}</div></Z>
          <Z i={2} className="mt-2"><div className="rounded-md bg-surface p-2 shadow-xs"><p className="text-[11px] font-bold">{s(1, 'Reto')}</p>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-sunken"><div className="h-full w-2/3 rounded-full bg-primary" /></div><p className="mt-0.5 text-right text-[10px] text-fg-muted">{s(2, '60%')}</p></div></Z>
        </>
      );
    case 'kanban':
      return (
        <div className="grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((k) => (
            <Z key={k} i={k}><div className="h-full rounded-md bg-surface-sunken p-1.5">
              <p className="mb-1 truncate text-[10px] font-bold">{s(k, 'Etapa')}</p>
              {Array.from({ length: 3 - (k % 2) }).map((_, j) => <div key={j} className="mb-1 h-5 rounded bg-surface shadow-xs" />)}
            </div></Z>
          ))}
        </div>
      );
    case 'casilleros':
      return (
        <>
          <Z i={0}><div className="grid grid-cols-6 gap-1">
            {Array.from({ length: 18 }).map((_, k) => <div key={k} className={`grid h-7 place-items-center rounded text-[10px] font-bold ${[2, 5, 6, 11, 14].includes(k) ? 'bg-primary text-primary-fg' : [8, 15].includes(k) ? 'bg-gold-400 text-neutral-900' : 'bg-success-100 text-success-700'}`}>{k + 1}</div>)}
          </div></Z>
          <Z i={1} className="mt-2"><div className="rounded-md bg-surface p-2 text-[11px] shadow-xs">Casillero 9 · vence en 3 días · Renovar</div></Z>
          <Z i={2} className="mt-2"><div className="w-fit rounded-md border border-border-strong px-3 py-1 text-[11px] font-semibold">Liberar casillero</div></Z>
        </>
      );
    default:
      return null;
  }
}

function Barras() {
  const v = [40, 62, 55, 78, 70, 90, 66];
  return (
    <div className="flex h-20 items-end gap-1.5 rounded-md bg-surface p-2 shadow-xs">
      {v.map((h, k) => <div key={k} className={`flex-1 rounded-t ${k === 5 ? 'bg-gold-400' : 'bg-primary/70'}`} style={{ height: `${h}%` }} />)}
    </div>
  );
}
