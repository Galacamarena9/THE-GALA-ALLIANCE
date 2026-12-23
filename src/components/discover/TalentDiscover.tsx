import Link from 'next/link';
import { formatHeight } from '@/lib/i18n/format';
import type { T } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';
import type { Division } from '@/lib/types';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import { ENGLISH_LABEL, ENGLISH_LEVELS, SIDE_LABEL, type TalentFilters } from '@/lib/domain/talent-search';
import { TALENT_COLUMN_SORTS, TALENT_SECTIONS, columnSort, evidenceSignals, sectionCounts, type DiscoverView } from '@/lib/domain/discover-view';
import { AthleteCard, type DirectoryRow } from '@/components/AthleteCard';
import { buttonClass, cx, inputClass } from '@/components/ui';
import { saveAthlete } from '@/app/actions/lists';
import { DivisionTags, EvidenceMeter, FilterCheck, FilterSection, Monogram, SortHeader, fieldLabel, table } from './parts';
import { shortDivision } from './RecruitResults';

type Catalog = { sports: { id: string; name_es: string }[]; positions: { id: number; sport_id: string; name_es: string }[] };

/**
 * Buscador de talento de agentes y marcas (/app/discover): panel de filtros por secciones y resultados en tabla densa
 * o tarjetas. Lee athlete_directory (security_invoker): lo que el atleta no comparte llega NULL y se pinta «—».
 */
