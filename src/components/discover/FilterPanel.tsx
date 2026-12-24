'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useT } from '@/lib/i18n/client';

/**
 * Panel de filtros del buscador (Discover). Escritorio: columna fija a la izquierda que se desplaza sola.
 * Móvil: botón «Filtros (n)» que abre una hoja (diálogo nativo: fondo inerte, Escape cierra y el foco vuelve al botón).
 * El formulario vive en un solo sitio a la vez (columna o hoja), así nunca hay dos formularios con los mismos ids.
 */
export function FilterPanel({ count, children }: { count: number; children: ReactNode }) {
  const tx = useT();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    if (!open) return;
    // Con la hoja abierta, la página de detrás no se desplaza (en el móvil el gesto movía los resultados).
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = prev; };
  }, [open]);
  // Si la ventana pasa a escritorio con la hoja abierta, el formulario vuelve a la columna.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => { if (mq.matches) setOpen(false); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const onDialogClick = (e: MouseEvent<HTMLDialogElement>) => {
    // Clic en el fondo o en un enlace (p. ej. «Borrar todo»): se cierra la hoja.
    if (e.target === dialog.current || (e.target as HTMLElement).closest('a[href]')) setOpen(false);
  };

  return (
    <>
      <div className="lg:hidden">
        <button ref={trigger} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-paper shadow-sm hover:border-brass/60">
          <SlidersHorizontal className="h-4 w-4 text-brass" aria-hidden />
          {tx('Filtros')}
          {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brass px-1.5 text-[11px] font-bold tabular-nums text-ink">{count}<span className="sr-only"> {tx('activos')}</span></span>}
        </button>
      </div>

      <aside aria-label={tx('Filtros')} className="hidden lg:block">
        <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-[var(--radius-card)] border border-line bg-surface shadow-[0_1px_2px_rgb(15_26_20/0.04)]">
          {!open && children}
        </div>
      </aside>

      <dialog ref={dialog} onClose={() => { setOpen(false); trigger.current?.focus(); }} onClick={onDialogClick} aria-label={tx('Filtros')}
        className="mx-0 mb-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-surface p-0 text-paper backdrop:bg-black/55 sm:mx-auto sm:max-w-lg">
        {open && (
          <>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
              <p className="font-display text-lg font-bold uppercase leading-none text-paper">{tx('Filtros')}</p>
              <button type="button" onClick={() => setOpen(false)} className="grid h-11 w-11 place-items-center rounded-full border border-line text-paper hover:border-brass" aria-label={tx('Cerrar filtros')}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {children}
          </>
        )}
      </dialog>
    </>
  );
}
