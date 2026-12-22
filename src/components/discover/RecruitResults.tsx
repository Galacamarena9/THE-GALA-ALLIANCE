import Link from 'next/link';
import { formatHeight } from '@/lib/i18n/format';
import { dateLocale, type T } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';
import type { Division } from '@/lib/types';
import type { DiscoverRow } from '@/lib/data/recruit';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import { ENGLISH_LABEL as LEVEL_LABEL } from '@/lib/domain/talent-search';
import { ncaaWindow } from '@/lib/domain/ncaa';
import { RECRUIT_COLUMN_SORTS, columnSort, evidenceSignals, fitCell, type DiscoverView } from '@/lib/domain/discover-view';
import { AthleteCard } from '@/components/AthleteCard';
import { Badge, cx } from '@/components/ui';
import { AddToShortlist } from '@/components/recruit/RecruitForms';
import { QuickViewButton, QuickViewProvider, ScrollMemory } from '@/components/recruit/QuickView';
import { addCandidate } from '@/app/actions/recruit';
import { CompareCheckbox, CompareSelection } from './CompareSelection';
import { DivisionTags, EvidenceMeter, Monogram, SortHeader, table } from './parts';

export const shortDivision = (d: string) => (DIVISION_LABEL[d as Division] ?? d).replace(/^NCAA /, '').replace(/ \(JUCO\)$/, '');

/**
 * Resultados del buscador del staff (universidad, college, club, academia): tabla densa estilo scouting o tarjetas.
 * Cada columna sale de un dato que la base de datos ya ha filtrado por la privacidad del atleta: lo oculto llega
 * NULL y se muestra «—». La comparación reutiliza /app/recruit/compare (2 o 3 atletas).
 */
