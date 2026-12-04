import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, CornerDownLeft, Database, Loader2, Mic, MicOff, Navigation, Plus, Send, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { paginasFor } from '@/lib/nav';
import {
  buscarLocal, ejecutarHerramienta, miniMarkdown, pedirTurno, requiereConfirmar, resumenAccion, sugerenciasPara,
  type Bloque, type Evento, type Mensaje, type PaginaCop,
} from '@/lib/copiloto';
import { registrarUso } from '@/lib/copiloto-uso';

// Copiloto: barra «¿Qué necesitas?» disponible en toda la plataforma (botón, Ctrl/⌘+K o voz).
// 1) Mientras escribes muestra pantallas y atajos al instante (sin IA).
// 2) Al enviar, la IA responde con datos del club y prepara acciones; las acciones se confirman aquí.

interface Ctx { abrir: (texto?: string) => void }
const CopilotoCtx = createContext<Ctx>({ abrir: () => undefined });
export const useCopiloto = () => useContext(CopilotoCtx);

const KEY = 'ob-copiloto';
type ToolUse = Extract<Bloque, { type: 'tool_use' }>;
interface Pendiente { bloque: ToolUse; resultados: Bloque[]; faltan: ToolUse[]; historia: Mensaje[] }

function cargar(): { msgs: Mensaje[]; eventos: Evento[] } {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? '') as { msgs: Mensaje[]; eventos: Evento[] }; } catch { return { msgs: [], eventos: [] }; }
}

export function CopilotoProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [prefill, setPrefill] = useState('');
  const abrir = useCallback((texto?: string) => { setPrefill(texto ?? ''); setOpen(true); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
  return (
    <CopilotoCtx.Provider value={{ abrir }}>
      {children}
      {open && <Panel prefill={prefill} onClose={() => setOpen(false)} />}
    </CopilotoCtx.Provider>
  );
}

/** Barra de búsqueda/pregunta para la barra superior en escritorio. */
export function CopilotoBarra() {
  const { abrir } = useCopiloto();
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <button type="button" onClick={() => abrir()}
      className="group flex min-h-control w-full max-w-xl items-center gap-3 rounded-full border border-border-strong bg-surface px-4 text-left text-base text-fg-muted shadow-xs transition hover:border-primary hover:text-fg">
      <Sparkles className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      <span className="flex-1 truncate">Copiloto: busca o pide lo que necesites…</span>
      <kbd className="hidden rounded border border-border bg-surface-sunken px-1.5 py-0.5 text-xs font-semibold text-fg-muted md:inline">{mac ? '⌘' : 'Ctrl'} K</kbd>
    </button>
  );
}

/** Botón compacto (barra superior en celular). */
export function CopilotoBoton({ className = '' }: { className?: string }) {
  const { abrir } = useCopiloto();
  return (
    <button onClick={() => abrir()} aria-label="Abrir copiloto"
      className={`flex h-11 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[14px] font-semibold text-white active:bg-white/20 ${className}`}>
      <Sparkles className="h-5 w-5 text-gold-400" aria-hidden /> Copiloto
    </button>
  );
}

/** Tarjeta para Inicio: invita a pedir cosas en lenguaje natural. */
export function CopilotoTarjeta() {
  const { abrir } = useCopiloto();
  const { profile } = useAuth();
  return (
    <div className="mb-6 rounded-xl border border-primary/20 bg-primary-soft p-3 sm:p-5">
      <button onClick={() => abrir()} className="flex min-h-[52px] w-full items-center gap-3 rounded-full bg-surface px-4 text-left text-base text-fg-muted shadow-xs ring-1 ring-border hover:ring-primary">
        <Sparkles className="h-5 w-5 shrink-0 text-primary" aria-hidden />
        <span className="flex-1 truncate">Pídele al copiloto lo que necesites…</span>
        <ArrowRight className="h-5 w-5 text-primary" aria-hidden />
      </button>
      <div className="mt-3 hidden flex-wrap gap-2 sm:flex">
        {sugerenciasPara(profile?.role ?? '').slice(0, 3).map((s) => (
          <button key={s} onClick={() => abrir(s)} className="rounded-full bg-surface px-3 py-1.5 text-sm font-medium text-fg shadow-xs ring-1 ring-border hover:ring-primary">{s}</button>
        ))}
      </div>
    </div>
  );
}

