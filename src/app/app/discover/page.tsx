import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { loadRecruitOrgs } from '@/lib/data/recruit';
import { Search } from 'lucide-react';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadCatalog } from '@/lib/data/athlete';
import { buildTalentQuery, DIRECTORY_DIVISIONS } from '@/lib/data/directory';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import { COUNTRY_NAME, ISO_COUNTRIES } from '@/lib/domain/passport';
import { activeChips, parseSort, parseTalentFilters, SORTS, talentHref, TALENT_FILTER_KEYS } from '@/lib/domain/talent-search';
import { parseView } from '@/lib/domain/discover-view';
import type { Division } from '@/lib/types';
import type { DirectoryRow } from '@/components/AthleteCard';
import { EmptyState, Notice, PageHeader, buttonClass, cx, inputClass } from '@/components/ui';
import { FilterPanel } from '@/components/discover/FilterPanel';
import { ActiveChips, ResultsHeader } from '@/components/discover/parts';
import { TalentFiltersForm, TalentResults } from '@/components/discover/TalentDiscover';
import { AiSearchBar } from '@/components/AiSearchBar';
import { SaveSearchForm } from '@/components/growth';
import { getT } from '@/lib/i18n/server-t';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('Buscar talento') };
}

const PAGE_SIZE = 24;
const BASE = '/app/discover';