export function RecruitResults({ tx, locale, rows, view, posName, sportName, countryName, org, lists, members, need, isCollege, division, sort, sortHref, scrollKey, selectionKey = '', compareAction, now = new Date() }: {
  tx: T; locale: Locale; rows: DiscoverRow[]; view: DiscoverView;
  posName: (id: number | null) => string | undefined; sportName: (id: string | null) => string | undefined; countryName: (cc: string) => string | undefined;
  org: { id: string; pipeline: boolean; tasks: boolean }; lists: { id: string; name: string }[]; members: { id: string; name: string }[];
  need: boolean; isCollege: boolean; division: Division | null; sort: string; sortHref: (next: string) => string; scrollKey: string;
  /** selectionScope() de la búsqueda: si cambia (otro filtro), la selección de «Comparar» se vacía. */
  selectionKey?: string; compareAction?: string; now?: Date;
}) {
  const fmtDay = new Intl.DateTimeFormat(dateLocale(locale), { day: 'numeric', month: 'short', year: 'numeric' });
  const meta = (r: DiscoverRow) => [posName(r.primary_position_id), r.graduation_year && `${tx('Promoción')} ${r.graduation_year}`, r.country].filter(Boolean).join(' · ');
  // Sin promoción no se puede calcular la fecha NCAA: se dice, en tono neutro (nunca «disponible» por defecto).
  const ncaa = (r: DiscoverRow): { tone: 'ok' | 'warn' | 'muted'; text: string } => {
    if (r.graduation_year == null) return { tone: 'muted', text: tx('Sin promoción indicada') };
    const w = ncaaWindow(r.graduation_year, division, r.sport_id, now);
    return w.open || !w.opensOn ? { tone: 'ok', text: tx('Contacto disponible') } : { tone: 'warn', text: `${tx('Contacto desde')} ${fmtDay.format(new Date(`${w.opensOn}T12:00:00Z`))}` };
  };
  const col = (c: string) => {
    const s = columnSort(c, sort, RECRUIT_COLUMN_SORTS);
    return { ...s, dir: RECRUIT_COLUMN_SORTS[c]?.dir, href: sortHref(s.next) };
  };
  const grad = col('grad');
  const fit = col('fit');
  const th = (extra?: string) => cx(table.th, table.thZ, extra);

  return (
    <QuickViewProvider org={org.id} lists={lists} members={org.tasks ? members : []} rows={rows.map((r) => ({
      user_id: r.user_id, display_name: r.display_name, avatar_url: null, height_cm: r.height_cm, has_video: r.has_video, verified_stats: r.verified_stats, fit: r.fit, meta: meta(r),
    }))}>
      <ScrollMemory storageKey={scrollKey} />
      <CompareSelection key={selectionKey} org={org.id} action={compareAction}>
        {view === 'table' ? (
          <div className={table.wrap} data-testid="discover-table">
            <table className={cx(table.table, 'min-w-[1040px]')}>
              <caption className="sr-only">{tx('Atletas que cumplen los filtros')}</caption>
              <thead>
                <tr>
                  <th scope="col" className={cx(table.th, table.stickyTh, 'left-0 w-12 px-2 text-center')}><span className="sr-only">{tx('Comparar')}</span></th>
                  <th scope="col" className={cx(table.th, table.stickyTh, 'left-12 min-w-[220px]')}>{tx('Atleta')}</th>
                  <th scope="col" className={th()}>{tx('Posición')}</th>
                  <th scope="col" className={th()} aria-sort={grad.ariaSort}><SortHeader tx={tx} label={tx('Promoción')} {...grad} /></th>
                  <th scope="col" className={th('text-right')}>{tx('Altura')}</th>
                  <th scope="col" className={th()}>{tx('Objetivo')}</th>
                  <th scope="col" className={th()}>{tx('País')}</th>
                  <th scope="col" className={th()}>{tx('Inglés')}</th>
                  <th scope="col" className={th()}>{tx('Respaldo')}</th>
                  {need && <th scope="col" className={th('text-right')} aria-sort={fit.ariaSort}><SortHeader tx={tx} label={tx('Encaje')} {...fit} /></th>}
                  {isCollege && <th scope="col" className={th()}>{tx('Contacto NCAA')}</th>}
                  <th scope="col" className={th('text-right')}><span className="sr-only">{tx('Acciones')}</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const f = fitCell(r.fit);
                  const w = isCollege ? ncaa(r) : null;
                  const pos2 = posName(r.secondary_position_id);
                  return (
                    <tr key={r.user_id} className={table.row}>
                      <td className={cx(table.td, table.stickyTd, 'left-0 w-12 px-2 text-center')}><CompareCheckbox id={r.user_id} name={r.display_name} /></td>
                      <td className={cx(table.td, table.stickyTd, 'left-12')}>
                        <div className="flex max-w-[260px] items-center gap-2.5">
                          <Monogram name={r.display_name} size="sm" />
                          <div className="min-w-0">
                            <Link href={`/app/recruit/candidates/${r.user_id}`} className="block truncate font-semibold text-paper hover:text-brass">{r.display_name}</Link>
                            <span className="block truncate text-xs text-faint">{r.current_team ?? r.competitive_level ?? sportName(r.sport_id) ?? '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td className={table.td}>
                        {posName(r.primary_position_id) ?? <span className="text-faint">—</span>}
                        {pos2 && <span className="text-faint"> / {pos2}</span>}
                      </td>
                      <td className={cx(table.td, 'font-semibold text-paper')}>{r.graduation_year ?? <span className="font-normal text-faint">—</span>}</td>
                      <td className={cx(table.td, 'text-right text-paper')}>{formatHeight(r.height_cm, locale) ?? <span className="text-faint">—</span>}</td>
                      <td className={table.td}><DivisionTags divisions={r.target_divisions} label={shortDivision} /></td>
                      <td className={table.td}>
                        {r.country ? <span title={r.country}>{countryName(r.country) ?? r.country}</span> : <span className="text-faint">—</span>}
                      </td>
                      <td className={table.td}>{r.english_level ? tx(LEVEL_LABEL[r.english_level] ?? r.english_level) : <span className="text-faint">—</span>}</td>
                      <td className={table.td}><EvidenceMeter tx={tx} signals={evidenceSignals({ verifiedStats: r.verified_stats, academicsDocumented: r.academics_documented, hasVideo: r.has_video })} /></td>
                      {need && (
                        <td className={cx(table.td, 'text-right')}>
                          {f ? (
                            <span className="inline-flex flex-col items-end leading-tight">
                              <span className={cx('font-display text-lg font-bold', f.tone === 'ok' ? 'text-ok' : f.tone === 'danger' ? 'text-danger' : 'text-paper')}>{f.text === 's/d' ? tx('s/d') : f.text}</span>
                              <span className="text-[11px] text-muted">{tx(f.note)}</span>
                            </span>
                          ) : <span className="text-faint">—</span>}
                        </td>
                      )}
                      {w && (
                        <td className={table.td}>
                          <span className={cx('inline-flex items-center gap-1.5 text-xs font-medium', w.tone === 'ok' ? 'text-ok' : w.tone === 'warn' ? 'text-warn' : 'text-muted')}>
                            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />{w.text}
                          </span>
                        </td>
                      )}
                      <td className={cx(table.td, 'text-right')}><QuickViewButton index={i} label={r.display_name} compact /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3" data-testid="discover-cards">
            {rows.map((r, i) => {
              const f = fitCell(r.fit);
              const w = isCollege ? ncaa(r) : null;
              return (
                <li key={r.user_id}>
                  <AthleteCard locale={locale} href={`/app/recruit/candidates/${r.user_id}`}
                    a={{ ...r, target_divisions: r.target_divisions ?? [], open_to_opportunities: r.open_to_opportunities ?? false, display_name: r.display_name }}
                    sportName={sportName(r.sport_id)} positionName={posName(r.primary_position_id)}
                    footer={(
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] text-faint">{tx('Respaldo')}</p>
                            <EvidenceMeter tx={tx} signals={evidenceSignals({ verifiedStats: r.verified_stats, academicsDocumented: r.academics_documented, hasVideo: r.has_video })} />
                          </div>
                          {f && (
                            <div className="text-right leading-tight">
                              <p className={cx('font-display text-2xl font-bold tabular-nums', f.tone === 'ok' ? 'text-ok' : f.tone === 'danger' ? 'text-danger' : 'text-paper')}>{f.text === 's/d' ? tx('s/d') : f.text}</p>
                              <p className="text-[11px] text-muted">{tx(f.note)}</p>
                            </div>
                          )}
                        </div>
                        {w && <p><Badge tone={w.tone === 'muted' ? 'neutral' : w.tone}>{w.text}</Badge></p>}
                        {r.fit && (
                          <details className="text-xs">
                            <summary className="cursor-pointer font-semibold text-brass">{tx('¿Por qué?')}</summary>
                            <ul className="mt-2 space-y-1">
                              {r.fit.met.map((x) => <li key={x.key} className="text-ok">✓ {tx(x.label)}</li>)}
                              {r.fit.unmet.map((x) => <li key={x.key} className="text-danger">✕ {tx(x.label)}{x.hard ? ` (${tx('requisito')})` : ''}</li>)}
                              {r.fit.missing.map((x) => <li key={x.key} className="text-warn">⚠ {tx(x.label)}: {tx('no disponible')}</li>)}
                            </ul>
                          </details>
                        )}
                        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                          <CompareCheckbox id={r.user_id} name={r.display_name} withText />
                          <QuickViewButton index={i} label={r.display_name} />
                          <AddToShortlist athlete={r.user_id} lists={lists} fit={r.fit?.score ?? null} compact />
                          {org.pipeline && (
                            <form action={addCandidate}>
                              <input type="hidden" name="org" value={org.id} /><input type="hidden" name="athlete" value={r.user_id} />
                              <button className="min-h-11 px-2 text-xs font-semibold text-muted hover:text-paper">{tx('Añadir al pipeline')}</button>
                            </form>
                          )}
                        </div>
                      </div>
                    )}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </CompareSelection>
    </QuickViewProvider>
  );
}
