import Link from 'next/link';
import { feetInches, formatHeight } from '@/lib/i18n/format';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import type { Division } from '@/lib/types';
import { SPORT_TONE_CLASS, sportTone } from '@/lib/domain/sport-tone';
import { makeT } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

export interface DirectoryRow {
  user_id: string;
  display_name: string | null;
  country: string | null;
  headline: string | null;
  sport_id: string | null;
  primary_position_id: number | null;
  graduation_year: number | null;
  height_cm: number | null;
  current_team: string | null;
  competitive_level: string | null;
  target_divisions: Division[];
  open_to_opportunities: boolean;
  has_video: boolean;
  // Búsqueda de talento (opcionales: otras pantallas no las piden).
  nationality?: string | null;
  weight_kg?: number | null;
  dominant_side?: string | null;
  league?: string | null;
  years_experience?: number | null;
  english_level?: string | null;
  has_verified_stats?: boolean;
}

export const flag = (cc: string | null) =>
  cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '';

/** Nombre del país en el idioma de la pantalla (sin banderas emoji: Windows las pinta como letras «ES»). */
export function regionName(cc: string, locale: Locale = 'es'): string {
  if (!/^[A-Z]{2}$/.test(cc)) return cc;
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(cc) ?? cc; } catch { return cc; }
}

export function AthleteCard({ a, positionName, sportName, footer, locale = 'es', href }: { a: DirectoryRow; positionName?: string; sportName?: string; footer?: ReactNode; locale?: Locale; href?: string }) {
  const tx = makeT(locale);
  const initials = (a.display_name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const tone = SPORT_TONE_CLASS[sportTone(a.sport_id ?? sportName ?? '')];
  const target = a.target_divisions?.[0];
  return (
    // Sin overflow-hidden en la tarjeta: los menús del pie (p. ej. «+ Shortlist») no se recortan.
    <article className="group flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-elevated)]">
      {/* Cabecera tipo cromo: color del deporte y pista de marca (sin foto del atleta por privacidad). */}
      <div className={`court-lines relative h-28 overflow-hidden rounded-t-[calc(var(--radius-card)-1px)] ${tone}`}>
        <div className="absolute inset-0 bg-gradient-to-t from-night/60 to-transparent" aria-hidden />
        <span className="absolute left-4 top-3 rounded-md bg-white/20 px-2 py-1 text-xs font-semibold text-white backdrop-blur">{sportName ?? tx('Deporte')}</span>
        {a.country && (
          <span className="absolute right-3 top-3 rounded-md bg-white/20 px-2 py-1 text-xs font-semibold text-white backdrop-blur" title={regionName(a.country, locale)}>
            <span aria-hidden>{a.country}</span><span className="sr-only">{regionName(a.country, locale)}</span>
          </span>
        )}
        {a.graduation_year && <span className="absolute -bottom-3 right-3 font-display text-7xl font-bold leading-none text-white/25 transition-transform duration-500 group-hover:-translate-y-1" aria-hidden>{String(a.graduation_year).slice(2)}</span>}
      </div>
      <div className="flex flex-1 flex-col px-5 pb-5">
        <span className="relative -mt-7 mb-3 grid h-14 w-14 place-items-center rounded-2xl border-4 border-surface bg-night font-display text-lg font-bold text-lime shadow-md" aria-hidden>{initials}</span>
        <Link href={href ?? `/athletes/${a.user_id}`} className="block truncate font-display text-2xl font-bold uppercase leading-none text-paper hover:text-brass">
          {a.display_name ?? tx('Atleta')}
        </Link>
        <p className="mt-1 truncate text-sm text-muted">{[positionName, a.current_team ?? a.competitive_level].filter(Boolean).join(' · ') || tx('Perfil en construcción')}</p>
        {a.headline && <p className="mt-2 line-clamp-2 text-sm text-muted">{a.headline}</p>}
        <dl className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line py-3 text-center">
          <div><dt className="text-xs text-faint">{tx('Altura')}</dt><dd className="font-display text-xl font-bold tabular-nums text-paper">{(locale === 'en' && a.height_cm ? feetInches(a.height_cm) : formatHeight(a.height_cm, locale)) ?? '—'}</dd></div>
          <div><dt className="text-xs text-faint">{tx('Promoción')}</dt><dd className="font-display text-xl font-bold tabular-nums text-paper">{a.graduation_year ?? '—'}</dd></div>
          <div><dt className="text-xs text-faint">{tx('Objetivo')}</dt><dd className="truncate font-display text-xl font-bold text-paper">{target ? DIVISION_LABEL[target] : '—'}</dd></div>
        </dl>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {a.has_verified_stats && <Badge tone="ok">✓ {tx('Stats validadas')}</Badge>}
          {a.has_video && <Badge tone="brass">▶ {tx('Vídeo')}</Badge>}
          {a.open_to_opportunities && <Badge tone="ok">{tx('Abierto/a a ofertas')}</Badge>}
        </div>
        {footer && <div className="mt-auto pt-4">{footer}</div>}
      </div>
    </article>
  );
}
