import { getT } from '@/lib/i18n/server-t';
import { formatHeight } from '@/lib/i18n/format';
import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadCatalog } from '@/lib/data/athlete';
import { currentRecruitOrg, discoverAthletes, PAGE_SIZE, type DiscoverFilters } from '@/lib/data/recruit';
import type { NeedCriteria } from '@/lib/domain/recruit';
import { COUNTRY_NAME } from '@/lib/domain/passport';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import { ENGLISH_LABEL, SORT_LABEL, activeFilterCount, parseSearch, termLabel, type DiscoverSort } from '@/lib/domain/recruit-search';
import { RECRUIT_SECTIONS, parseView, recruitChips, sectionKeys, selectionScope } from '@/lib/domain/discover-view';
import { effectiveNcaaDivision, needsDivision } from '@/lib/domain/ncaa';
import { logEvent } from '@/lib/events';
import { EmptyState, Notice, PageHeader } from '@/components/ui';
import { DiscoverFilters as FiltersForm } from '@/components/recruit/DiscoverFilters';
import { SaveOrgSearch } from '@/components/recruit/SaveOrgSearch';
import { RecruitShell } from '@/components/recruit/RecruitShell';
import { FilterPanel } from '@/components/discover/FilterPanel';
import { ActiveChips, ResultsHeader } from '@/components/discover/parts';
import { RecruitResults } from '@/components/discover/RecruitResults';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('Descubrir atletas') };
}

