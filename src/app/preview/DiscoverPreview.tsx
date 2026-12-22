import { formatHeight } from '@/lib/i18n/format';
import type { T as BaseT } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';
import { COUNTRY_NAME } from '@/lib/domain/passport';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import { ENGLISH_LABEL, SORT_LABEL, parseSearch, termLabel, type DiscoverSort } from '@/lib/domain/recruit-search';
import { activeChips, parseSort, parseTalentFilters, SORTS, talentHref } from '@/lib/domain/talent-search';
import { RECRUIT_SECTIONS, parseView, recruitChips, sectionKeys, selectionScope } from '@/lib/domain/discover-view';
import type { Division } from '@/lib/types';
import { EmptyState, PageHeader } from '@/components/ui';
import { DiscoverFilters } from '@/components/recruit/DiscoverFilters';
import { FilterPanel } from '@/components/discover/FilterPanel';
import { ActiveChips, ResultsHeader } from '@/components/discover/parts';
import { RecruitResults } from '@/components/discover/RecruitResults';
import { TalentFiltersForm, TalentResults } from '@/components/discover/TalentDiscover';
import { PREVIEW_POSITIONS, PREVIEW_TALENT_CATALOG, previewRecruitRows, previewTalentRows } from '@/lib/preview/discover';
import Link from 'next/link';

type SP = Record<string, string | undefined>;
type T = BaseT & { locale: Locale };
const clean = (o: SP) => Object.entries(o).filter((e): e is [string, string] => !!e[1]);
const PREVIEW_ORG = '00000000-0000-4000-8000-0000000000a1';
const PREVIEW_NOW = new Date('2026-12-15T12:00:00Z');

/**
 * Probador del buscador Discover (datos ficticios, sin Supabase): la misma maqueta y los mismos componentes que
 * /app/recruit/discover y /app/discover. Los filtros funcionan (GET a la misma URL) para poder probarlos a mano y en e2e.
 */
