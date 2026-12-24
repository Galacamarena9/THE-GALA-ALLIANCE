import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, LayoutGrid, Rows3, X } from 'lucide-react';
import { cx } from '@/components/ui';
import { evidenceScore, initials, type DiscoverView, type EvidenceSignal, type SortDir } from '@/lib/domain/discover-view';

type Tx = (s: string) => string;

/**
 * Piezas visuales del buscador (Discover) que comparten el staff y los agentes: secciones plegables del panel,
 * cabecera de resultados con contador grande, chips quitables, cambio Tabla/Tarjetas, monograma (sin fotos de caras),
 * medidor de respaldo y cabeceras ordenables. Sin datos ni consultas: todo llega ya filtrado por la RLS.
 */

/** Sección plegable del panel de filtros. Abierta por defecto; el número dice cuántos filtros hay activos dentro. */
export function FilterSection({ title, count = 0, tx, children }: { title: string; count?: number; tx: Tx; children: ReactNode }) {
  return (
    <details open className="group border-b border-line last:border-b-0">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13px] font-semibold text-paper hover:bg-surface-2/50 [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        {count > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brass px-1.5 text-[11px] font-bold tabular-nums text-ink">
            {count}<span className="sr-only"> {count === 1 ? tx('filtro activo') : tx('filtros activos')}</span>
          </span>
        )}
        <ChevronDown className="h-4 w-4 text-faint transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <fieldset className="space-y-3 px-4 pb-4">
        <legend className="sr-only">{title}</legend>
        {children}
      </fieldset>
    </details>
  );
}

/** Etiqueta de campo del panel (texto pequeño encima del control). */
export const fieldLabel = 'block text-xs font-medium text-muted';
/** Casilla del panel: fila táctil de 44 px. */
export function FilterCheck({ name, checked, children }: { name: string; checked: boolean; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg text-sm text-paper">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="h-4 w-4 shrink-0 accent-[var(--color-brass)]" />
      <span>{children}</span>
    </label>
  );
}

