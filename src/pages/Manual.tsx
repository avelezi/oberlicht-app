import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpenCheck, Check, CheckCircle2, ChevronRight, Compass, ExternalLink, Lightbulb, MapPin, PlayCircle, Search, X } from 'lucide-react';
import { Button, Input } from '@/design-system';
import { useAuth } from '@/lib/auth';
import type { AppRole } from '@/lib/types';
import { GRUPOS, MODULOS, ROLES_MANUAL, buscar, getVistos, modulosDe, setGuia, setVisto, type Modulo } from '@/lib/manual';
import { ManualMock } from '@/components/ManualMock';
import { NavIcon } from '@/components/Icon';
import { Creditos, ThemeToggle, ThemedLogo } from '@/components/AppControls';

type RolSel = AppRole | 'todos';

/**
 * Manual de uso interactivo: índice por rol, recorrido guiado paso a paso con maquetas
 * y «Guíame en la pantalla», que abre la pantalla real con una guía flotante encima.
 * Funciona con o sin sesión (sin sesión se puede consultar desde la pantalla de entrada).
 */
export default function Manual() {
  const { profile, session } = useAuth();
  const logged = !!session && !!profile;
  const [params, setParams] = useSearchParams();
  const rol = (params.get('rol') as RolSel | null) ?? (logged ? profile!.role : 'todos');
  const modId = params.get('m');
  const tour = params.get('tour') === '1';
  const [q, setQ] = useState('');
  const [vistos, setVistosState] = useState<string[]>(() => getVistos());

  const mods = useMemo(() => modulosDe(rol), [rol]);
  const filtrados = useMemo(() => buscar(mods, q), [mods, q]);
  const actual = modId ? MODULOS.find((m) => m.id === modId) ?? null : null;
  const hechos = mods.filter((m) => vistos.includes(m.id)).length;

  const go = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    Object.entries(next).forEach(([k, v]) => (v === null ? p.delete(k) : p.set(k, v)));
    setParams(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const marcar = (id: string, v: boolean) => { setVisto(id, v); setVistosState(getVistos()); };

  const contenido = actual ? (
    <Detalle
      key={actual.id}
      mod={actual}
      mods={tour ? mods : null}
      logged={logged}
      puedeAbrir={logged && actual.roles.includes(profile!.role) && !!actual.ruta}
      visto={vistos.includes(actual.id)}
      onVisto={(v) => marcar(actual.id, v)}
      onIr={(id) => go({ m: id })}
      onSalir={() => go({ m: null, tour: null })}
    />
  ) : (
    <Indice
      rol={rol} setRol={(r) => go({ rol: r })} q={q} setQ={setQ}
      mods={filtrados} total={mods.length} hechos={hechos} vistos={vistos} logged={logged}
      onAbrir={(id) => go({ m: id, tour: null })}
      onTour={() => {
        const siguiente = mods.find((m) => !vistos.includes(m.id)) ?? mods[0];
        if (siguiente) go({ m: siguiente.id, tour: '1' });
      }}
    />
  );

  if (logged) return contenido;
  // Sin sesión: marco sencillo con logo, tema y botón para entrar.
  return (
    <div className="min-h-screen bg-bg">
      <header className="ob-glass sticky top-0 z-30 border-b border-border">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <a href="/" aria-label="Oberlicht"><ThemedLogo className="h-10 w-auto" /></a>
          <div className="flex-1" />
          <ThemeToggle />
          <a href="/" className="inline-flex min-h-control items-center rounded-md bg-primary px-4 text-base font-semibold text-primary-fg">Entrar</a>
        </div>
      </header>
      <main className="ob-page mx-auto max-w-7xl px-4 py-6 sm:px-6">{contenido}<Creditos /></main>
    </div>
  );
}

/* ──────────────────────────── Índice */

function Indice({ rol, setRol, q, setQ, mods, total, hechos, vistos, logged, onAbrir, onTour }: {
  rol: RolSel; setRol: (r: RolSel) => void; q: string; setQ: (s: string) => void; mods: Modulo[]; total: number; hechos: number;
  vistos: string[]; logged: boolean; onAbrir: (id: string) => void; onTour: () => void;
}) {
  const info = ROLES_MANUAL.find((r) => r.id === rol);
  const pct = total ? Math.round((hechos / total) * 100) : 0;
  return (
    <div className="space-y-6">
      {/* Portada */}
      <section className="relative overflow-hidden rounded-2xl bg-sidebar p-5 text-white shadow-md sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-brand-600/60 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-56 w-56 rounded-full bg-aqua-500/40 blur-3xl" aria-hidden />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-gold-300"><BookOpenCheck className="h-4 w-4" aria-hidden /> Manual de uso</p>
            <h1 className="mt-3 font-heading text-[28px] font-extrabold leading-tight text-white sm:text-4xl">Aprende a usar Oberlicht paso a paso</h1>
            <p className="mt-2 max-w-2xl text-base text-white/80 sm:text-lg">
              Elige tu puesto y sigue el recorrido. Cada pantalla trae sus pasos, una maqueta que señala dónde tocar
              {logged ? ' y el botón «Guíame en la pantalla» para practicar sobre la pantalla real.' : '.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button size="lg" variant="accent" icon={<PlayCircle className="h-5 w-5" />} onClick={onTour} disabled={!total}>
                {hechos > 0 && hechos < total ? 'Continuar recorrido' : 'Empezar recorrido guiado'}
              </Button>
            </div>
          </div>
          <div className="rounded-xl bg-white/10 p-4 lg:w-72">
            <p className="text-sm text-white/70">Tu avance{info ? ` como ${info.nombre}` : ''}</p>
            <p className="mt-1 text-3xl font-extrabold">{hechos} <span className="text-lg font-semibold text-white/70">de {total}</span></p>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del manual">
              <div className="h-full rounded-full bg-gold-400 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-sm text-white/70">Se guarda en este dispositivo.</p>
          </div>
        </div>
      </section>

      {/* Rol */}
      <section aria-labelledby="m-rol">
        <h2 id="m-rol" className="mb-2 text-lg font-bold">¿Cuál es tu puesto?</h2>
        <div className="ob-noscroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="radiogroup" aria-label="Puesto">
          {[{ id: 'todos' as RolSel, nombre: 'Ver todo' }, ...ROLES_MANUAL].map((r) => (
            <button key={r.id} role="radio" aria-checked={rol === r.id} onClick={() => setRol(r.id)}
              className={`ob-press min-h-control shrink-0 rounded-full border-2 px-4 text-[15px] font-semibold ${rol === r.id ? 'border-primary bg-primary text-primary-fg' : 'border-border bg-surface text-fg hover:border-primary/50'}`}>
              {r.nombre}
            </button>
          ))}
        </div>
        <p className="mt-2 text-base text-fg-muted">{info ? info.resumen : 'Todas las pantallas de la plataforma, para todos los puestos.'}</p>
      </section>

      {/* Búsqueda */}
      <div className="max-w-xl">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca: cobrar, inscribir, factura, lista…" leading={<Search className="h-5 w-5" />} aria-label="Buscar en el manual" />
      </div>

      {/* Grupos */}
      {mods.length === 0 && <p className="rounded-xl bg-surface p-6 text-center text-base text-fg-muted">No encontramos nada con «{q}». Prueba con otra palabra.</p>}
      {GRUPOS.map((g) => {
        const lista = mods.filter((m) => m.grupo === g.id);
        if (!lista.length) return null;
        return (
          <section key={g.id} aria-labelledby={`g-${g.id}`}>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 id={`g-${g.id}`} className="flex items-center gap-2 text-xl font-extrabold"><span className="h-5 w-1.5 rounded-full" style={{ background: g.color }} aria-hidden />{g.titulo}</h2>
                <p className="text-sm text-fg-muted sm:text-base">{g.desc}</p>
              </div>
              <span className="shrink-0 text-sm text-fg-muted ob-num">{lista.filter((m) => vistos.includes(m.id)).length}/{lista.length}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {lista.map((m) => {
                const ok = vistos.includes(m.id);
                return (
                  <button key={m.id} onClick={() => onAbrir(m.id)}
                    className="ob-press group flex min-h-[96px] items-start gap-3 rounded-xl border border-border bg-surface p-4 text-left shadow-xs transition hover:border-primary/40 hover:shadow-sm">
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${ok ? 'bg-success-600 text-white' : 'bg-primary-soft text-primary'}`}>
                      {ok ? <Check className="h-5 w-5" aria-hidden /> : <NavIcon name={m.icon} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-bold leading-snug">{m.titulo}</span>
                      <span className="mt-0.5 line-clamp-2 block text-sm text-fg-muted">{m.para}</span>
                      <span className="mt-1.5 block text-xs font-semibold text-primary">{m.pasos.length} pasos{ok ? ' · Revisado' : ''}</span>
                    </span>
                    <ChevronRight className="mt-3 h-5 w-5 shrink-0 text-fg-subtle transition group-hover:translate-x-0.5" aria-hidden />
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <p className="pb-4 text-center text-sm text-fg-muted">Las maquetas son ilustrativas; los nombres de botones y pestañas son los mismos de la app.</p>
    </div>
  );
}

/* ──────────────────────────── Detalle / recorrido */

function Detalle({ mod, mods, logged, puedeAbrir, visto, onVisto, onIr, onSalir }: {
  mod: Modulo; mods: Modulo[] | null; logged: boolean; puedeAbrir: boolean; visto: boolean;
  onVisto: (v: boolean) => void; onIr: (id: string) => void; onSalir: () => void;
}) {
  const nav = useNavigate();
  const [paso, setPaso] = useState(0);
  const total = mod.pasos.length;
  const idx = mods ? mods.findIndex((m) => m.id === mod.id) : -1;
  const prev = mods && idx > 0 ? mods[idx - 1] : null;
  const next = mods && idx >= 0 && idx < mods.length - 1 ? mods[idx + 1] : null;
  const grupo = GRUPOS.find((g) => g.id === mod.grupo);
  const ultimo = paso === total - 1;

  // Teclado: ← → para moverse entre pasos.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,textarea,select')) return;
      if (e.key === 'ArrowRight') setPaso((p) => Math.min(total - 1, p + 1));
      if (e.key === 'ArrowLeft') setPaso((p) => Math.max(0, p - 1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [total]);

  const siguiente = () => {
    if (!ultimo) { setPaso(paso + 1); return; }
    onVisto(true);
    if (next) onIr(next.id); else onSalir();
  };
  const guiar = () => { setGuia({ id: mod.id, paso: 0 }); nav(mod.ruta!); };

  return (
    <div className="space-y-4">
      {/* Barra superior: regresar y avance del recorrido */}
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onSalir} className="inline-flex min-h-control items-center gap-1.5 rounded-md px-2 text-base font-semibold text-primary hover:bg-primary-soft">
          <ArrowLeft className="h-5 w-5" aria-hidden /> Índice del manual
        </button>
        {mods && idx >= 0 && (
          <div className="flex min-w-[200px] flex-1 items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken" role="progressbar" aria-valuenow={idx + 1} aria-valuemin={1} aria-valuemax={mods.length} aria-label="Avance del recorrido">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((idx + 1) / mods.length) * 100}%` }} />
            </div>
            <span className="shrink-0 text-sm font-semibold text-fg-muted ob-num">Pantalla {idx + 1} de {mods.length}</span>
          </div>
        )}
      </div>

      <header>
        <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: grupo?.color }}><Compass className="h-4 w-4" aria-hidden />{grupo?.titulo}</p>
        <h1 className="mt-1 flex items-center gap-3 text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-fg"><NavIcon name={mod.icon} /></span>
          {mod.titulo}
        </h1>
        <p className="mt-2 max-w-3xl text-base text-fg-muted sm:text-lg">{mod.para}</p>
        <p className="mt-2 text-sm text-fg-muted">
          <span className="font-semibold text-fg">Quién la usa: </span>
          {mod.roles.length >= 8 ? 'Todos' : mod.roles.map((r) => ROLES_MANUAL.find((x) => x.id === r)?.nombre).join(', ')}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* Maqueta */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <ManualMock kind={mod.mock} titulo={mod.titulo} icon={mod.icon} muestra={mod.muestra} paso={paso} total={total} />
          <p className="mt-2 flex items-center justify-center gap-1.5 text-sm text-fg-muted"><MapPin className="h-4 w-4 text-gold-600" aria-hidden /> Lo resaltado en amarillo es el paso {paso + 1}</p>
        </div>

        {/* Pasos */}
        <div>
          <ol className="space-y-2" aria-label="Pasos">
            {mod.pasos.map((p, i) => {
              const activo = i === paso;
              const hecho = i < paso;
              return (
                <li key={i}>
                  <button onClick={() => setPaso(i)} aria-current={activo ? 'step' : undefined}
                    className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition sm:p-4 ${activo ? 'border-primary bg-surface shadow-sm' : 'border-transparent bg-surface/60 hover:bg-surface'}`}>
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ob-num ${activo ? 'bg-primary text-primary-fg' : hecho ? 'bg-success-600 text-white' : 'bg-surface-sunken text-fg-muted'}`}>
                      {hecho ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-base font-bold ${activo ? 'text-fg' : 'text-fg/80'}`}>{p.t}</span>
                      {p.d && (activo || hecho) && <span className="mt-0.5 block text-[15px] text-fg-muted">{p.d}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={<ArrowLeft className="h-5 w-5" />} disabled={paso === 0} onClick={() => setPaso(paso - 1)}>Anterior</Button>
            <Button onClick={siguiente} icon={ultimo ? <CheckCircle2 className="h-5 w-5" /> : <ArrowRight className="h-5 w-5" />}>
              {!ultimo ? 'Siguiente paso' : next ? 'Entendido, siguiente pantalla' : 'Entendido'}
            </Button>
            <span className="ml-auto text-sm text-fg-muted ob-num">Paso {paso + 1} de {total}</span>
          </div>

          {mod.tips?.length ? (
            <div className="mt-4 rounded-xl border border-gold-300 bg-gold-50 p-4 text-neutral-900">
              <p className="flex items-center gap-2 font-bold"><Lightbulb className="h-5 w-5 text-gold-700" aria-hidden /> Consejo</p>
              <ul className="mt-1 list-disc space-y-1 pl-6 text-[15px]">{mod.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ) : null}

          {/* Practicar en la pantalla real */}
          <div className="mt-4 rounded-xl border border-border bg-surface p-4">
            <p className="text-base font-bold">Practica en la pantalla real</p>
            {puedeAbrir ? (
              <>
                <p className="mt-0.5 text-[15px] text-fg-muted">Abre la pantalla con estos pasos flotando encima para seguirlos uno por uno.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="accent" icon={<Compass className="h-5 w-5" />} onClick={guiar}>Guíame en la pantalla</Button>
                  <Button variant="ghost" icon={<ExternalLink className="h-5 w-5" />} onClick={() => nav(mod.ruta!)}>Solo abrir la pantalla</Button>
                </div>
              </>
            ) : (
              <p className="mt-0.5 text-[15px] text-fg-muted">
                {!logged ? 'Entra a la plataforma para abrir esta pantalla con la guía encima.'
                  : !mod.ruta ? 'Esta parte se usa desde la pantalla de entrada o el menú; sigue los pasos de arriba.'
                  : 'Tu puesto no tiene acceso a esta pantalla. Si la necesitas, pídelo a Dirección.'}
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <button onClick={() => onVisto(!visto)} className={`inline-flex min-h-control items-center gap-2 rounded-md px-3 text-base font-semibold ${visto ? 'text-success-700' : 'text-fg-muted hover:text-fg'}`}>
              {visto ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : <X className="h-5 w-5 opacity-0" aria-hidden />}
              {visto ? 'Revisado (toca para desmarcar)' : 'Marcar como revisado'}
            </button>
            {mods && (
              <div className="flex gap-2">
                {prev && <Button variant="ghost" size="sm" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => onIr(prev.id)}>{prev.titulo}</Button>}
                {next && <Button variant="ghost" size="sm" onClick={() => onIr(next.id)}>{next.titulo} <ArrowRight className="h-4 w-4" aria-hidden /></Button>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