export function RecruitDiscoverPreview({ tx, screen, sp }: { tx: T; screen: 'recruit-discover' | 'recruit-discover-cards' | 'recruit-discover-empty'; sp: SP }) {
  const base = `/preview/${screen}`;
  const params: SP = { sport: 'basketball', ...sp };
  const need = screen === 'recruit-discover-cards';
  const f = parseSearch(params);
  const defaultSort: DiscoverSort = need ? 'fit' : 'recent';
  const sort: DiscoverSort = f.sort === 'fit' && !need ? 'recent' : f.sort ?? defaultSort;
  const view = parseView(sp.view, screen === 'recruit-discover-cards' ? 'cards' : 'table');
  const qs = (patch: SP) => `${base}?${new URLSearchParams(clean({ ...sp, page: undefined, ...patch })).toString()}`;
  const regionEn = tx.locale === 'en' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  const countryName = (cc: string) => (regionEn ? regionEn.of(cc) : COUNTRY_NAME[cc]);
  const sports = [{ id: 'basketball', name: tx('Baloncesto') }, { id: 'soccer', name: tx('Fútbol') }];
  const posName = (id: number | null) => (id ? (PREVIEW_POSITIONS[id] ? tx(PREVIEW_POSITIONS[id]) : undefined) : undefined);
  const chips = recruitChips(f, {
    t: tx, sportName: (id) => sports.find((s) => s.id === id)?.name, positionName: (id) => posName(id), countryName,
    heightLabel: (cm) => formatHeight(cm, tx.locale) ?? `${cm} cm`, englishLabel: (l) => tx(ENGLISH_LABEL[l as keyof typeof ENGLISH_LABEL] ?? l),
    divisionName: (d) => DIVISION_LABEL[d as Division], termName: termLabel,
  }).map((c) => ({ key: c.key, label: c.label, href: qs(Object.fromEntries(c.remove.map((k) => [k, undefined]))) }));
  const clearHref = qs(Object.fromEntries([...sectionKeys(RECRUIT_SECTIONS), 'q', 'sort'].map((k) => [k, undefined])));
  const rows = screen === 'recruit-discover-empty' ? [] : previewRecruitRows(need);
  const total = rows.length;
  return (
    <>
      <PageHeader kicker={tx('Recruiting')} title={tx('Descubrir atletas')} description={tx('Búsqueda sobre el Opportunity Passport respetando la privacidad de cada atleta: lo que no te ha permitido ver no aparece ni se puede filtrar.')} />
      <div className="grid gap-5 lg:grid-cols-[288px_minmax(0,1fr)] lg:items-start">
        <FilterPanel count={chips.length}>
          <DiscoverFilters key={qs({})} tx={tx} sp={params} sports={sports} positions={Object.entries(PREVIEW_POSITIONS).map(([id, name]) => ({ id: Number(id), name: tx(name) }))}
            sport={f.sport} hasNeed={need} isCollege clearHref={clearHref} action={base} locale={tx.locale} />
        </FilterPanel>
        <section aria-labelledby="discover-results" className="min-w-0 space-y-3">
          <ResultsHeader tx={tx} total={total} noun={total === 1 ? tx('atleta') : tx('atletas')} view={view} viewHref={(v) => qs({ view: v })}
            sort={<span className="text-xs text-muted">{tx('Orden:')} <span className="font-semibold text-paper">{tx(SORT_LABEL[sort])}</span></span>} />
          <ActiveChips tx={tx} chips={chips} clearHref={clearHref} />
          {need && <p className="text-xs text-muted">{tx('El % es compatibilidad con los criterios de la necesidad, no una valoración del talento. Los datos que el atleta no comparte no penalizan: bajan la confianza.')}</p>}
          {!rows.length ? (
            <EmptyState title={tx('Sin resultados')} action={<Link href={clearHref} className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-sm font-semibold text-paper hover:border-brass">{tx('Borrar todo')}</Link>}>
              {tx('Prueba a quitar algún filtro. Solo aparecen atletas abiertos a oportunidades que comparten su perfil contigo.')}
            </EmptyState>
          ) : (
            <RecruitResults tx={tx} locale={tx.locale} rows={rows} view={view} scrollKey={base} selectionKey={selectionScope(sp)} now={PREVIEW_NOW}
              posName={posName} sportName={(id) => sports.find((s) => s.id === id)?.name} countryName={countryName}
              org={{ id: PREVIEW_ORG, pipeline: false, tasks: false }} lists={[]} members={[]} compareAction="/preview/recruit-compare"
              need={need} isCollege division="ncaa_d1" sort={sort} sortHref={(next) => qs({ sort: next === defaultSort ? undefined : next })} />
          )}
        </section>
      </div>
    </>
  );
}

export function TalentDiscoverPreview({ tx, sp }: { tx: T; sp: Record<string, string | undefined> }) {
  const base = '/preview/talent-discover';
  const f = parseTalentFilters(sp, Object.keys(DIVISION_LABEL));
  const sort = parseSort(sp.sort);
  const view = parseView(sp.view, 'table');
  const current: SP = { ...f, sort: sort === 'recent' ? undefined : sort, view: sp.view ? view : undefined };
  const href = (patch: SP) => talentHref(base, current, patch);
  const regionEn = tx.locale === 'en' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  const countryName = (c: string) => (regionEn ? regionEn.of(c) ?? COUNTRY_NAME[c] : COUNTRY_NAME[c]);
  const catalog = { sports: PREVIEW_TALENT_CATALOG.sports.map((s) => ({ ...s, name_es: tx(s.name_es) })), positions: PREVIEW_TALENT_CATALOG.positions.map((p) => ({ ...p, name_es: tx(p.name_es) })) };
  const sportName = (id: string) => catalog.sports.find((s) => s.id === id)?.name_es;
  const positionName = (id: string | number) => catalog.positions.find((p) => String(p.id) === String(id))?.name_es;
  const chips = activeChips(f, { sportName, positionName, countryName, divisionName: (d) => DIVISION_LABEL[d as Division] })
    .map((c) => ({ key: c.key, label: tx(c.label), href: href(Object.fromEntries(c.remove.map((k) => [k, undefined]))) }));
  const clearHref = talentHref(base, { sort: current.sort, view: current.view }, {});
  const countries = Object.entries(COUNTRY_NAME).slice(0, 40) as [string, string][];
  return (
    <>
      <PageHeader kicker={tx('Talento')} title={tx('Encuentra al atleta que buscas')} description={tx('Filtra por deporte, posición, físico, nacionalidad, promoción, nivel e idioma. Cada dato indica si es declarado o validado, y guarda la búsqueda para recibir los perfiles nuevos.')} />
      <div className="grid gap-5 lg:grid-cols-[288px_minmax(0,1fr)] lg:items-start">
        <FilterPanel count={chips.length}>
          <TalentFiltersForm key={href({})} tx={tx} f={f} sort={sort} view={current.view} catalog={catalog} countries={countries} divisions={Object.keys(DIVISION_LABEL)}
            clearHref={clearHref} hasChips={chips.length > 0} action={base} />
        </FilterPanel>
        <section aria-labelledby="discover-results" className="min-w-0 space-y-3">
          <ResultsHeader tx={tx} total={previewTalentRows.length} noun={tx('atletas')} view={view} viewHref={(v) => href({ view: v })}
            sort={(
              <nav aria-label={tx('Ordenar resultados')} className="flex flex-wrap gap-1 text-xs">
                {Object.entries(SORTS).map(([k, l]) => (
                  <Link key={k} href={href({ sort: k === 'recent' ? undefined : k })} aria-current={k === sort ? 'true' : undefined}
                    className={`inline-flex min-h-9 items-center rounded-full px-3 ${k === sort ? 'bg-brass/10 font-semibold text-brass' : 'text-muted hover:text-paper'}`}>{tx(l)}</Link>
                ))}
              </nav>
            )} />
          <ActiveChips tx={tx} chips={chips} clearHref={clearHref} />
          <TalentResults tx={tx} locale={tx.locale} rows={previewTalentRows} view={view} sort={sort} sortHref={(next) => href({ sort: next === 'recent' ? undefined : next })}
            sportName={sportName} positionName={positionName} countryName={countryName} canSave={false} savedIds={new Set()} />
        </section>
      </div>
    </>
  );
}
