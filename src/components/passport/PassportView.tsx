import type { ReactNode } from 'react';
import { BadgeCheck, ExternalLink, Lock, Play, Target } from 'lucide-react';
import { formatHeight } from '@/lib/i18n/format';
import { makeT, type T } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';
import type { AthleteAcademics, AthleteGoals, AthleteProfile, AthleteVideo, CareerEntry, Visibility } from '@/lib/types';
import type { StatRow } from '@/lib/data/athlete';
import type { Readiness } from '@/lib/domain/readiness';
import {
  CAMPUS_LABEL, COUNTRY_NAME, EDUCATION_SYSTEM_LABEL, PATHWAY_LABEL, SCHOLARSHIP_LABEL, SCHOOL_SIZE_LABEL, SPORT_LEVEL_LABEL,
  VIDEO_KIND_LABEL, VISIBILITY_LABEL,
} from '@/lib/domain/passport';
import { LINK_KIND_LABEL, domainOf } from '@/lib/domain/labels';
import { classifyOfficialLink } from '@/lib/domain/official-sources';
import { initials } from '@/lib/domain/portfolio';
import { SPORT_TONE_CLASS, sportTone } from '@/lib/domain/sport-tone';
import { buildTimeline, heroStats, provenanceMix, provenanceOf, safeSourceUrl, showProvenanceDetail } from '@/lib/domain/passport-view';
import { ProvBadge, ProvLegend } from './ProvBadge';
import { PassportStats } from './PassportStats';
import { AchievementCard, CareerTimeline } from './CareerTimeline';
import { ReadinessPanel } from './ReadinessPanel';

/**
 * VIEW PASSPORT: la presentación del atleta (sin formularios). La misma pieza sirve para el enlace público,
 * la vista de un coach y la previsualización del propio atleta. Lo que la RLS no deja ver llega vacío
 * y se muestra como bloque privado, nunca como "sin datos" inventado.
 *
 * Ficha dic-2026: cabecera tipo «carta de jugador», cada dato con su etiqueta de origen (declarado, documento
 * verificado o confirmado por el club, con fecha y fuente si las hay), estadísticas por temporada con tabla,
 * trayectoria por años y, solo para el propio atleta, el desglose de «Passport listo».
 */
export interface PassportViewData {
  athleteId: string;
  name: string;
  country: string | null;
  photoUrl: string | null;
  age: number | null;
  profile: AthleteProfile;
  academics: AthleteAcademics | null;
  stats: StatRow[];
  languages: { language_code: string; level: string }[];
  achievements: { id: string; title: string; year: number | null; description: string | null; source: string; kind?: string; level?: string | null; created_at?: string | null }[];
  career: CareerEntry[];
  videos: AthleteVideo[];
  goals: AthleteGoals | null;
  links: { id: string; kind: string; url: string; verified: boolean }[];
  recs: { id: string; body: string; org: string; verified: boolean }[];
  sportName: string | null;
  position: string | null;
  position2: string | null;
}

const LANG_NAME: Record<string, string> = { es: 'Español', en: 'Inglés', ca: 'Valenciano', fr: 'Francés', de: 'Alemán', it: 'Italiano', pt: 'Portugués' };

function Section({ id, title, meta, children }: { id: string; title: string; meta?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="min-w-0 scroll-mt-24 border-t border-line pt-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h2 id={`${id}-t`} className="text-[1.75rem] leading-none text-paper sm:text-4xl">{title}</h2>
        {meta}
      </div>
      {children}
    </section>
  );
}

function Locked({ vis, what, tx }: { vis: Visibility; what: string; tx: T }) {
  return (
    <p className="flex items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-surface px-4 py-4 text-sm text-muted">
      <Lock className="h-4 w-4 shrink-0" aria-hidden />{tx(what)}: {vis === 'private' ? tx('privado') : `${tx('visible para')} ${tx(VISIBILITY_LABEL[vis]).toLowerCase()}`}.
    </p>
  );
}

const sideLabel = (d: AthleteProfile['dominant_side'], sport: string | null) => {
  if (!d) return null;
  const foot = sport === 'soccer' || sport === 'Fútbol';
  if (d === 'both') return foot ? 'Ambos pies' : 'Ambidiestro/a';
  return foot ? (d === 'left' ? 'Pie izquierdo' : 'Pie derecho') : d === 'left' ? 'Zurdo/a' : 'Diestro/a';
};