type Raw = Record<string, string | string[] | undefined>;

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<Raw> }) {
  const session = await requireSession();
  // Un solo buscador para universidades, colleges, clubes y academias: el del recruiting (privacidad por bloque,
  // encaje con necesidades, listas del equipo). /app/discover sigue para agentes y marcas.
  if (!session.roles.some((r) => r === 'agent' || r === 'brand') && (await loadRecruitOrgs(session.userId)).length) redirect('/app/recruit/discover');
  const canSave = session.roles.some((r) => ['university', 'coach', 'agent', 'brand', 'admin'].includes(r));
  const raw = await searchParams;
  const f = parseTalentFilters(raw, DIRECTORY_DIVISIONS);
  const sort = parseSort(raw.sort);
  // Tabla densa por defecto en escritorio; tarjetas en el móvil. La elección queda en la URL (?view=).
  const mobile = /Mobi|Android/i.test((await headers()).get('user-agent') ?? '');
  const view = parseView(raw.view, mobile ? 'cards' : 'table');
  const page = Math.max(1, Number(raw.page) || 1);
  const supabase = await createClient();
  const tx = await getT();
  const catalog = await loadCatalog(tx.locale);
  // Países: en inglés, el nombre que da el navegador/servidor (Intl); en castellano, la lista propia.
  const regionEn = tx.locale === 'en' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  const countryName = (c: string) => (regionEn ? regionEn.of(c) ?? COUNTRY_NAME[c] : COUNTRY_NAME[c]);
  const countries = regionEn ? ISO_COUNTRIES.map(([c, n]) => [c, regionEn.of(c) ?? n] as const).sort((a, b) => a[1].localeCompare(b[1], 'en')) : ISO_COUNTRIES;

  const { data: orgs } = await supabase
    .from('organization_members')
    .select('organizations(type, verification_status)')
    .eq('user_id', session.userId);
  const verifiedRecruiter = (orgs ?? []).some((m) => {
    const o = m.organizations as unknown as { type: string; verification_status: string } | null;
    return o?.verification_status === 'verified' && ['university', 'college', 'club', 'academy'].includes(o.type);
  });

  const { query, gpaNote } = await buildTalentQuery(supabase, f, { sort, range: [(page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1] });
  const [{ data, count, error }, { data: saved }] = await Promise.all([
    query,
    supabase.from('saved_athletes').select('athlete_id').eq('owner_id', session.userId),
  ]);
  const rows = (data ?? []) as unknown as DirectoryRow[];
  const savedIds = new Set((saved ?? []).map((s) => s.athlete_id as string));
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const sportName = (id: string) => catalog.sports.find((s) => s.id === id)?.name_es;
  const positionName = (id: string | number) => catalog.positions.find((p) => String(p.id) === String(id))?.name_es;
  const current: Record<string, string | undefined> = { ...f, sort: sort === 'recent' ? undefined : sort, view: typeof raw.view === 'string' ? view : undefined };
  const href = (patch: Record<string, string | undefined>) => talentHref(BASE, current, patch);
  const chips = activeChips(f, { sportName, positionName, countryName, divisionName: (d) => DIVISION_LABEL[d as Division] })
    .map((c) => ({ key: c.key, label: tx(c.label), href: href(Object.fromEntries(c.remove.map((k) => [k, undefined]))) }));
  const clearHref = talentHref(BASE, { sort: current.sort, view: current.view }, {});

  return (
    <>
      <PageHeader
        kicker={tx('Talento')}
        title={tx('Encuentra al atleta que buscas')}
        description={tx('Filtra por deporte, posición, físico, nacionalidad, promoción, nivel e idioma. Cada dato indica si es declarado o validado, y guarda la búsqueda para recibir los perfiles nuevos.')}
      />

      <form method="get" action={BASE} className="mb-4 flex gap-2" role="search">
        {Object.entries(current).filter(([k, v]) => v && k !== 'q').map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <input name="q" defaultValue={f.q ?? ''} placeholder={tx('Buscar por nombre…')} aria-label={tx('Buscar por nombre')} className={cx(inputClass, 'pl-9')} />
        </div>
        <button className={buttonClass('primary')}>{tx('Buscar')}</button>
      </form>
      {canSave && <div className="mb-5"><AiSearchBar /></div>}

      {(session.roles.includes('coach') || session.roles.includes('university')) && !verifiedRecruiter && (
        <div className="mb-5">
          <Notice>{tx('Tu organización está pendiente de verificación. Hasta entonces solo ves atletas mayores de edad.')} <Link href="/app/organization" className="underline">{tx('Ver estado')}</Link></Notice>
        </div>
      )}
      {!verifiedRecruiter && !(session.roles.includes('coach') || session.roles.includes('university')) && (
        <div className="mb-5"><Notice tone="neutral">{tx('Por protección de menores, solo se muestran atletas mayores de edad que han elegido ser visibles.')}</Notice></div>
      )}

      <div className="grid gap-5 lg:grid-cols-[288px_minmax(0,1fr)] lg:items-start">
        <FilterPanel count={chips.length}>
          <TalentFiltersForm key={href({})} tx={tx} f={f} sort={sort} view={current.view} catalog={catalog} countries={countries} divisions={DIRECTORY_DIVISIONS}
            clearHref={clearHref} hasChips={chips.length > 0} action={BASE} />
        </FilterPanel>

        <section aria-labelledby="discover-results" className="min-w-0 space-y-3">
          <ResultsHeader tx={tx} total={total} noun={total === 1 ? tx('atleta') : tx('atletas')} view={view} viewHref={(v) => href({ view: v })}
            sort={(
              <nav aria-label={tx('Ordenar resultados')} className="flex flex-wrap gap-1 text-xs">
                {Object.entries(SORTS).map(([k, l]) => (
                  <Link key={k} href={href({ sort: k === 'recent' ? undefined : k })} aria-current={k === sort ? 'true' : undefined}
                    className={cx('inline-flex min-h-9 items-center rounded-full px-3', k === sort ? 'bg-brass/10 font-semibold text-brass' : 'text-muted hover:text-paper')}>{tx(l)}</Link>
                ))}
              </nav>
            )} />
          <ActiveChips tx={tx} chips={chips} clearHref={clearHref} />

          {canSave && chips.length > 0 && (
            <SaveSearchForm filters={Object.fromEntries(TALENT_FILTER_KEYS.filter((k) => f[k]).map((k) => [k, String(f[k])]))} />
          )}
          {gpaNote && <p className="text-xs text-faint">{tx('El filtro de nota solo incluye atletas que comparten su bloque académico contigo.')}</p>}
          {error && <Notice tone="danger">{tx('No se ha podido cargar el directorio.')}</Notice>}

          {!rows.length ? (
            <EmptyState title={tx('Sin resultados con estos filtros')}>
              {tx('Quita algún filtro (pulsa la ✕ de cada uno). Solo aparecen atletas abiertos a oportunidades que comparten esos datos contigo.')}
            </EmptyState>
          ) : (
            <TalentResults tx={tx} locale={tx.locale} rows={rows} view={view} sort={sort} sortHref={(next) => href({ sort: next === 'recent' ? undefined : next })}
              sportName={sportName} positionName={positionName} countryName={countryName} canSave={canSave} savedIds={savedIds} />
          )}

          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-3 pt-4 text-sm" aria-label={tx('Paginación')}>
              {page > 1 && <Link href={href({ page: String(page - 1) })} className="inline-flex min-h-11 items-center text-brass hover:underline">← {tx('Anterior')}</Link>}
              <span className="tabular-nums text-muted">{tx(`Página ${page} de ${totalPages}`)}</span>
              {page < totalPages && <Link href={href({ page: String(page + 1) })} className="inline-flex min-h-11 items-center text-brass hover:underline">{tx('Siguiente')} →</Link>}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}