function Panel({ prefill, onClose }: { prefill: string; onClose: () => void }) {
  const { profile, departments } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const paginas = useMemo<PaginaCop[]>(() => (profile ? paginasFor(profile.role, departments) : []), [profile, departments]);
  const [{ msgs, eventos }, setConv] = useState(cargar);
  const [texto, setTexto] = useState(prefill);
  const [ocupado, setOcupado] = useState(false);
  const [pend, setPend] = useState<Pendiente | null>(null);
  const [escuchando, setEscuchando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify({ msgs, eventos })); } catch { /* sin almacenamiento */ } }, [msgs, eventos]);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }); }, [eventos.length, ocupado, pend]);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const agregar = (ev: Evento[]) => setConv((c) => ({ ...c, eventos: [...c.eventos, ...ev] }));
  const navegar = (r: string) => nav(r);

  /** Ciclo: pedir turno → ejecutar consultas → pausar en acciones para confirmar → repetir. */
  const ciclo = async (historia: Mensaje[], vueltas = 0): Promise<void> => {
    if (vueltas > 8) { agregar([{ tipo: 'error', texto: 'Me detuve para no dar demasiadas vueltas. ¿Puedes decirlo de otra forma?' }]); return; }
    setOcupado(true);
    try {
      const r = await pedirTurno(historia, paginas, loc.pathname);
      const asistente: Mensaje = { role: 'assistant', content: r.content };
      const h2 = [...historia, asistente];
      setConv((c) => ({ ...c, msgs: h2 }));
      const textos = r.content.filter((b): b is Extract<Bloque, { type: 'text' }> => b.type === 'text').map((b) => b.text).join('\n').trim();
      if (textos) agregar([{ tipo: 'copiloto', texto: textos }]);
      const usos = r.content.filter((b): b is ToolUse => b.type === 'tool_use');
      if (!usos.length) return;
      await procesar(h2, usos, [], vueltas);
    } catch (e) {
      agregar([{ tipo: 'error', texto: e instanceof Error ? e.message : String(e) }]);
    } finally {
      setOcupado(false);
    }
  };

  const procesar = async (historia: Mensaje[], faltan: ToolUse[], resultados: Bloque[], vueltas: number) => {
    const res = [...resultados];
    for (let i = 0; i < faltan.length; i++) {
      const b = faltan[i]!;
      if (requiereConfirmar(b)) {
        agregar([{ tipo: 'accion', id: b.id, resumen: resumenAccion(b), estado: 'pendiente' }]);
        setPend({ bloque: b, resultados: res, faltan: faltan.slice(i + 1), historia });
        setConv((c) => ({ ...c, msgs: historia }));
        return;
      }
      const { resultado, evento } = await ejecutarHerramienta(b, { paginas, navegar });
      res.push(resultado);
      if (evento) agregar([evento]);
    }
    const h3: Mensaje[] = [...historia, { role: 'user', content: res }];
    setConv((c) => ({ ...c, msgs: h3 }));
    await ciclo(h3, vueltas + 1);
  };

  const responderAccion = async (ok: boolean) => {
    if (!pend) return;
    const { bloque, resultados, faltan, historia } = pend;
    setPend(null);
    setOcupado(true);
    let resultado: Bloque;
    if (ok) {
      const r = await ejecutarHerramienta(bloque, { paginas, navegar });
      resultado = r.resultado;
      const fallo = (resultado as { is_error?: boolean }).is_error;
      marcar(bloque.id, fallo ? 'error' : 'hecha', fallo ? String((resultado as { content: string }).content) : undefined);
      registrarUso('accion', resumenAccion(bloque));
    } else {
      resultado = { type: 'tool_result', tool_use_id: bloque.id, content: JSON.stringify({ cancelado: 'La persona canceló esta acción' }) };
      marcar(bloque.id, 'cancelada');
    }
    await procesar(historia, faltan, [...resultados, resultado], 1);
    setOcupado(false);
  };

  const marcar = (id: string, estado: 'hecha' | 'cancelada' | 'error', detalle?: string) =>
    setConv((c) => ({ ...c, eventos: c.eventos.map((e) => (e.tipo === 'accion' && e.id === id ? { ...e, estado, detalle } : e)) }));

  const enviar = async (t = texto) => {
    const q = t.trim();
    if (!q || ocupado || pend) return;
    setTexto('');
    agregar([{ tipo: 'usuario', texto: q }]);
    registrarUso('copiloto', q);
    const h: Mensaje[] = [...msgs, { role: 'user', content: q }];
    setConv((c) => ({ ...c, msgs: h }));
    await ciclo(h);
  };

  const nueva = () => { setConv({ msgs: [], eventos: [] }); setPend(null); setTexto(''); input.current?.focus(); };

  // Voz (Chrome, Edge, Safari): dictar en español de México
  const reco = useRef<{ stop: () => void } | null>(null);
  const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const SRClass = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  const dictar = () => {
    if (!SRClass) return;
    if (escuchando) { reco.current?.stop(); return; }
    const r = new SRClass();
    r.lang = 'es-MX'; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(''); setTexto(t); if (e.results[e.results.length - 1].isFinal) void enviar(t); };
    r.onend = () => setEscuchando(false);
    r.onerror = () => setEscuchando(false);
    reco.current = r; setEscuchando(true); r.start();
  };

  const locales = buscarLocal(texto, paginas);
  const vacio = eventos.length === 0;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Copiloto">
      <div className="ob-fade absolute inset-0 bg-neutral-900/40" onClick={onClose} />
      <section className="ob-sheet absolute inset-x-0 bottom-0 top-[6dvh] flex flex-col overflow-hidden rounded-t-2xl bg-bg shadow-lg sm:inset-y-3 sm:left-auto sm:right-3 sm:top-3 sm:w-[460px] sm:rounded-2xl">
        <header className="flex items-center gap-2 border-b border-border bg-sidebar px-4 py-3 text-white">
          <Sparkles className="h-5 w-5 text-gold-400" aria-hidden />
          <h2 className="flex-1 text-lg font-bold text-white">Copiloto</h2>
          {!vacio && (
            <button onClick={nueva} className="flex h-9 items-center gap-1 rounded-full px-3 text-sm font-semibold text-white/90 hover:bg-white/10">
              <Plus className="h-4 w-4" aria-hidden /> Nueva
            </button>
          )}
          <button onClick={onClose} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"><X className="h-5 w-5" /></button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {vacio && (
            <div className="mb-4">
              <p className="text-base font-semibold">Hola{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}. ¿Qué necesitas?</p>
              <p className="mt-1 text-sm text-fg-muted">Escribe o dicta como se lo pedirías a un compañero. Busco datos, abro pantallas y preparo acciones; antes de guardar algo te pido confirmación.</p>
              <div className="mt-3 grid gap-2">
                {sugerenciasPara(profile?.role ?? '').map((s) => (
                  <button key={s} onClick={() => (s.endsWith('…') ? (setTexto(s.replace('…', ' ')), input.current?.focus()) : void enviar(s))}
                    className="flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-surface px-3 text-left text-[15px] hover:border-primary">
                    <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden /> {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <ol className="grid gap-3">
            {eventos.map((e, i) => <EventoVista key={i} e={e} pendiente={pend?.bloque.id} onRespuesta={responderAccion} />)}
          </ol>
          {ocupado && (
            <p className="mt-3 flex items-center gap-2 text-sm text-fg-muted"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Pensando…</p>
          )}
          <div ref={fin} />
        </div>

        {locales.length > 0 && !ocupado && (
          <div className="max-h-56 overflow-y-auto border-t border-border bg-surface px-2 py-2">
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">Ir directo</p>
            {locales.map((l) => (
              <button key={l.href + l.label} onClick={() => { nav(l.href); onClose(); }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-md px-2 text-left hover:bg-primary-soft">
                <Navigation className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{l.label}</span><span className="block truncate text-xs text-fg-muted">{l.sub}</span></span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={(ev) => { ev.preventDefault(); void enviar(); }} className="ob-safe-bottom flex items-end gap-2 border-t border-border bg-bg p-3">
          <textarea ref={input} value={texto} onChange={(e) => setTexto(e.target.value)} rows={1}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(); } }}
            placeholder={pend ? 'Confirma o cancela la acción de arriba' : 'Pregunta o pide algo…'} disabled={!!pend}
            className="max-h-32 min-h-control flex-1 resize-none rounded-xl border border-border-strong bg-surface px-3 py-2.5 text-base outline-none focus:border-primary" />
          {SRClass && (
            <button type="button" onClick={dictar} aria-label={escuchando ? 'Dejar de escuchar' : 'Dictar'}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${escuchando ? 'bg-danger-600 text-white' : 'bg-surface-sunken text-fg'}`}>
              {escuchando ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
          <button type="submit" disabled={!texto.trim() || ocupado || !!pend} aria-label="Enviar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-fg disabled:opacity-40">
            <Send className="h-5 w-5" />
          </button>
        </form>
      </section>
    </div>
  );
}

function EventoVista({ e, pendiente, onRespuesta }: { e: Evento; pendiente?: string; onRespuesta: (ok: boolean) => void }) {
  switch (e.tipo) {
    case 'usuario':
      return <li className="ml-10 justify-self-end rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-[15px] text-primary-fg">{e.texto}</li>;
    case 'copiloto':
      return <li className="ob-md mr-6 rounded-2xl rounded-bl-sm bg-surface px-3.5 py-2.5 text-[15px] shadow-xs ring-1 ring-border" dangerouslySetInnerHTML={{ __html: miniMarkdown(e.texto) }} />;
    case 'consulta':
      return <li className="flex items-center gap-1.5 text-xs text-fg-muted"><Database className="h-3.5 w-3.5" aria-hidden /> {e.texto}</li>;
    case 'navego':
      return <li className="flex items-center gap-1.5 text-xs font-semibold text-primary"><CornerDownLeft className="h-3.5 w-3.5" aria-hidden /> {e.texto}</li>;
    case 'error':
      return <li className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">{e.texto}</li>;
    case 'accion': {
      const activa = e.estado === 'pendiente' && pendiente === e.id;
      return (
        <li className={`rounded-xl border-2 p-3 ${e.estado === 'hecha' ? 'border-success-600/40 bg-success-50' : e.estado === 'error' ? 'border-danger-600/40 bg-danger-50' : 'border-gold-400 bg-surface'}`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {e.estado === 'pendiente' ? '¿Lo hago?' : e.estado === 'hecha' ? '✓ Hecho' : e.estado === 'cancelada' ? 'Cancelado' : '✕ No se pudo'}
          </p>
          <p className="mt-1 text-base font-semibold">{e.resumen}</p>
          {e.detalle && e.estado === 'error' && <p className="mt-1 text-sm text-danger-700">{(() => { try { return (JSON.parse(e.detalle) as { error?: string }).error ?? e.detalle; } catch { return e.detalle; } })()}</p>}
          {activa && (
            <div className="mt-3 flex gap-2">
              <button onClick={() => onRespuesta(true)} className="flex min-h-control flex-1 items-center justify-center gap-2 rounded-md bg-primary text-base font-semibold text-primary-fg">
                <Check className="h-5 w-5" aria-hidden /> Sí, hazlo
              </button>
              <button onClick={() => onRespuesta(false)} className="min-h-control rounded-md border border-border-strong px-4 text-base font-semibold">Cancelar</button>
            </div>
          )}
        </li>
      );
    }
  }
}

// Tipos mínimos de la API de voz del navegador
interface SR {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> & { length: number } }) => void;
  onend: () => void; onerror: () => void; start: () => void; stop: () => void;
}
