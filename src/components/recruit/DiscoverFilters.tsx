import Link from 'next/link';
import { Search } from 'lucide-react';
import { ISO_COUNTRIES } from '@/lib/domain/passport';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import { DIVISIONS, ENGLISH_LABEL, ENGLISH_LEVELS, SORT_LABEL, classYears, startTerms, termLabel, type DiscoverSort } from '@/lib/domain/recruit-search';
import { RECRUIT_SECTIONS, sectionCounts } from '@/lib/domain/discover-view';
import { inputClass } from '@/components/ui';
import { FilterCheck, FilterSection, fieldLabel } from '@/components/discover/parts';

type Opt = { id: string | number; name: string };
type SP = Record<string, string | undefined>;

/**
 * Formulario de filtros del buscador del staff (servidor: GET a la misma URL, funciona sin JavaScript), agrupado en
 * secciones plegables como un buscador de scouting: deporte y posición, físico y origen, académico, objetivos y
 * verificación. Las secciones académica y de objetivos solo filtran a atletas que permiten filtrar esos bloques; el
 * texto lo dice. Nunca se filtra por presupuesto familiar.
 */
export function DiscoverFilters({ tx, sp, sports, positions, sport, hasNeed, isCollege, clearHref, action = '/app/recruit/discover', now = new Date(), locale = 'es' }: {
  tx: (s: string) => string; sp: SP; sports: Opt[]; positions: Opt[]; sport: string | undefined; hasNeed: boolean; isCollege: boolean;
  clearHref: string; action?: string; now?: Date; locale?: 'es' | 'en';
  /** @deprecated El contador sale ya de cada sección; se mantiene para no romper llamadas antiguas. */
  count?: number;
}) {
  // Países en el idioma de quien busca (en inglés, ordenados por su nombre inglés).
  const regionEn = locale === 'en' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  const countries: [string, string][] = regionEn
    ? ISO_COUNTRIES.map(([c, n]): [string, string] => [c, regionEn.of(c) ?? n]).sort((a, b) => a[1].localeCompare(b[1], 'en'))
    : ISO_COUNTRIES.map(([c, n]) => [c, n]);
  const thisYear = now.getUTCFullYear();
  const sorts: DiscoverSort[] = hasNeed ? ['fit', 'grad', 'recent'] : ['recent', 'grad'];
  const counts = sectionCounts(RECRUIT_SECTIONS, hasNeed ? { ...sp, sport: undefined } : sp);
  const title = (id: string) => tx(RECRUIT_SECTIONS.find((s) => s.id === id)!.title);
  const sel = (name: string, label: string, opts: [string, string][], all = tx('Todos'), extra?: { disabled?: boolean; hint?: string }) => (
    <label className={fieldLabel}>
      {label}{extra?.hint ? ` (${extra.hint})` : ''}
      <select name={name} defaultValue={sp[name] ?? ''} disabled={extra?.disabled} className={`${inputClass} mt-1`}>
        <option value="">{all}</option>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const check = (name: string, label: string) => <FilterCheck name={name} checked={sp[name] === '1'}>{label}</FilterCheck>;
  return (
    <form method="get" action={action} className="flex flex-col" aria-label={tx('Filtros de búsqueda')}>
      {sp.org && <input type="hidden" name="org" value={sp.org} />}
      {sp.need && <input type="hidden" name="need" value={sp.need} />}
      {sp.view && <input type="hidden" name="view" value={sp.view} />}
      <div className="space-y-3 border-b border-line p-4">
        <div className="relative">
          <label htmlFor="dq" className="sr-only">{tx('Buscar por nombre')}</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <input id="dq" name="q" defaultValue={sp.q} placeholder={tx('Nombre…')} className={`${inputClass} pl-9`} />
        </div>
        <label className={fieldLabel}>
          <span className="sr-only">{tx('Ordenar por')}</span>
          <select name="sort" defaultValue={sp.sort && sorts.includes(sp.sort as DiscoverSort) ? sp.sort : sorts[0]} aria-label={tx('Ordenar por')} className={inputClass}>
            {sorts.map((s) => <option key={s} value={s}>{tx('Ordenar:')} {tx(SORT_LABEL[s])}</option>)}
          </select>
        </label>
      </div>

      <FilterSection tx={tx} title={title('sport')} count={counts.sport}>
        {!hasNeed && sel('sport', tx('Deporte'), sports.map((s) => [String(s.id), s.name]))}
        {sel('position', tx('Posición'), positions.map((p) => [String(p.id), p.name]), tx('Todas'), { disabled: !sport, hint: sport ? undefined : tx('elige deporte') })}
        {sel('grad', tx('Promoción'), classYears(now).map((y) => [String(y), y < thisYear ? `${y} · ${tx('ya graduado')}` : String(y)]), tx('Todas'))}
      </FilterSection>
      <FilterSection tx={tx} title={title('body')} count={counts.body}>
        <label className={fieldLabel}>{tx('Altura mínima (cm)')}<input name="h" type="number" inputMode="numeric" min={140} max={230} defaultValue={sp.h} className={`${inputClass} mt-1`} /></label>
        {sel('country', tx('País'), countries)}
      </FilterSection>
      <FilterSection tx={tx} title={title('academics')} count={counts.academics}>
        <label className={fieldLabel}>{tx('GPA mínimo (estimado, escala 4.0)')}<input name="gpa" type="number" inputMode="decimal" min={0.5} max={4} step={0.1} defaultValue={sp.gpa} className={`${inputClass} mt-1`} /></label>
        {sel('eng', tx('Nivel de inglés'), ENGLISH_LEVELS.map((l) => [l, tx(ENGLISH_LABEL[l])]), tx('Cualquiera'))}
        {check('etest', tx('Con test de inglés (TOEFL, IELTS, Duolingo…)'))}
        {check('acad', tx('Académico documentado'))}
      </FilterSection>
      <FilterSection tx={tx} title={title('goals')} count={counts.goals}>
        {isCollege && sel('div', tx('División objetivo'), DIVISIONS.map((d) => [d, DIVISION_LABEL[d]]), tx('Cualquiera'))}
        {sel('start', tx('Incorporación'), startTerms(now).map((t) => [t, termLabel(t)]), tx('Cualquiera'))}
        {check('open', tx('Abierto a ofertas como las vuestras'))}
      </FilterSection>
      <FilterSection tx={tx} title={title('trust')} count={counts.trust}>
        {check('video', tx('Con vídeo'))}
        {check('vstats', tx('Estadísticas verificadas'))}
        {isCollege && check('ncaa', tx('Contacto NCAA ya abierto'))}
      </FilterSection>

      <p className="px-4 pt-3 text-[11px] leading-relaxed text-faint">{tx('Cada filtro solo se aplica a atletas que permiten filtrar ese dato; los menores no se filtran por nota. Nunca se filtra por presupuesto familiar.')}</p>
      <div className="sticky bottom-0 mt-2 flex items-center gap-3 border-t border-line bg-surface p-4">
        <button className="min-h-11 flex-1 rounded-full bg-brass px-5 text-sm font-semibold text-ink hover:bg-brass-soft">{tx('Aplicar filtros')}</button>
        <Link href={clearHref} className="text-sm font-medium text-muted underline underline-offset-4 hover:text-paper">{tx('Borrar todo')}</Link>
      </div>
    </form>
  );
}