export function TalentFiltersForm({ tx, f, sort, view, catalog, countries, divisions, clearHref, hasChips, action = '/app/discover', now = new Date() }: {
  tx: T; f: TalentFilters; sort: string; view?: string; catalog: Catalog; countries: readonly (readonly [string, string])[]; divisions: readonly string[];
  clearHref: string; hasChips: boolean; action?: string; now?: Date;
}) {
  const counts = sectionCounts(TALENT_SECTIONS, f as Record<string, unknown>);
  const title = (id: string) => tx(TALENT_SECTIONS.find((s) => s.id === id)!.title);
  const positions = catalog.positions.filter((p) => !f.sport || p.sport_id === f.sport);
  const thisYear = now.getFullYear();
  const years = Array.from({ length: 7 }, (_, i) => thisYear - 1 + i);
  return (
    <form method="get" action={action} className="flex flex-col" aria-label={tx('Filtros de talento')}>
      {sort !== 'recent' && <input type="hidden" name="sort" value={sort} />}
      {view && <input type="hidden" name="view" value={view} />}
      {f.q && <input type="hidden" name="q" value={f.q} />}
      <FilterSection tx={tx} title={title('sport')} count={counts.sport}>
        <label className={fieldLabel}>{tx('Deporte')}
          <select name="sport" defaultValue={f.sport ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('Todos los deportes')}</option>
            {catalog.sports.map((s) => <option key={s.id} value={s.id}>{s.name_es}</option>)}
          </select>
        </label>
        <label className={fieldLabel}>{tx('Posición')}
          <select name="position" defaultValue={f.position ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{f.sport ? tx('Cualquier posición') : tx('Posición (elige deporte)')}</option>
            {f.sport
              ? positions.map((p) => <option key={p.id} value={p.id}>{p.name_es}</option>)
              : catalog.sports.map((s) => (
                  <optgroup key={s.id} label={s.name_es}>
                    {catalog.positions.filter((p) => p.sport_id === s.id).map((p) => <option key={p.id} value={p.id}>{p.name_es}</option>)}
                  </optgroup>
                ))}
          </select>
        </label>
        <label className={fieldLabel}>{tx('Lateralidad (pierna o mano dominante)')}
          <select name="side" defaultValue={f.side ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('Lateralidad: cualquiera')}</option>
            {Object.entries(SIDE_LABEL).map(([k, l]) => <option key={k} value={k}>{tx(l)}</option>)}
          </select>
        </label>
      </FilterSection>

      <FilterSection tx={tx} title={title('body')} count={counts.body}>
        <Range label={tx('Altura (cm)')} min="min_height" max="max_height" f={f} lo={140} hi={230} tx={tx} />
        <Range label={tx('Peso (kg)')} min="min_weight" max="max_weight" f={f} lo={40} hi={150} tx={tx} />
      </FilterSection>

      <FilterSection tx={tx} title={title('origin')} count={counts.origin}>
        <label className={fieldLabel}>{tx('Nacionalidad')}
          <select name="nationality" defaultValue={f.nationality ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('Nacionalidad: cualquiera')}</option>
            {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </label>
        <label className={fieldLabel}>{tx('País de residencia')}
          <select name="country" defaultValue={f.country ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('Reside en: cualquier país')}</option>
            {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className={fieldLabel}>{tx('Promoción desde')}
            <select name="grad_min" defaultValue={f.grad_min ?? f.grad ?? ''} className={cx(inputClass, 'mt-1')}>
              <option value="">—</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className={fieldLabel}>{tx('Promoción hasta')}
            <select name="grad_max" defaultValue={f.grad_max ?? f.grad ?? ''} className={cx(inputClass, 'mt-1')}>
              <option value="">—</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        </div>
      </FilterSection>

      <FilterSection tx={tx} title={title('goals')} count={counts.goals}>
        <label className={fieldLabel}>{tx('Liga o competición')}
          <input name="league" defaultValue={f.league ?? ''} className={cx(inputClass, 'mt-1')} />
        </label>
        <label className={fieldLabel}>{tx('Años compitiendo')}
          <select name="exp_min" defaultValue={f.exp_min ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('Experiencia: cualquiera')}</option>
            {[2, 4, 6, 8, 10].map((n) => <option key={n} value={n}>{tx(`${n}+ años compitiendo`)}</option>)}
          </select>
        </label>
        <label className={fieldLabel}>{tx('División objetivo (EE. UU.)')}
          <select name="division" defaultValue={f.division ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('Objetivo EE. UU.: cualquiera')}</option>
            {divisions.map((d) => <option key={d} value={d}>{DIVISION_LABEL[d as Division]}</option>)}
          </select>
        </label>
      </FilterSection>

      <FilterSection tx={tx} title={title('academics')} count={counts.academics}>
        <label className={fieldLabel}>{tx('Inglés mínimo')}
          <select name="english" defaultValue={f.english ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('Inglés: cualquiera')}</option>
            {ENGLISH_LEVELS.filter((l) => l !== 'a1').map((l) => <option key={l} value={l}>{tx(`${ENGLISH_LABEL[l]} o más`)}</option>)}
          </select>
        </label>
        <label className={fieldLabel}>{tx('Nota mínima (GPA)')}
          <select name="gpa" defaultValue={f.gpa ?? ''} className={cx(inputClass, 'mt-1')}>
            <option value="">{tx('GPA: cualquiera')}</option>
            {['2.3', '2.5', '3.0', '3.5'].map((g) => <option key={g} value={g}>≥ {g}</option>)}
          </select>
        </label>
      </FilterSection>

      <FilterSection tx={tx} title={title('trust')} count={counts.trust}>
        <FilterCheck name="video" checked={!!f.video}>{tx('Con vídeo')}</FilterCheck>
        <FilterCheck name="verified" checked={!!f.verified}>{tx('Estadísticas validadas por su club')}</FilterCheck>
      </FilterSection>

      <div className="sticky bottom-0 mt-2 flex items-center gap-3 border-t border-line bg-surface p-4">
        <button className={cx(buttonClass('primary'), 'flex-1')}>{tx('Aplicar filtros')}</button>
        {hasChips && <Link href={clearHref} className="text-sm font-medium text-muted underline underline-offset-4 hover:text-paper">{tx('Borrar todo')}</Link>}
      </div>
    </form>
  );
}

function Range({ label, min, max, f, lo, hi, tx }: { label: string; min: keyof TalentFilters; max: keyof TalentFilters; f: TalentFilters; lo: number; hi: number; tx: T }) {
  return (
    <div>
      <span className={cx(fieldLabel, 'mb-1')}>{label}</span>
      <div className="grid grid-cols-2 gap-2">
        <input type="number" inputMode="numeric" name={min} min={lo} max={hi} defaultValue={f[min] ?? ''} placeholder={tx('Mín.')} aria-label={`${label} ${tx('mínimo')}`} className={inputClass} />
        <input type="number" inputMode="numeric" name={max} min={lo} max={hi} defaultValue={f[max] ?? ''} placeholder={tx('Máx.')} aria-label={`${label} ${tx('máximo')}`} className={inputClass} />
      </div>
    </div>
  );
}

export function TalentResults({ tx, locale, rows, view, sort, sortHref, sportName, positionName, countryName, canSave, savedIds }: {
  tx: T; locale: Locale; rows: DirectoryRow[]; view: DiscoverView; sort: string; sortHref: (next: string) => string;
  sportName: (id: string) => string | undefined; positionName: (id: string | number) => string | undefined; countryName: (cc: string) => string | undefined;
  canSave: boolean; savedIds: ReadonlySet<string>;
}) {
  const th = (extra?: string) => cx(table.th, table.thZ, extra);
  const col = (c: string) => {
    const s = columnSort(c, sort, TALENT_COLUMN_SORTS);
    return { ...s, dir: TALENT_COLUMN_SORTS[c]?.dir, href: sortHref(s.next) };
  };
  const grad = col('grad');
  const height = col('height');
  const exp = col('experience');
  const saveButton = (id: string, name: string) =>
    !canSave ? null : savedIds.has(id) ? (
      <span className="text-xs font-semibold text-ok">✓ {tx('Guardado')}</span>
    ) : (
      <form action={saveAthlete}>
        <input type="hidden" name="athlete_id" value={id} />
        <button className={buttonClass('secondary', 'sm')} aria-label={`${tx('Guardar')} ${name}`}>{tx('Guardar')}</button>
      </form>
    );

  if (view === 'cards') {
    return (
      <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3" data-testid="discover-cards">
        {rows.map((a) => (
          <li key={a.user_id}>
            <AthleteCard a={a} locale={locale} sportName={a.sport_id ? sportName(a.sport_id) : undefined} positionName={a.primary_position_id ? positionName(a.primary_position_id) : undefined}
              footer={(
                <div className="space-y-3">
                  <div>
                    <p className="text-[11px] text-faint">{tx('Respaldo')}</p>
                    <EvidenceMeter tx={tx} signals={evidenceSignals({ verifiedStats: a.has_verified_stats ?? false, hasVideo: a.has_video })} />
                  </div>
                  {canSave && <div className="flex items-center justify-between gap-2 border-t border-line pt-3"><Link href={`/athletes/${a.user_id}`} className="text-sm font-semibold text-brass">{tx('Ver perfil')}</Link>{saveButton(a.user_id, a.display_name ?? tx('Atleta'))}</div>}
                </div>
              )} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className={table.wrap} data-testid="discover-table">
      <table className={cx(table.table, 'min-w-[1120px]')}>
        <caption className="sr-only">{tx('Atletas que cumplen los filtros')}</caption>
        <thead>
          <tr>
            <th scope="col" className={cx(table.th, table.stickyTh, 'left-0 min-w-[220px]')}>{tx('Atleta')}</th>
            <th scope="col" className={th()}>{tx('Posición')}</th>
            <th scope="col" className={th()} aria-sort={grad.ariaSort}><SortHeader tx={tx} label={tx('Promoción')} {...grad} /></th>
            <th scope="col" className={th('text-right')} aria-sort={height.ariaSort}><SortHeader tx={tx} label={tx('Altura')} {...height} /></th>
            <th scope="col" className={th('text-right')}>{tx('Peso')}</th>
            <th scope="col" className={th()}>{tx('Lateralidad')}</th>
            <th scope="col" className={th()}>{tx('Objetivo')}</th>
            <th scope="col" className={th()}>{tx('Inglés')}</th>
            <th scope="col" className={th()}>{tx('Equipo / liga')}</th>
            <th scope="col" className={th('text-right')} aria-sort={exp.ariaSort}><SortHeader tx={tx} label={tx('Experiencia')} {...exp} /></th>
            <th scope="col" className={th()}>{tx('Respaldo')}</th>
            <th scope="col" className={th('text-right')}><span className="sr-only">{tx('Acciones')}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const name = a.display_name ?? tx('Atleta');
            const cc = a.nationality ?? a.country;
            return (
              <tr key={a.user_id} className={table.row}>
                <td className={cx(table.td, table.stickyTd, 'left-0')}>
                  <div className="flex max-w-[260px] items-center gap-2.5">
                    <Monogram name={a.display_name} size="sm" />
                    <div className="min-w-0">
                      <Link href={`/athletes/${a.user_id}`} className="block truncate font-semibold text-paper hover:text-brass">{name}</Link>
                      <span className="block truncate text-xs text-faint">
                        {cc && <><span title={countryName(cc) ?? cc}><span aria-hidden>{cc}</span><span className="sr-only">{countryName(cc) ?? cc}</span></span> · </>}
                        {a.sport_id ? sportName(a.sport_id) : '—'}
                      </span>
                    </div>
                  </div>
                </td>
                <td className={table.td}>{a.primary_position_id ? positionName(a.primary_position_id) : <span className="text-faint">—</span>}</td>
                <td className={cx(table.td, 'font-semibold text-paper')}>{a.graduation_year ?? <span className="font-normal text-faint">—</span>}</td>
                <td className={cx(table.td, 'text-right text-paper')}>{formatHeight(a.height_cm, locale) ?? <span className="text-faint">—</span>}</td>
                <td className={cx(table.td, 'text-right text-paper')}>{a.weight_kg ? (locale === 'en' ? `${Math.round(a.weight_kg * 2.20462)} lb (${a.weight_kg} kg)` : `${a.weight_kg} kg`) : <span className="text-faint">—</span>}</td>
                <td className={table.td}>{a.dominant_side ? tx(SIDE_LABEL[a.dominant_side] ?? a.dominant_side) : <span className="text-faint">—</span>}</td>
                <td className={table.td}><DivisionTags divisions={a.target_divisions} label={shortDivision} /></td>
                <td className={table.td}>{a.english_level ? tx(ENGLISH_LABEL[a.english_level] ?? a.english_level) : <span className="text-faint">—</span>}</td>
                <td className={cx(table.td, 'max-w-[200px] truncate text-muted')}>{[a.current_team, a.league].filter(Boolean).join(' · ') || <span className="text-faint">—</span>}</td>
                <td className={cx(table.td, 'text-right text-paper')}>{a.years_experience != null ? `${a.years_experience} ${tx('años')}` : <span className="text-faint">—</span>}</td>
                <td className={table.td}><EvidenceMeter tx={tx} signals={evidenceSignals({ verifiedStats: a.has_verified_stats ?? false, hasVideo: a.has_video })} /></td>
                <td className={cx(table.td, 'text-right')}>{saveButton(a.user_id, name)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