export function PassportView({ d, actions, mode = 'public', locale = 'es', readiness }: {
  d: PassportViewData;
  actions?: ReactNode;
  mode?: 'public' | 'owner' | 'preview';
  locale?: Locale;
  /** Solo para el propio atleta (modo «owner»): en cualquier otro modo se ignora. */
  readiness?: Readiness | null;
}) {
  const tx = makeT(locale);
  const en = locale === 'en';
  const regionEn = en ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
  const countryName = (c: string) => (regionEn ? regionEn.of(c) : COUNTRY_NAME[c]) ?? c;
  const statLabel = (s: StatRow) => (en ? s.sport_stat_definitions?.label_en : null) ?? s.sport_stat_definitions?.label_es;
  const num = (v: unknown) => (en ? String(v) : String(v).replace('.', ','));
  const p = d.profile;
  const a = d.academics;
  const featured = d.videos.find((v) => v.is_featured) ?? d.videos.find((v) => v.kind === 'highlight') ?? d.videos[0] ?? null;
  const otherVideos = d.videos.filter((v) => v.id !== featured?.id);

  // Ficha técnica del perfil: todo lo indica el propio atleta.
  const specs = ([
    [tx('Promoción'), p.graduation_year ? String(p.graduation_year) : null],
    [tx('Altura'), formatHeight(p.height_cm, en ? 'en' : 'es')],
    [tx('Peso'), p.weight_kg ? (en ? `${Math.round(p.weight_kg * 2.20462)} lb (${p.weight_kg} kg)` : `${p.weight_kg} kg`) : null],
    [tx('Dominante'), (() => { const v = sideLabel(p.dominant_side, p.sport_id); return v && tx(v); })()],
    [tx('Edad'), d.age != null ? String(d.age) : null],
    [tx('Nacionalidad'), p.nationality ? countryName(p.nationality) : d.country ? countryName(d.country) : null],
    [tx('Ciudad'), p.city],
    [tx('Experiencia'), p.years_experience != null ? tx(`${p.years_experience} años`) : null],
  ] as [string, string | null][]).filter(([, v]) => v) as [string, string][];

  const english = a ? [
    a.cambridge_level && `Cambridge ${a.cambridge_level.toUpperCase()}`,
    a.toefl_score != null && `TOEFL ${a.toefl_score}`,
    a.ielts_score != null && `IELTS ${num(a.ielts_score)}`,
    a.duolingo_score != null && `Duolingo ${a.duolingo_score}`,
    !a.cambridge_level && a.toefl_score == null && a.ielts_score == null && a.duolingo_score == null && a.english_test && a.english_test !== 'none' && `${a.english_test.toUpperCase()} ${a.english_score ?? ''}`.trim(),
  ].filter(Boolean) as string[] : [];
  const hasGrade = Boolean(a && (a.gpa != null || a.grade_display));
  const hasTests = Boolean(a && (a.sat_score != null || a.act_score != null));

  // Fecha y enlace de la fuente de cada dato: el atleta siempre; los demás, solo en fichas de mayores de edad.
  const provDetail = showProvenanceDetail(mode === 'owner' ? 'owner' : 'public', d.age);
  const top = heroStats(d.stats, 3);
  const timeline = buildTimeline({ career: d.career, achievements: d.achievements, current: { team: p.current_team, league: p.league } });
  const teams = timeline.stops.flatMap((s) => s.items).filter((i) => i.kind === 'team');
  const academicAch = d.achievements.filter((x) => x.kind === 'academic');
  const hasSportTimeline = timeline.stops.length > 0 || timeline.undated.length > 0;

  // Cuántos datos de cada origen hay en la ficha (leyenda y sello de la cabecera).
  const mix = provenanceMix([
    ...d.stats.map((s) => s.source),
    ...d.achievements.map((x) => x.source),
    ...(hasGrade ? [a?.gpa_source] : []),
    ...(english.length ? [a?.english_source] : []),
    ...(hasTests ? [a?.tests_source] : []),
    ...teams.map(() => 'self_reported'),
    ...d.languages.map(() => 'self_reported'),
    ...specs.map(() => 'self_reported'),
  ]);

  const tone = sportTone(d.sportName ?? p.sport_id);
  const targets = (d.goals?.pathways?.length ? d.goals.pathways : p.target_divisions).slice(0, 5);
  const showReadiness = mode === 'owner' && readiness;
  const hasLinks = d.links.length > 0 || d.recs.length > 0;
  const nav: [string, string][] = [
    ['origen', tx('Origen de los datos')], ['estadisticas', tx('Estadísticas')], ['trayectoria', tx('Trayectoria')], ['academico', tx('Estudios')],
    ['video', tx('Vídeo')], ['objetivos', tx('Objetivos')], ...(hasLinks ? [['verificacion', tx('Enlaces y recomendaciones')] as [string, string]] : []),
  ];

  const videoCard = (v: AthleteVideo, big: boolean) => {
    const href = safeSourceUrl(v.url);
    const title = v.title ?? tx(VIDEO_KIND_LABEL[v.kind]);
    const meta = [tx(VIDEO_KIND_LABEL[v.kind]), v.season && !(v.title ?? '').includes(v.season) ? v.season : null, href && domainOf(href)].filter(Boolean).join(' | ');
    const body = (
      <>
        <span className={`flex shrink-0 items-center justify-center rounded-full bg-brass text-ink ${big ? 'h-14 w-14' : 'h-10 w-10'}`}><Play className={big ? 'h-6 w-6 translate-x-0.5' : 'h-4 w-4 translate-x-px'} aria-hidden /></span>
        <span className="min-w-0 flex-1">
          {big && <span className="block text-xs font-semibold text-muted">{tx('Vídeo destacado')}</span>}
          <span className={`block font-semibold text-paper [overflow-wrap:anywhere] ${big ? 'text-lg' : ''}`}>{title}</span>
          <span className="block text-xs text-muted">{meta}</span>
        </span>
        {href && <ExternalLink className="h-4 w-4 shrink-0 text-muted" aria-hidden />}
      </>
    );
    const cls = `flex items-center gap-4 rounded-2xl border bg-surface ${big ? 'border-line-strong p-5' : 'border-line p-4'}`;
    return href
      ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={`${cls} transition-colors hover:border-brass`}>{body}</a>
      : <div className={cls}>{body}</div>;
  };

  return (
    <article className="pv-sheet overflow-hidden rounded-[28px] ring-1 ring-line" lang={locale}>
      {/* ===== CABECERA: carta de jugador ===== */}
      <header className="pv-hero relative overflow-hidden px-5 pb-7 pt-5 sm:px-8 sm:pb-9 sm:pt-7">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Gala Passport</span>
          {mix.backed > 0
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-xs font-bold text-night"><BadgeCheck className="h-3.5 w-3.5" aria-hidden />{en ? `${mix.backed} of ${mix.total} data points backed` : `${mix.backed} de ${mix.total} datos con respaldo`}</span>
            : <span className="rounded-full border border-line-strong px-3 py-1 text-xs text-muted">{tx('Datos declarados por el atleta')}</span>}
        </div>

        <div className="relative mt-6 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-7 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <div className={`relative col-start-1 row-start-1 aspect-[4/5] w-full self-start overflow-hidden rounded-2xl ring-1 ring-white/15 sm:row-span-3 ${d.photoUrl ? 'bg-surface-2' : SPORT_TONE_CLASS[tone]}`}>
            {d.photoUrl
              // eslint-disable-next-line @next/next/no-img-element -- URL firmada de corta duración
              ? <img src={d.photoUrl} alt={en ? `Photo of ${d.name}` : `Foto de ${d.name}`} className="absolute inset-0 h-full w-full object-cover" />
              : (<>
                <span className="court-lines absolute inset-0 opacity-70" aria-hidden />
                <span className="absolute left-3 top-2 font-display text-3xl text-white sm:left-4 sm:top-3 sm:text-5xl" aria-hidden>{initials(d.name)}</span>
                {p.graduation_year && <span className="absolute -bottom-2 right-1.5 font-display text-[4.25rem] leading-none text-white/25 sm:-bottom-4 sm:text-[7.5rem]" aria-hidden>’{String(p.graduation_year).slice(2)}</span>}
              </>)}
          </div>

          <h1 className="col-span-2 row-start-2 text-[2.6rem] leading-[0.9] text-paper [overflow-wrap:anywhere] sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:text-6xl lg:text-7xl">{d.name}</h1>

          <div className="col-start-2 row-start-1 min-w-0 self-end sm:row-start-2 sm:self-start">
            {(d.position || d.position2) && <p className="text-base font-semibold text-lime">{[d.position, d.position2].filter(Boolean).join(' / ')}</p>}
            {d.sportName && <p className="text-sm text-muted">{d.sportName}</p>}
            {(p.current_team || p.league || p.competitive_level) && (
              <p className="mt-2 text-sm text-paper">
                <span className="font-semibold">{p.current_team ?? tx('Equipo')}</span>
                {[p.league, p.competitive_level].filter(Boolean).length > 0 && <span className="text-muted">, {[p.league, p.competitive_level].filter(Boolean).join(', ')}</span>}
              </p>
            )}
          </div>

          {specs.length > 0 && (
            <div className="col-span-2 row-start-3 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-3">
              <dl className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
                {specs.map(([k, v]) => (
                  <div key={k} className="min-w-0 border-t border-line-strong pt-2">
                    <dt className="text-[11px] font-semibold text-muted">{k}</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-paper [overflow-wrap:anywhere]">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3"><ProvBadge id="pf-perfil" source="self_reported" date={p.updated_at} dateKind="profile" detail={provDetail} locale={locale} /></div>
            </div>
          )}
        </div>

        {p.headline && <p className="relative mt-6 max-w-3xl text-lg leading-snug text-paper">{p.headline}</p>}

        {top.length > 0 && (
          <div className="relative mt-7 border-t border-line-strong pt-5">
            <p className="text-xs font-semibold text-muted">{tx('Temporada')} {top[0].season}</p>
            <dl className="mt-3 grid gap-4 sm:grid-cols-3 sm:gap-8">
              {top.map((s, i) => (
                <div key={s.id} className="grid min-w-0 grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 sm:flex sm:flex-col sm:items-start">
                  <dt className="col-start-2 row-start-1 text-sm text-muted sm:order-2 sm:mt-1">{statLabel(s)}</dt>
                  <dd className={`col-start-1 row-span-2 row-start-1 font-display text-[2.4rem] leading-none tabular-nums sm:order-1 sm:text-6xl ${i === 0 ? 'text-lime' : 'text-paper'}`}>
                    {num(s.value)}{s.sport_stat_definitions?.unit === '%' && <span className="text-xl">%</span>}
                  </dd>
                  <dd className="col-start-2 row-start-2 sm:order-3"><ProvBadge id={`h-${s.id}`} source={s.source} date={s.created_at} url={s.source_url} detail={provDetail} locale={locale} /></dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {(p.open_to_opportunities || targets.length > 0) && (
          <div className="relative mt-6 flex flex-wrap items-center gap-2">
            {p.open_to_opportunities && <span className="inline-flex items-center gap-1.5 rounded-full bg-paper/10 px-3 py-1.5 text-xs font-semibold text-paper"><span className="live-dot" aria-hidden />{tx('Abierto/a a oportunidades')}</span>}
            {targets.map((x) => <span key={x} className="rounded-full border border-lime/50 px-3 py-1.5 text-xs text-lime">{PATHWAY_LABEL[x] ? tx(PATHWAY_LABEL[x]) : x}</span>)}
          </div>
        )}
        {actions && <div className="no-print relative mt-6">{actions}</div>}
      </header>

      <div className="space-y-8 px-5 py-8 sm:px-8 sm:py-10">
        <nav aria-label={tx('Secciones del Passport')} className="no-print flex flex-wrap gap-1.5">
          {nav.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-brass hover:text-paper">{label}</a>
          ))}
        </nav>

        {showReadiness && <ReadinessPanel readiness={readiness} locale={locale} />}

        <ProvLegend mix={mix} detail={provDetail} locale={locale} />

        {/* ===== ESTADÍSTICAS ===== */}
        <Section id="estadisticas" title={tx('Estadísticas')}>
          {d.stats.length
            ? <PassportStats stats={d.stats} detail={provDetail} locale={locale} />
            : mode === 'public' && p.stats_visibility !== 'public' ? <Locked vis={p.stats_visibility} what="Estadísticas" tx={tx} /> : <p className="text-sm text-muted">{tx('Aún no hay estadísticas.')}</p>}
        </Section>

        {/* ===== TRAYECTORIA (equipos y logros por año) ===== */}
        <Section id="trayectoria" title={tx('Trayectoria')}>
          {hasSportTimeline
            ? <CareerTimeline stops={timeline.stops} undated={timeline.undated} countryName={countryName} detail={provDetail} locale={locale} />
            : mode === 'public' && p.sport_visibility !== 'public' ? <Locked vis={p.sport_visibility} what="Trayectoria" tx={tx} /> : <p className="text-sm text-muted">{tx('Sin trayectoria añadida.')}</p>}
        </Section>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10">
          {/* ===== ACADÉMICO ===== */}
          <Section id="academico" title={tx('Estudios')}>
            {a ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-surface p-4">
                  <p className="text-xs font-semibold text-muted">{tx('Centro')}</p>
                  <p className="mt-1 font-semibold text-paper">{a.school_name ?? '—'}</p>
                  <p className="text-xs text-muted">{a.education_system ? tx(EDUCATION_SYSTEM_LABEL[a.education_system as keyof typeof EDUCATION_SYSTEM_LABEL]) : tx('Sistema no indicado')}</p>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-4">
                  <p className="text-xs font-semibold text-muted">{tx('Nota media')}</p>
                  {/* Se muestra en su sistema original: no convertimos notas internacionales a GPA sin un método fiable. */}
                  <p className="mt-1 font-display text-3xl leading-none text-paper">{a.grade_display ?? (a.gpa != null ? `${num(a.gpa)} / ${a.gpa_scale}` : '—')}</p>
                  {hasGrade && <div className="mt-3"><ProvBadge id="ac-nota" source={a.gpa_source} date={a.updated_at} dateKind="academics" detail={provDetail} locale={locale} /></div>}
                </div>
                <div className="rounded-2xl border border-line bg-surface p-4">
                  <p className="text-xs font-semibold text-muted">{tx('Inglés')}</p>
                  <p className="mt-1 font-display text-3xl leading-none text-paper">{english[0] ?? '—'}</p>
                  {english.length > 1 && <p className="mt-1 text-xs text-muted">{english.slice(1).join(', ')}</p>}
                  {english.length > 0 && <div className="mt-3"><ProvBadge id="ac-ingles" source={a.english_source} date={a.updated_at} dateKind="academics" detail={provDetail} locale={locale} /></div>}
                </div>
                <div className="rounded-2xl border border-line bg-surface p-4">
                  <p className="text-xs font-semibold text-muted">{tx('Exámenes EE. UU.')}</p>
                  <p className="mt-1 font-display text-3xl leading-none text-paper">{[a.sat_score != null && `SAT ${a.sat_score}`, a.act_score != null && `ACT ${a.act_score}`].filter(Boolean).join(', ') || '—'}</p>
                  {hasTests && <div className="mt-3"><ProvBadge id="ac-tests" source={a.tests_source} date={a.updated_at} dateKind="academics" detail={provDetail} locale={locale} /></div>}
                </div>
              </div>
            ) : mode === 'public' ? <Locked vis={p.academics_visibility} what="Información académica" tx={tx} /> : <p className="text-sm text-muted">{tx('Sin datos académicos.')}</p>}
            {d.languages.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-semibold text-paper">{tx('Idiomas')}</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {d.languages.map((l) => <li key={l.language_code} className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-paper">{(en ? new Intl.DisplayNames(['en'], { type: 'language' }).of(l.language_code) : LANG_NAME[l.language_code]) ?? l.language_code.toUpperCase()}: {l.level === 'native' ? tx('Nativo') : l.level.toUpperCase()}</li>)}
                </ul>
                <div className="mt-2"><ProvBadge id="ac-idiomas" source="self_reported" detail={provDetail} locale={locale} /></div>
              </div>
            )}
            {academicAch.length > 0 && (
              <ul className="mt-5 space-y-3">
                {academicAch.map((x) => (
                  <li key={x.id}>
                    <AchievementCard a={{ title: x.title, achKind: 'academic', level: x.level ?? null, source: provenanceOf(x.source), createdAt: x.created_at ?? null, year: x.year }} badgeId={`ac-${x.id}`} showYear detail={provDetail} locale={locale} />
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* ===== VÍDEO (solo enlaces) ===== */}
          <Section id="video" title={tx('Vídeo')}>
            {featured ? (
              <div className="space-y-3">
                {videoCard(featured, true)}
                {otherVideos.length > 0 && (
                  <ul className="space-y-2">{otherVideos.slice(0, 6).map((v) => <li key={v.id}>{videoCard(v, false)}</li>)}</ul>
                )}
                <ProvBadge id="vd-enlaces" source="self_reported" detail={provDetail} locale={locale} />
              </div>
            ) : p.videos_visibility && mode === 'public' && d.videos.length === 0 && p.videos_visibility !== 'public'
              ? <Locked vis={p.videos_visibility} what="Vídeos" tx={tx} />
              : <p className="text-sm text-muted">{tx('Aún no hay vídeos en este Passport.')}</p>}
          </Section>
        </div>

        {/* ===== OBJETIVOS ===== */}
        <Section id="objetivos" title={tx('Qué busca')}>
          {d.goals ? (
            <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
              <div>
                <ul className="flex flex-wrap gap-2">{d.goals.pathways.map((x) => <li key={x} className="rounded-full bg-brass px-3 py-1.5 text-xs font-semibold text-ink">{PATHWAY_LABEL[x] ? tx(PATHWAY_LABEL[x]) : x}</li>)}</ul>
                {d.goals.intended_majors.length > 0 && <p className="mt-4 text-sm text-muted"><Target className="mr-1.5 inline h-4 w-4 text-brass" aria-hidden />{tx('Quiere estudiar:')} <span className="text-paper">{d.goals.intended_majors.join(', ')}</span></p>}
                <div className="mt-4"><ProvBadge id="ob-objetivos" source="self_reported" detail={provDetail} locale={locale} /></div>
              </div>
              <dl className="grid grid-cols-2 gap-x-5 gap-y-3 text-sm sm:grid-cols-3">
                {([
                  [tx('Países'), d.goals.countries.map((c) => countryName(c)).join(', ')],
                  [tx('Regiones'), d.goals.regions.join(', ')],
                  [tx('Incorporación'), d.goals.start_term],
                  [tx('Nivel deportivo'), d.goals.sport_level && tx(SPORT_LEVEL_LABEL[d.goals.sport_level])],
                  [tx('Universidad'), d.goals.school_size && tx(SCHOOL_SIZE_LABEL[d.goals.school_size])],
                  ['Campus', d.goals.campus_setting && tx(CAMPUS_LABEL[d.goals.campus_setting])],
                  [tx('Beca'), d.goals.scholarship_need && tx(SCHOLARSHIP_LABEL[d.goals.scholarship_need])],
                ] as [string, string | null][]).filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="min-w-0 border-t border-line pt-2"><dt className="text-xs font-semibold text-muted">{k}</dt><dd className="text-paper">{v}</dd></div>
                ))}
              </dl>
            </div>
          ) : mode === 'public' ? <Locked vis={p.goals_visibility} what="Objetivos" tx={tx} /> : <p className="text-sm text-muted">{tx('Sin objetivos definidos.')}</p>}
        </Section>

        {/* ===== ENLACES OFICIALES Y RECOMENDACIONES ===== */}
        {hasLinks && (
          <Section id="verificacion" title={tx('Enlaces y recomendaciones')}>
            {d.links.length > 0 && (
              <ul className="space-y-2">
                {d.links.map((l) => {
                  const href = safeSourceUrl(l.url);
                  const official = classifyOfficialLink(l.url);
                  return (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
                      <span className="text-paper">
                        {official?.label ?? (LINK_KIND_LABEL[l.kind] ? tx(LINK_KIND_LABEL[l.kind]) : l.kind)}
                        {official && <span className="ml-2 rounded-full border border-line-strong px-2 py-0.5 text-[11px] text-muted">{tx('Fuente oficial')}</span>}
                      </span>
                      <span className="flex min-w-0 items-center gap-2">
                        {href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-brass hover:underline">{domainOf(href)}<ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden /></a> : null}
                        {l.verified
                          ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-ok"><BadgeCheck className="h-4 w-4" aria-hidden />{tx('Enlace verificado')}</span>
                          : <span className="text-xs text-muted">{tx('(sin verificar)')}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {d.recs.length > 0 && (
              <ul className={`grid gap-4 md:grid-cols-2 ${d.links.length ? 'mt-6' : ''}`}>
                {d.recs.map((r) => (
                  <li key={r.id} className="rounded-2xl border border-line bg-surface p-5">
                    <p className="text-[15px] leading-relaxed text-paper">“{r.body}”</p>
                    <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-brass">{r.org}{r.verified && <BadgeCheck className="h-4 w-4" aria-label={tx('Club verificado')} />}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {p.bio && (
          <Section id="sobre-mi" title={tx('Sobre mí')}>
            <p className="max-w-3xl whitespace-pre-line leading-relaxed text-paper">{p.bio}</p>
          </Section>
        )}

        <p className="border-t border-line pt-6 text-xs text-muted">{tx('Cada dato indica su origen: declarado por el atleta, documentado o verificado por una organización autorizada. The Gala Alliance no garantiza admisión, beca ni contrato.')}</p>
      </div>
    </article>
  );
}
