import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const variantClass: Record<Variant, string> = {
  primary: 'btn-shine bg-brass font-bold text-ink shadow-[var(--shadow-gold)] hover:bg-brass-soft disabled:bg-brass-deep disabled:text-ink/70',
  secondary: 'border border-line-strong bg-surface/60 text-paper backdrop-blur-sm hover:border-brass/50 hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface hover:text-paper',
  danger: 'border border-danger/40 text-danger hover:bg-danger/10',
};
const base =
  'inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 hover:scale-[1.02] active:scale-[0.97] disabled:cursor-not-allowed disabled:hover:scale-100';

type Size = 'sm' | 'md';
/** sm: acciones dentro de listas y tarjetas (mín. 36 px de alto); md: acción principal (mín. 44 px, táctil). */
const sizeClass: Record<Size, string> = {
  sm: 'min-h-9 rounded-full px-3.5 py-1.5 text-xs',
  md: 'min-h-11 rounded-full px-5 py-2.5 text-sm',
};

/** Clase única de botón para formularios de servidor y enlaces: toda la app usa la misma línea visual. */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  return cx(base, variantClass[variant], sizeClass[size], className);
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant = 'primary', size = 'md', className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Card({ className, children, ...props }: ComponentProps<'section'>) {
  return (
    <section className={cx('rounded-[var(--radius-card)] bg-surface p-5 shadow-[0_1px_2px_rgb(15_26_20/0.04),0_10px_28px_-16px_rgb(15_26_20/0.18)] ring-1 ring-line/60 transition-colors duration-300 sm:p-6', className)} {...props}>
      {children}
    </section>
  );
}

export function CardTitle({ children, kicker, action }: { children: ReactNode; kicker?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        {kicker && <p className="kicker mb-2">{kicker}</p>}
        <h2 className="font-display text-[20px] font-bold uppercase leading-none text-paper sm:text-[22px]">{children}</h2>
      </div>
      {action && <div className="shrink-0 text-sm font-semibold">{action}</div>}
    </div>
  );
}

