import { Award, Crown, Flag, GraduationCap, Medal, Shirt, Star, Trophy } from 'lucide-react';
import type { Locale } from '@/lib/i18n/locale';
import { makeT, type T } from '@/lib/i18n/t';
import { ACHIEVEMENT_KIND_LABEL, ACHIEVEMENT_LEVEL_LABEL } from '@/lib/domain/passport';
import type { TimelineItem, TimelineStop } from '@/lib/domain/passport-view';
import { ProvBadge } from './ProvBadge';

const ACH_ICON: Record<string, typeof Trophy> = { championship: Trophy, national_team: Flag, award: Award, recognition: Star, ranking: Medal, captaincy: Crown, academic: GraduationCap, other: Star };
type Achievement = Extract<TimelineItem, { kind: 'achievement' }>;
type Team = Extract<TimelineItem, { kind: 'team' }>;

/** Tipo y nivel de un logro, en el idioma de la ficha. */
export function achievementMeta(kind: string | null | undefined, level: string | null | undefined, tx: T) {
  const k = ACHIEVEMENT_KIND_LABEL[(kind ?? 'other') as keyof typeof ACHIEVEMENT_KIND_LABEL] ?? ACHIEVEMENT_KIND_LABEL.other;
  const l = level ? ACHIEVEMENT_LEVEL_LABEL[level as keyof typeof ACHIEVEMENT_LEVEL_LABEL] : null;
  return [tx(k), l && tx(l)].filter(Boolean).join(', ');
}

/** Tarjeta de un logro con su etiqueta de origen. */
export function AchievementCard({ a, badgeId, showYear = false, detail = false, locale = 'es' }: {
  a: Pick<Achievement, 'title' | 'achKind' | 'level' | 'source' | 'createdAt' | 'year'>;
  badgeId: string;
  /** Fuera de la trayectoria (estudios) el año no lo da la columna: se muestra en la tarjeta. */
  showYear?: boolean;
  /** Fecha visible en la etiqueta de origen (ver showProvenanceDetail). */
  detail?: boolean;
  locale?: Locale;
}) {
  const tx = makeT(locale);
  const Icon = ACH_ICON[a.achKind] ?? Star;
  const meta = [achievementMeta(a.achKind, a.level, tx), showYear && a.year ? String(a.year) : null].filter(Boolean).join(', ');
  return (
    <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-brass"><Icon className="h-5 w-5" aria-hidden /></span>
      <span className="min-w-0">
        <span className="block font-semibold text-paper [overflow-wrap:anywhere]">{a.title}</span>
        <span className="mt-0.5 block text-xs text-muted">{meta}</span>
        <span className="mt-2 block"><ProvBadge id={badgeId} about={a.title} source={a.source} date={a.createdAt} detail={detail} locale={locale} /></span>
      </span>
    </div>
  );
}

/**
 * Trayectoria del Passport (ficha dic-2026): equipos y logros deportivos colocados por año. En móvil va en vertical;
 * en escritorio, en horizontal con desplazamiento. Cada pieza lleva su etiqueta de origen (los equipos siempre son
 * «declarado por el atleta»: la tabla de trayectoria aún no guarda quién lo confirma).
 */
export function CareerTimeline({ stops, undated, countryName, detail = false, locale = 'es' }: {
  stops: TimelineStop[];
  undated: Achievement[];
  countryName: (code: string) => string;
  detail?: boolean;
  locale?: Locale;
}) {
  const tx = makeT(locale);
  const en = locale === 'en';
  const seasons = (t: Team) => {
    if (!t.from) return null;
    if (!t.to) return en ? `Since ${t.from}` : `Desde ${t.from}`;
    return en ? `${t.from} to ${t.to}` : `De ${t.from} a ${t.to}`;
  };

  return (
    <div>
      <ol className="lg:flex lg:overflow-x-auto lg:pb-3">
        {stops.map((stop, i) => {
          const last = i === stops.length - 1;
          const hasCurrent = stop.items.some((x) => x.kind === 'team' && x.current);
          return (
            <li key={stop.year ?? 'actual'} className="relative pb-8 pl-9 last:pb-0 lg:w-72 lg:shrink-0 lg:pb-0 lg:pl-0 lg:pr-5 lg:pt-10">
              {/* Raíl: vertical en móvil, horizontal en escritorio. */}
              {!last && <span aria-hidden className="absolute bottom-0 left-[7px] top-5 w-px bg-line-strong lg:left-5 lg:right-0 lg:top-[7px] lg:bottom-auto lg:h-px lg:w-auto" />}
              <span aria-hidden className={`absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-2 border-brass lg:top-0 ${hasCurrent ? 'bg-brass' : 'bg-ink'}`} />
              <p className="font-display text-3xl leading-none tabular-nums text-paper">{stop.year ?? tx('Actual')}</p>
              <ul className="mt-3 space-y-3">
                {stop.items.map((item) => (
                  <li key={`${item.kind}-${item.id}`}>
                    {item.kind === 'team' ? (
                      <div className={`rounded-2xl border bg-surface p-4 ${item.current ? 'border-brass' : 'border-line'}`}>
                        <p className="flex items-center gap-2 text-xs font-semibold text-muted">
                          <Shirt className="h-3.5 w-3.5" aria-hidden />{item.current ? tx('Equipo actual') : tx('Equipo')}
                        </p>
                        <p className="mt-1 font-semibold text-paper [overflow-wrap:anywhere]">{item.title}</p>
                        {(item.league || item.country) && <p className="text-sm text-muted">{[item.league, item.country && countryName(item.country)].filter(Boolean).join(', ')}</p>}
                        {(seasons(item) || item.role) && <p className="text-sm text-muted">{[seasons(item), item.role].filter(Boolean).join(' | ')}</p>}
                        <span className="mt-3 block"><ProvBadge id={`tl-${item.id}`} source={item.source} date={item.createdAt} detail={detail} locale={locale} /></span>
                      </div>
                    ) : <AchievementCard a={item} badgeId={`tl-${item.id}`} detail={detail} locale={locale} />}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      {undated.length > 0 && (
        <div className="mt-8">
          <h3 className="text-sm font-semibold text-paper">{tx('Logros sin año indicado')}</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {undated.map((a) => <li key={a.id}><AchievementCard a={a} badgeId={`tu-${a.id}`} detail={detail} locale={locale} /></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
