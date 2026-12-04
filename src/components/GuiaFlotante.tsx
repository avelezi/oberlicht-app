import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpenCheck, Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import { MODULOS, getGuia, setGuia, setVisto, type GuiaActiva } from '@/lib/manual';

/** Tarjeta flotante con los pasos del manual encima de la pantalla real («Guíame en la pantalla»). */
export function GuiaFlotante() {
  const nav = useNavigate();
  const [g, setG] = useState<GuiaActiva | null>(() => getGuia());
  useEffect(() => {
    const h = () => setG(getGuia());
    window.addEventListener('ob-guia', h);
    return () => window.removeEventListener('ob-guia', h);
  }, []);
  const mod = g ? MODULOS.find((m) => m.id === g.id) : null;
  if (!g || !mod) return null;
  const total = mod.pasos.length;
  const p = mod.pasos[Math.min(g.paso, total - 1)]!;
  const ultimo = g.paso >= total - 1;
  const update = (n: Partial<GuiaActiva>) => setGuia({ ...g, ...n });
  const cerrar = () => setGuia(null);

  if (g.min) {
    return (
      <button onClick={() => update({ min: false })}
        className="ob-guia fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-3 z-40 inline-flex min-h-control items-center gap-2 rounded-full bg-sidebar px-4 text-[15px] font-semibold text-white shadow-lg lg:bottom-6 lg:right-6">
        <BookOpenCheck className="h-5 w-5 text-gold-400" aria-hidden /> Guía: paso {g.paso + 1} de {total} <ChevronUp className="h-4 w-4" aria-hidden />
      </button>
    );
  }

  return (
    <aside role="dialog" aria-label={`Guía: ${mod.titulo}`}
      className="ob-guia fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 rounded-2xl bg-sidebar p-4 text-white shadow-lg sm:left-auto sm:w-[380px] lg:bottom-6 lg:right-6">
      <div className="flex items-center gap-2">
        <BookOpenCheck className="h-5 w-5 shrink-0 text-gold-400" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white/80">Manual · {mod.titulo}</p>
        <button onClick={() => update({ min: true })} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10" aria-label="Minimizar guía"><ChevronDown className="h-5 w-5" aria-hidden /></button>
        <button onClick={cerrar} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10" aria-label="Cerrar guía"><X className="h-5 w-5" aria-hidden /></button>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {mod.pasos.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= g.paso ? 'bg-gold-400' : 'bg-white/20'}`} />)}
      </div>
      <p className="mt-3 text-xs font-bold uppercase tracking-wider text-gold-300 ob-num">Paso {g.paso + 1} de {total}</p>
      <p className="mt-0.5 text-lg font-bold leading-snug text-white">{p.t}</p>
      {p.d && <p className="mt-1 text-[15px] text-white/80">{p.d}</p>}
      <div className="mt-4 flex items-center gap-2">
        <button onClick={() => update({ paso: g.paso - 1 })} disabled={g.paso === 0}
          className="inline-flex min-h-control items-center gap-1 rounded-md px-3 text-base font-semibold text-white/90 hover:bg-white/10 disabled:opacity-40">
          <ArrowLeft className="h-5 w-5" aria-hidden /> Anterior
        </button>
        <div className="flex-1" />
        {ultimo ? (
          <button onClick={() => { setVisto(mod.id, true); cerrar(); }}
            className="inline-flex min-h-control items-center gap-1.5 rounded-md bg-gold-400 px-4 text-base font-bold text-neutral-900 hover:bg-gold-300">
            <Check className="h-5 w-5" aria-hidden /> Terminar
          </button>
        ) : (
          <button onClick={() => update({ paso: g.paso + 1 })}
            className="inline-flex min-h-control items-center gap-1.5 rounded-md bg-gold-400 px-4 text-base font-bold text-neutral-900 hover:bg-gold-300">
            Siguiente <ArrowRight className="h-5 w-5" aria-hidden />
          </button>
        )}
      </div>
      <button onClick={() => { cerrar(); nav(`/manual?m=${mod.id}`); }} className="mt-2 text-sm font-semibold text-white/70 underline-offset-2 hover:text-white hover:underline">
        Volver al manual
      </button>
    </aside>
  );
}