type Tone = 'neutral' | 'brass' | 'ok' | 'warn' | 'danger';
const toneClass: Record<Tone, string> = {
  neutral: 'border-line-strong text-muted',
  brass: 'border-brass/40 bg-brass/10 text-brass',
  ok: 'border-ok/30 bg-ok/10 text-ok',
  warn: 'border-warn/40 bg-warn/10 text-warn',
  danger: 'border-danger/40 bg-danger/10 text-danger',
};
/** Etiqueta de estado única. `dot`: punto de color delante (estados de proceso, verificación…). */
export function Badge({ tone = 'neutral', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold', toneClass[tone], className)}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const STADIUM_PHOTOS = ['/media/club-training-sm.webp', '/media/hero-athletes-sm.webp', '/media/university-campus-sm.webp', '/media/arena-bg-sm.webp', '/media/agent-workspace-sm.webp'];

/** Foto de la banda «Estadio» estable por pantalla (misma pantalla, misma foto). */
export function stadiumPhoto(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return STADIUM_PHOTOS[h % STADIUM_PHOTOS.length];
}

/**
 * Cabecera de pantalla v7 «Estadio»: banda verde con foto, etiqueta flúor y titular de marcador.
 * `size="compact"` (por defecto) para pantallas internas: título, contexto y una acción principal sin comerse la pantalla.
 * `size="hero"` solo para inicios y portadas de rol. `meta`: una línea corta de contexto (fecha, organización…).
 */
export function PageHeader({ kicker, title, description, action, photo, meta, size = 'compact' }: { kicker?: string; title: ReactNode; description?: ReactNode; action?: ReactNode; photo?: string; meta?: ReactNode; size?: 'compact' | 'hero' }) {
  const seed = `${kicker ?? ''}${typeof title === 'string' ? title : ''}`;
  const hero = size === 'hero';
  return (
    <header
      className={cx('stadium page-enter flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', hero ? 'mb-7 px-6 py-7 sm:px-10 sm:py-10' : 'mb-6 px-5 py-5 sm:px-8 sm:py-6')}
      style={{ ['--stadium-photo' as string]: `url(${photo ?? stadiumPhoto(seed)})` }}
    >
      <div className="min-w-0 max-w-4xl">
        {kicker && <p className={cx('stadium-tag', hero ? 'mb-4' : 'mb-3')}>{kicker}</p>}
        <h1 className={cx('font-display leading-[0.95] text-white', hero ? 'text-[2.4rem] sm:text-[3rem] lg:text-[3.6rem]' : 'text-[1.7rem] sm:text-[2.1rem] lg:text-[2.4rem]')}>{title}</h1>
        {description && <p className={cx('mt-2.5 max-w-2xl leading-relaxed text-muted', hero ? 'text-base sm:text-lg' : 'text-sm sm:text-[15px]')}>{description}</p>}
        {meta && <p className="mt-2 text-xs text-faint">{meta}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}

/**
 * KPI único de la app: etiqueta corta, cifra de marcador y una nota de contexto. Va siempre dentro de <StatGrid>
 * (lista de definiciones). `href`: la cifra lleva a donde se resuelve. `tone="accent"`: bloque verde con cifra flúor (lo que pide acción o la cifra principal).
 */
export function Stat({ label, value, hint, tone = 'default', href, index, valueAttrs }: { label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: 'default' | 'accent' | 'danger' | 'warn'; href?: string; index?: number; valueAttrs?: Record<`data-${string}`, string> }) {
  const accent = tone === 'accent';
  const body = (
    <>
      <dt className={cx('flex flex-wrap items-center gap-x-2 text-[11px] font-bold uppercase tracking-[0.12em] text-muted')}>
        {index != null && <span aria-hidden className="tabular-nums text-brass">{String(index).padStart(2, '0')}</span>}
        {label}
      </dt>
      <dd {...valueAttrs} className={cx('mt-2.5 break-words font-display text-[2rem] leading-none tabular-nums sm:text-[2.5rem]', accent ? 'text-lime' : tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-paper')}>{value}</dd>
      {hint && <dd className="mt-1.5 text-xs leading-snug text-faint">{hint}</dd>}
    </>
  );
  const shell = cx(
    'group block min-w-0 rounded-[var(--radius-card)] px-4 py-4 sm:px-5 sm:py-5',
    accent ? 'night-scope bg-night shadow-[var(--shadow-gold)]' : 'bg-surface ring-1 ring-line/70 shadow-[0_1px_2px_rgb(15_26_20/0.04)]',
  );
  return href
    ? <div className="min-w-0"><Link href={href} className={cx(shell, 'transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-elevated)]')}>{body}</Link></div>
    : <div className={shell}>{body}</div>;
}

/** Rejilla de KPIs: 2 columnas en móvil y las que pidas en escritorio. */
export function StatGrid({ children, cols = 4, className, label }: { children: ReactNode; cols?: 2 | 3 | 4 | 5; className?: string; label?: string }) {
  const c = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4', 5: 'sm:grid-cols-3 lg:grid-cols-5' }[cols];
  return <dl aria-label={label} className={cx('stagger grid grid-cols-2 gap-3', c, className)}>{children}</dl>;
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-paper">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-faint">{hint}</p>}
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}

export const inputClass =
  'w-full rounded-xl border border-line-strong bg-ink/60 px-3 py-2.5 text-sm text-paper placeholder:text-faint transition-all duration-200 hover:border-faint focus:border-brass/60 focus:outline-none focus:ring-2 focus:ring-brass/20';

/**
 * Estado vacío «Estadio»: dorsal flúor sobre franja verde con foto, titular de marcador, una explicación corta y
 * el siguiente paso (`action`). Compacto para no competir con la cabecera de la pantalla.
 */
export function EmptyState({ title, children, action, photo, icon }: { title: string; children?: ReactNode; action?: ReactNode; photo?: string; icon?: ReactNode }) {
  return (
    <div className="page-enter overflow-hidden rounded-[var(--radius-card)] bg-surface text-center shadow-[0_1px_2px_rgb(15_26_20/0.04)] ring-1 ring-line/70">
      <div className="stadium flex h-16 items-center justify-center !rounded-none" style={{ ['--stadium-photo' as string]: `url(${photo ?? stadiumPhoto(title)})` }} aria-hidden>
        {icon ? <span className="flex h-9 w-9 -skew-x-[10deg] items-center justify-center bg-lime text-night [&_svg]:h-5 [&_svg]:w-5 [&_svg]:skew-x-[10deg]">{icon}</span> : <span className="block h-3.5 w-11 -skew-x-12 bg-lime" />}
      </div>
      <div className="flex flex-col items-center px-6 pb-8 pt-6">
        <p className="font-display text-[20px] font-bold uppercase leading-none text-paper sm:text-[22px]">{title}</p>
        {children && <div className="mt-2.5 max-w-md text-sm leading-relaxed text-muted">{children}</div>}
        {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

export function Notice({ tone = 'brass', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('rounded-xl border px-4 py-3 text-sm leading-relaxed', toneClass[tone], tone === 'neutral' && 'bg-surface')}>{children}</div>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-muted">
        <span>{label}</span>
        <span className="tabular-nums text-paper">{v}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full bg-brass transition-[width] duration-500" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export { cx };
