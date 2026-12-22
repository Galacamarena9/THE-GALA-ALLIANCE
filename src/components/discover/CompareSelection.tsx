'use client';

import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { GitCompareArrows, X } from 'lucide-react';
import { useT } from '@/lib/i18n/client';
import { COMPARE_MAX, toggleSelection, type PickedAthlete } from '@/lib/domain/discover-view';

type Ctx = { selected: PickedAthlete[]; toggle: (p: PickedAthlete) => void };
const SelCtx = createContext<Ctx | null>(null);
const FORM_ID = 'compare-pick';

/**
 * Marcar 2 o 3 atletas en Discover y abrir la comparación que ya existe (/app/recruit/compare).
 * La selección vive aquí (id + nombre), no en las casillas: así sobrevive al cambio de página y se envía entera
 * (un `ids` oculto por atleta, el formato que ya acepta la página de comparar), aunque la casilla ya no esté en pantalla.
 * Quien la usa le pone `key={selectionScope(...)}`: al cambiar un filtro la selección se vacía.
 */
export function CompareSelection({ org, action = '/app/recruit/compare', children }: { org?: string | null; action?: string; children: ReactNode }) {
  const tx = useT();
  const [selected, setSelected] = useState<PickedAthlete[]>([]);
  const toggle = (p: PickedAthlete) => setSelected((s) => toggleSelection(s, p));
  const n = selected.length;
  // Al quitar un nombre desaparece el botón pulsado: el foco pasa al recuento, no al principio de la página.
  const status = useRef<HTMLSpanElement>(null);
  const change = (next: () => void) => { next(); status.current?.focus(); };
  return (
    <SelCtx.Provider value={{ selected, toggle }}>
      <form id={FORM_ID} method="get" action={action} className="contents">
        {org && <input type="hidden" name="org" value={org} />}
        {selected.map((p) => <input key={p.id} type="hidden" name="ids" value={p.id} />)}
      </form>
      {children}
      <div className={n ? 'sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mt-4 flex justify-center md:bottom-4' : 'sr-only'}>
        <div className="flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-line-strong bg-night py-1.5 pl-4 pr-1.5 text-sm text-white shadow-[var(--shadow-elevated)]">
          <span ref={status} tabIndex={-1} className="tabular-nums outline-none" aria-live="polite">{n ? `${n} ${tx('de')} ${COMPARE_MAX} ${tx('para comparar')}` : tx('Marca 2 o 3 atletas para compararlos')}</span>
          {n > 0 && (
            <ul className="flex min-w-0 flex-wrap gap-1.5" aria-label={tx('Atletas elegidos para comparar')}>
              {selected.map((p) => (
                <li key={p.id} className="inline-flex max-w-[11rem] items-center gap-0.5 rounded-full bg-white/10 py-0.5 pl-3 pr-0.5 text-xs font-semibold">
                  <span className="truncate">{p.name}</span>
                  <button type="button" onClick={() => change(() => toggle(p))} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
                    aria-label={`${tx('Quitar de la comparación')}: ${p.name}`}>
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {n > 0 && (
            <button type="button" onClick={() => change(() => setSelected([]))} className="min-h-9 rounded-full px-3 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white">
              {tx('Quitar la selección')}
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

/** Casilla «Comparar» de una fila o tarjeta. Con 3 marcados, el resto se desactiva (y lo dice). No se envía sola: manda la barra. */
export function CompareCheckbox({ id, name, withText = false }: { id: string; name: string; withText?: boolean }) {
  const tx = useT();
  const ctx = useContext(SelCtx);
  if (!ctx) return null;
  const checked = ctx.selected.some((p) => p.id === id);
  const full = !checked && ctx.selected.length >= COMPARE_MAX;
  return (
    <label className={`inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-2 text-xs font-semibold ${full ? 'cursor-not-allowed text-faint' : 'text-paper'}`}
      title={full ? tx('Máximo 3 atletas para comparar') : undefined}>
      <input type="checkbox" checked={checked} disabled={full} onChange={() => ctx.toggle({ id, name })}
        className="h-4 w-4 accent-[var(--color-brass)]" aria-label={withText ? undefined : `${tx('Comparar')} ${name}`} />
      {withText && <span>{tx('Comparar')}<span className="sr-only"> {name}</span></span>}
    </label>
  );
}