/** Cabecera de resultados: total grande (cifras tabulares), orden y cambio Tabla/Tarjetas. */
export function ResultsHeader({ tx, total, noun, sort, view, viewHref, extra }: {
  tx: Tx; total: number | null; noun: string; sort?: ReactNode; view: DiscoverView; viewHref: (v: DiscoverView) => string; extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-line pb-3">
      <div aria-live="polite" aria-atomic="true">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{tx('Resultados')}</p>
        <h2 id="discover-results" className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-4xl font-bold leading-none tabular-nums text-paper">{total ?? '—'}</span>
          <span className="text-sm text-muted">{noun}</span>
        </h2>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {sort}
        {extra}
        <nav aria-label={tx('Vista de resultados')} className="inline-flex rounded-full border border-line bg-surface p-0.5">
          {(['table', 'cards'] as const).map((v) => (
            <Link key={v} href={viewHref(v)} aria-current={view === v ? 'true' : undefined} scroll={false}
              className={cx('inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors',
                view === v ? 'bg-night text-lime' : 'text-muted hover:text-paper')}>
              {v === 'table' ? <Rows3 className="h-3.5 w-3.5" aria-hidden /> : <LayoutGrid className="h-3.5 w-3.5" aria-hidden />}
              {v === 'table' ? tx('Tabla') : tx('Tarjetas')}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

/** Chips de filtros activos (cada uno se quita con su ✕) y «Borrar todo». */
export function ActiveChips({ tx, chips, clearHref }: { tx: Tx; chips: { key: string; label: string; href: string }[]; clearHref: string }) {
  if (!chips.length) return null;
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label={tx('Filtros activos')}>
      {chips.map((c) => (
        <li key={c.key}>
          <Link href={c.href} aria-label={`${tx('Quitar filtro')} ${c.label}`}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-brass/30 bg-brass/[0.06] pl-3 pr-2 text-xs font-medium text-paper transition-colors hover:border-brass hover:bg-brass/10">
            {c.label}<X className="h-3.5 w-3.5 text-brass" aria-hidden />
          </Link>
        </li>
      ))}
      <li><Link href={clearHref} className="inline-flex min-h-8 items-center px-2 text-xs font-semibold text-brass underline-offset-4 hover:underline">{tx('Borrar todo')}</Link></li>
    </ul>
  );
}

/** Monograma con iniciales: nunca foto de la cara en el buscador. */
export function Monogram({ name, size = 'md', className }: { name: string | null | undefined; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span aria-hidden className={cx('grid shrink-0 select-none place-items-center rounded-lg bg-night font-display font-bold tracking-wide text-lime',
      size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-11 w-11 text-sm', className)}>
      {initials(name)}
    </span>
  );
}

/**
 * Respaldo del perfil: una barra por pieza (estadísticas, académico, vídeo). Relleno = validado/visible,
 * medio = solo declarado, contorno = no visible. Siempre acompañado del texto (título y lector de pantalla).
 */
export function EvidenceMeter({ tx, signals }: { tx: Tx; signals: EvidenceSignal[] }) {
  if (!signals.length) return <span className="text-faint">—</span>;
  const { verified, total } = evidenceScore(signals);
  const text = signals.map((s) => tx(s.label)).join(' · ');
  return (
    <span className="inline-flex items-center gap-2" title={text}>
      <span className="flex items-end gap-[3px]" aria-hidden>
        {signals.map((s) => (
          <span key={s.key} className={cx('h-4 w-[7px] rounded-[2px]',
            s.state === 'verified' ? 'bg-ok' : s.state === 'declared' ? 'border border-ok bg-ok/30' : 'border border-line-strong bg-transparent')} />
        ))}
      </span>
      <span className="text-xs font-semibold tabular-nums text-paper" aria-hidden>{verified}/{total}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}

/** Cabecera de columna: enlace que ordena (con aria-sort en el <th>) o texto si no hay un orden real en el servidor. */
export function SortHeader({ label, sortable, active, dir, href, tx }: { label: string; sortable: boolean; active: boolean; dir?: SortDir; href: string; tx: Tx }) {
  if (!sortable) return <>{label}</>;
  const Icon = !active ? ArrowUpDown : dir === 'ascending' ? ArrowUp : ArrowDown;
  return (
    <Link href={href} scroll={false} className={cx('inline-flex items-center gap-1 rounded hover:text-paper', active ? 'text-paper' : '')}
      aria-label={active ? `${label}: ${tx('ordenado')}. ${tx('Quitar orden')}` : `${tx('Ordenar por')} ${label}`}>
      {label}<Icon className={cx('h-3.5 w-3.5', active ? 'text-brass' : 'text-faint')} aria-hidden />
    </Link>
  );
}

/** Clases comunes de la tabla densa (cabecera fija y primeras columnas fijas al desplazar en horizontal). */
export const table = {
  wrap: 'relative overflow-auto rounded-[var(--radius-card)] border border-line bg-surface lg:max-h-[calc(100dvh-13rem)]',
  table: 'w-full border-separate border-spacing-0 text-left text-[13px]',
  /** Cabecera fija arriba; las de las columnas fijas llevan además `left-*` y z-20 (th + stickyTh). */
  th: 'sticky top-0 whitespace-nowrap border-b border-line bg-surface-2 px-3 py-2.5 text-xs font-semibold text-muted',
  thZ: 'z-10',
  stickyTh: 'z-20',
  td: 'whitespace-nowrap border-b border-line px-3 py-2.5 align-middle tabular-nums',
  row: 'group/row transition-colors hover:bg-surface-2/60',
  /** Celda fija a la izquierda (añadir `left-*`): fondo opaco para que no se transparente lo que pasa por debajo. */
  stickyTd: 'sticky z-[5] bg-surface group-hover/row:bg-[color-mix(in_srgb,var(--color-surface-2)_60%,var(--color-surface))]',
};

/** Etiquetas cortas de división objetivo (D1, D2, NAIA…). */
export function DivisionTags({ divisions, label }: { divisions: readonly string[] | null | undefined; label: (d: string) => string }) {
  if (!divisions?.length) return <span className="text-faint">—</span>;
  return (
    <span className="flex gap-1">
      {divisions.slice(0, 3).map((d) => <span key={d} className="rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] font-semibold text-paper">{label(d)}</span>)}
      {divisions.length > 3 && <span className="text-[11px] text-faint">+{divisions.length - 3}</span>}
    </span>
  );
}
