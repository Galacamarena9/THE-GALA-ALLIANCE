'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { GitCompareArrows, X } from 'lucide-react';
import { useT } from '@/lib/i18n/client';
import { COMPARE_MAX, toggleSelection } from '@/lib/domain/discover-view';

type Ctx = { selected: string[]; toggle: (id: string) => void; clear: () => void };
const SelCtx = createContext<Ctx | null>(null);
const FORM_ID = 'compare-pick';

/**
 * Marcar 2 o 3 atletas en Discover y abrir la comparación que ya existe (/app/recruit/compare).
 * Las casillas pertenecen a un formulario GET (ids=…&ids=…), el formato que ya acepta la página de comparar.
 */
export function CompareSelection({ org, action = '/app/recruit/compare', children }: { org?: string | null; action?: string; children: ReactNode }) {
  const tx = useT();
  const [selected, setSelected] = useState<string[]>([]);
  const n = selected.length;
  return (
    <SelCtx.Provider value={{ selected, toggle: (id) => setSelected((s) => toggleSelection(s, id)), clear: () => setSelected([]) }}>
      <form id={FORM_ID} method="get" action={action} className="contents">
        {org && <input type="hidden" name="org" value={org} />}
      </form>
      {children}
      <div className={n ? 'sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mt-4 flex justify-center md:bottom-4' : 'sr-only'} aria-live="polite">
        <div className="flex items-center gap-3 rounded-full border border-line-strong bg-night py-1.5 pl-4 pr-1.5 text-sm text-white shadow-[var(--shadow-elevated)]">
          <span className="tabular-nums">{n ? `${n} ${tx('de')} ${COMPARE_MAX} ${tx('para comparar')}` : tx('Marca 2 o 3 atletas para compararlos')}</span>
          {n > 0 && (
            <button type="button" onClick={() => setSelected([])} className="grid h-9 w-9 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white" aria-label={tx('Quitar la selección')}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
          {n > 0 && (
            <button form={FORM_ID} disabled={n < 2} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-lime px-4 text-xs font-bold text-night disabled:cursor-not-allowed disabled:opacity-60">
              <GitCompareArrows className="h-4 w-4" aria-hidden />{n < 2 ? tx('Elige uno más') : tx('Comparar')}
            </button>
          )}
        </div>
      </div>
    </SelCtx.Provider>
  );
}

/** Casilla «Comparar» de una fila o tarjeta. Con 3 marcados, el resto se desactiva (y lo dice). */
export function CompareCheckbox({ id, name, withText = false }: { id: string; name: string; withText?: boolean }) {
  const tx = useT();
  const ctx = useContext(SelCtx);
  if (!ctx) return null;
  const checked = ctx.selected.includes(id);
  const full = !checked && ctx.selected.length >= COMPARE_MAX;
  return (
    <label className={`inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-2 text-xs font-semibold ${full ? 'cursor-not-allowed text-faint' : 'text-paper'}`}
      title={full ? tx('Máximo 3 atletas para comparar') : undefined}>
      <input type="checkbox" name="ids" value={id} form={FORM_ID} checked={checked} disabled={full} onChange={() => ctx.toggle(id)}
        className="h-4 w-4 accent-[var(--color-brass)]" aria-label={withText ? undefined : `${tx('Comparar')} ${name}`} />
      {withText && <span>{tx('Comparar')}<span className="sr-only"> {name}</span></span>}
    </label>
  );
}
