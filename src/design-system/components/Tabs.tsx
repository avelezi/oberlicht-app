import type { ReactNode } from 'react';
import { cn } from './cn';

export interface TabItem { id: string; label: string; count?: number; icon?: ReactNode }

/** Pestañas grandes y legibles. Úsalas para 2–6 vistas del mismo objeto (p. ej. ficha de socio). */
export function Tabs({ items, value, onChange, className }: { items: TabItem[]; value: string; onChange: (id: string) => void; className?: string }) {
  return (
    <div className={cn('ob-noscroll -mx-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0', className)}>
    <div role="tablist" className="ob-tabbar flex w-max gap-1.5 rounded-2xl p-1.5">
      {items.map((t) => {
        const active = t.id === value;
        return (
          <button key={t.id} role="tab" aria-selected={active} onClick={() => onChange(t.id)}
            className={cn(
              'ob-tab inline-flex min-h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-[15px] font-semibold sm:px-4 sm:text-base',
            )}>
            {t.icon}{t.label}
            {t.count !== undefined && (
              <span className={cn('rounded-full px-2 py-0.5 text-xs ob-num', active ? 'bg-gold-400 text-neutral-900' : 'bg-surface text-fg-muted')}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
    </div>
  );
}

/** Selector segmentado para filtros rápidos (Hoy / Semana / Mes). */
export function Segmented({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="ob-noscroll ob-tabbar inline-flex max-w-full gap-1 overflow-x-auto rounded-xl p-1" role="radiogroup">
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}
          className="ob-tab min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-4 text-sm font-semibold">
          {o.label}
        </button>
      ))}
    </div>
  );
}