type SP = Record<string, string | undefined>;
const clean = (o: Record<string, string | undefined>) => Object.entries(o).filter((e): e is [string, string] => !!e[1]);

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<SP> }) {
  const tx = await getT();
  const session = await requireSession();
  const sp = await searchParams;
  const { orgs, org } = await currentRecruitOrg(session.userId, sp.org);
  const supabase = await createClient();
  const catalog = await loadCatalog(tx.locale);
  const canDiscover = org?.caps.has('discover') ?? false;
  const mobile = /Mobi|Android/i.test((await headers()).get('user-agent') ?? '');

  const [{ data: needs }, { data: lists }, { data: staff }] = org ? await Promise.all([
    supabase.from('recruiting_needs').select('id, title, sport_id, position_ids, class_years, min_height_cm, requires_video, requires_documented_academics, countries').eq('organization_id', org.id).eq('status', 'active'),
    supabase.from('org_shortlists').select('id, name').eq('organization_id', org.id).is('archived_at', null).order('updated_at', { ascending: false }),
    supabase.from('organization_members').select('user_id, profiles(display_name)').eq('organization_id', org.id).limit(100),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  const members = (staff ?? []).map((m) => ({ id: m.user_id as string, name: (m.profiles as unknown as { display_name: string } | null)?.display_name ?? tx('Miembro') }));
  const need = (needs ?? []).find((n) => n.id === sp.need) as (NeedCriteria & { id: string; title: string }) | undefined;

  const parsed = parseSearch(sp);
  // Con una necesidad, por defecto se ordena por encaje (compatibilidad con sus criterios, no talento).
  const defaultSort: DiscoverSort = need ? 'fit' : 'recent';
  const sort: DiscoverSort = parsed.sort === 'fit' && !need ? 'recent' : parsed.sort ?? defaultSort;
  const f: DiscoverFilters = { ...parsed, sort, page: Math.max(1, Number(sp.page) || 1) };
  // Tabla densa por defecto en escritorio; tarjetas en el móvil. La elección queda en la URL (?view=).
  const view = parseView(sp.view, mobile ? 'cards' : 'table');
  let result: Awaited<ReturnType<typeof discoverAthletes>> | null = null;
  let failed = false;
  if (canDiscover) {
    try { result = await discoverAthletes(f, need ?? null, org?.id, need?.id ?? null); } catch { failed = true; }
    if (result && f.page === 1) {
      void logEvent('athlete_discovered', { filters: Object.values(f).filter(Boolean).length, need: !!need });
      if (mobile) void logEvent('mobile_discovery_search', { filters: Object.values(f).filter(Boolean).length });
    }
  }
  const sport = f.sport ?? need?.sport_id;
  const positions = catalog.positions.filter((p) => !sport || p.sport_id === sport);
  const posName = new Map(catalog.positions.map((p) => [p.id, p.name_es]));
  const qs = (patch: Partial<SP>) => {
    const next = new URLSearchParams(clean({ ...sp, page: undefined, ...patch }));
    return `/app/recruit/discover?${next.toString()}`;
  };
  const regionEn = tx.locale === 'en' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  const countryName = (cc: string) => (regionEn ? regionEn.of(cc) : COUNTRY_NAME[cc]);
  const chips = recruitChips(f, {
    t: tx,
    sportName: (id) => catalog.sports.find((s) => s.id === id)?.name_es,
    positionName: (id) => posName.get(id),
    countryName,
    heightLabel: (cm) => formatHeight(cm, tx.locale) ?? `${cm} cm`,
    englishLabel: (l) => tx(ENGLISH_LABEL[l as keyof typeof ENGLISH_LABEL] ?? l),
    divisionName: (d) => DIVISION_LABEL[d as keyof typeof DIVISION_LABEL],
    termName: termLabel,
  }).map((c) => ({ key: c.key, label: c.label, href: qs(Object.fromEntries(c.remove.map((k) => [k, undefined]))) }));
  const clearHref = qs(Object.fromEntries([...sectionKeys(RECRUIT_SECTIONS), 'q', 'sort'].map((k) => [k, undefined])));
  const isCollege = !!org && needsDivision(org.type);
  const division = org ? effectiveNcaaDivision(org.type, org.division) : null;
  const filterQuery = new URLSearchParams(clean({ ...sp, page: undefined, org: undefined, need: undefined, view: undefined })).toString();
  const rows = result?.rows ?? [];
  const totalPages = result ? Math.min(20, Math.max(1, Math.ceil(result.total / PAGE_SIZE))) : 1;
  const listOpts = (lists ?? []).map((l) => ({ id: l.id, name: l.name }));
  const total = result?.total ?? null;

  return (
    <>
      <PageHeader kicker={tx('Recruiting')} title={tx('Descubrir atletas')} description={tx('Búsqueda sobre el Opportunity Passport respetando la privacidad de cada atleta: lo que no te ha permitido ver no aparece ni se puede filtrar.')} />
      <RecruitShell org={org} orgs={orgs} active="/app/recruit/discover">
        {org && !canDiscover ? (
          <Notice tone="warn">{org.verified ? tx('Tu rol no incluye descubrir atletas. Pide acceso a un administrador.') : tx('Podrás descubrir atletas cuando tu organización esté verificada.')}</Notice>
        ) : org && (
          <div className="space-y-4">
            {(needs ?? []).length > 0 && (
              <nav aria-label={tx('Buscar para una necesidad')} className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted">{tx('Buscando para:')}</span>
                <Link href={qs({ need: undefined })} className={`inline-flex min-h-9 items-center rounded-full border px-3 ${!need ? 'border-brass bg-brass/10 font-semibold text-brass' : 'border-line text-muted hover:text-paper'}`}>{tx('Búsqueda libre')}</Link>
                {(needs ?? []).map((n) => <Link key={n.id} href={qs({ need: n.id, sport: undefined })} className={`inline-flex min-h-9 items-center rounded-full border px-3 ${need?.id === n.id ? 'border-brass bg-brass/10 font-semibold text-brass' : 'border-line text-muted hover:text-paper'}`}>{n.title}</Link>)}
              </nav>
            )}

            <div className="grid gap-5 lg:grid-cols-[288px_minmax(0,1fr)] lg:items-start">
              <FilterPanel count={chips.length}>
                <FiltersForm key={qs({})} tx={tx} sp={sp} sports={catalog.sports.map((x) => ({ id: x.id, name: x.name_es }))} positions={positions.map((p) => ({ id: p.id, name: p.name_es }))}
                  sport={sport} hasNeed={!!need} isCollege={isCollege} locale={tx.locale} clearHref={clearHref} />
              </FilterPanel>

              <section aria-labelledby="discover-results" className="min-w-0 space-y-3">
                <ResultsHeader tx={tx} total={total} noun={total === 1 ? tx('atleta') : tx('atletas')} view={view} viewHref={(v) => qs({ view: v })}
                  sort={result ? <span className="text-xs text-muted">{tx('Orden:')} <span className="font-semibold text-paper">{tx(SORT_LABEL[sort])}</span></span> : null}
                  extra={result && (f.sport || need) && activeFilterCount(f) + (need ? 1 : 0) > 0 ? <SaveOrgSearch org={org.id} need={need?.id ?? null} query={filterQuery} /> : null} />
                <ActiveChips tx={tx} chips={chips} clearHref={clearHref} />
                {need && <p className="text-xs text-muted">{tx('El % es compatibilidad con los criterios de la necesidad, no una valoración del talento. Los datos que el atleta no comparte no penalizan: bajan la confianza.')}</p>}

                {failed ? <Notice tone="danger">{tx('No se ha podido cargar la búsqueda.')}{' '}<Link href={qs({})} className="underline">{tx('Reintentar')}</Link></Notice>
                  : result?.needsSport ? <EmptyState title={tx('Elige un deporte para buscar')}>{tx('Para proteger a los atletas, Discovery no lista toda la base: empieza por un deporte (o una necesidad de recruiting).')}</EmptyState>
                  : !rows.length ? <EmptyState title={tx('Sin resultados')} action={chips.length ? <Link href={clearHref} className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-sm font-semibold text-paper hover:border-brass">{tx('Borrar todo')}</Link> : undefined}>{tx('Prueba a quitar algún filtro. Solo aparecen atletas abiertos a oportunidades que comparten su perfil contigo.')}</EmptyState>
                  : (
                    <RecruitResults tx={tx} locale={tx.locale} rows={rows} view={view} scrollKey={qs({})} selectionKey={selectionScope(sp)}
                      posName={(id) => (id ? posName.get(id) : undefined)} sportName={(id) => catalog.sports.find((s) => s.id === id)?.name_es} countryName={countryName}
                      org={{ id: org.id, pipeline: org.caps.has('pipeline'), tasks: org.caps.has('tasks') }} lists={listOpts} members={members}
                      need={!!need} isCollege={isCollege} division={division} sort={sort} sortHref={(next) => qs({ sort: next === defaultSort ? undefined : next })} />
                  )}

                {totalPages > 1 && (
                  <nav aria-label={tx('Paginación')} className="flex items-center justify-center gap-4 pt-2 text-sm">
                    {f.page > 1 && <Link href={qs({ page: String(f.page - 1) })} className="inline-flex min-h-11 items-center text-brass">{tx('← Anterior')}</Link>}
                    <span className="tabular-nums text-muted">{tx('Página')} {f.page} / {totalPages}</span>
                    {f.page < totalPages && <Link href={qs({ page: String(f.page + 1) })} className="inline-flex min-h-11 items-center text-brass">{tx('Siguiente →')}</Link>}
                  </nav>
                )}
              </section>
            </div>
          </div>
        )}
      </RecruitShell>
    </>
  );
}
