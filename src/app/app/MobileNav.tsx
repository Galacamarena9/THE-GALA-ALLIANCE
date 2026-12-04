'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { flattenMode, type NavMode } from '@/lib/domain/navigation';
import { NavIcon } from '@/components/NavIcon';
import { cx } from '@/components/ui';
import { Sidebar, useActiveHref } from './Sidebar';

const TAB = 'flex min-h-[56px] flex-col items-center justify-center gap-0.5 py-1.5 text-xs leading-tight transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2';
const PILL = 'flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200';

/** Móvil: barra inferior tipo app (como LinkedIn) + menú completo en panel lateral. */
export function MobileNav({ mode }: { mode: NavMode }) {
  const tabs = mode.tabs.slice(0, 4);
  const items = flattenMode(mode);
  const activeHref = useActiveHref(items);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <div className="md:hidden">
      <nav aria-label="Accesos rápidos" className="night-scope fixed inset-x-0 bottom-0 z-40 border-t border-line bg-night/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <ul className="grid grid-cols-5">
          {tabs.map((t) => {
            // Activa si la página actual es la pestaña o una de sus vistas contextuales.
            const top = mode.primary.find((p) => p.href === t.href);
            const active = activeHref === t.href || !!top?.children?.some((c) => c.href === activeHref);
            return (
              <li key={t.href}>
                <Link href={t.href} className={cx(TAB, active ? 'font-bold text-lime' : 'text-muted')} aria-current={active ? 'page' : undefined}>
                  <span className={cx(PILL, active ? 'bg-lime text-night' : '')}><NavIcon name={t.icon} className="h-5 w-5" /></span>
                  <span className="max-w-full truncate px-1">{t.label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="mobile-sidebar" className={cx(TAB, 'w-full text-muted')}>
              <span className={PILL}><Menu className="h-5 w-5" aria-hidden strokeWidth={1.8} /></span>
              Menú
            </button>
          </li>
        </ul>
      </nav>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Todas las funciones">
          <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-label="Cerrar menú" onClick={() => setOpen(false)} />
          <div id="mobile-sidebar" className="night-scope drawer-in absolute inset-y-0 left-0 w-[86%] max-w-sm overflow-y-auto bg-night p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="mb-5 flex items-center justify-between border-b border-line pb-4">
              <p className="font-display text-xl text-paper">{mode.label}</p>
              <button onClick={() => setOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-surface" aria-label="Cerrar"><X className="h-5 w-5" /></button>
            </div>
            <Sidebar mode={mode} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
