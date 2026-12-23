import { I18nProvider } from '@/lib/i18n/client';
import { ServiceStatusCard } from '@/components/admin/ServiceStatusCard';
import { integrationStatus } from '@/lib/integrations';
import { previewServiceEnv } from '@/lib/preview/services';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ShellPreview } from '../ShellPreview';
import { PageHeader } from '@/components/ui';
import { previewAgentHome, previewCrmRows } from '@/lib/preview/agent-home';
import { AgentHomeView } from '@/app/app/AgentHome';
import { AthletesCrm } from '@/app/app/portfolio/AthletesCrm';
import { PortfolioImport, type InviteRow } from '@/app/app/portfolio/PortfolioImport';
import { CoachOutreach, type OutreachRow } from '@/components/agency/CoachOutreach';
import { coachEmailDraft } from '@/lib/domain/coach-outreach';
import { PlanUsage } from '@/components/agency/PlanUsage';
import { RecruitShell } from '@/components/recruit/RecruitShell';
import { RecruitDiscoverPreview, TalentDiscoverPreview } from '../DiscoverPreview';
import { previewSearchDemo } from '@/lib/preview/discover';
import { CompareTable } from '@/components/recruit/CompareTable';
import { OrganizationPublicView } from '@/components/OrganizationPublicView';
import { compareRows } from '@/lib/domain/recruit-search';
import { previewCompare, previewOrg, previewOrgOpps } from '@/lib/preview/coach-club';
import { getT } from '@/lib/i18n/server-t';
import { GuardianVerification } from '@/components/family/GuardianVerification';
import { GuardianReviewQueue } from '@/components/safety/GuardianReviewQueue';
import type { Cap } from '@/lib/domain/recruit';
import type { AgencyPlanStatus } from '@/lib/domain/plan-limits';
import { AutomationSettings } from '@/components/agency/AutomationSettings';
import { AutomationRunsCard } from '@/components/admin/AutomationRunsCard';
import { PREVIEW_NOW, previewAutomationAgencies, previewAutomationRuns } from '@/lib/preview/automations';
import { StartHere } from '@/components/onboarding/StartHere';
import { previewAgencyChecklist, previewRecruitChecklist } from '@/lib/preview/onboarding-checklist';

const PREVIEW_INVITES: InviteRow[] = [
  { id: 'i1', full_name: 'Lucía Marín', email: 'lucia@ejemplo.com', sport: 'Baloncesto', graduation_year: 2027, status: 'claimed', expires_at: '2027-01-01', created_at: '2026-11-20' },
  { id: 'i2', full_name: 'Pablo Ruiz', email: null, sport: 'Fútbol', graduation_year: 2027, status: 'opened', expires_at: '2027-01-01', created_at: '2026-11-20' },
  { id: 'i3', full_name: 'Irene Soler', email: 'irene@ejemplo.com', sport: 'Tenis', graduation_year: 2028, status: 'sent', expires_at: '2027-01-01', created_at: '2026-11-21' },
];
import { DEFAULT_CRM } from '@/lib/domain/athletes-crm';
import { Athlete360View } from '@/app/app/portfolio/[athleteId]/Athlete360View';
import { previewAthlete360 } from '@/lib/preview/athlete-360';
import { parseA360Tab } from '@/lib/domain/athlete-360';
import { OutreachView } from '@/app/app/admin/difusion/OutreachView';
import { GlobalView } from '@/app/app/admin/global/GlobalView';
import { parseGlobalTab } from '@/lib/domain/founder-bi';
import { previewGlobalFilters, previewGlobalOverview, previewRevenue, previewUsers } from '@/lib/preview/founder-bi';
import { SupportCenter } from '@/components/support/SupportCenter';
import { SupportQueueView } from '@/components/support/SupportQueueView';
import { ModerationQueueView } from '@/components/safety/ModerationQueueView';
import { previewAdminTickets, previewModerationQueue, previewUserTickets } from '@/lib/preview/support';
import { DEFAULT_SUPPORT_FILTERS } from '@/lib/domain/support';
import { DEFAULT_MODERATION_FILTERS } from '@/lib/domain/moderation-queue';
import { OutreachResponseView } from '@/app/difusion/[token]/OutreachResponseView';
import { previewOutreach } from '@/lib/preview/outreach';
import { DEFAULT_OUTREACH } from '@/lib/domain/outreach';
import { previewPortfolio, previewSports, previewCases } from '@/lib/preview/fixtures';
import { PipelineBoard } from '@/components/agency/PipelineBoard';
import { previewCaseDivisions, previewGradYears, previewPipelineActions } from '@/lib/preview/pipeline';
import { previewInbox, previewThreadContext } from '@/lib/preview/inbox';
import { AgentInboxView, ThreadContext } from '@/components/inbox/AgentInbox';
import { ROLE_SHORTCUTS, RoleHero, ShortcutTiles } from '@/components/RoleHero';
import { PlanUnlocks } from '@/components/PlanUnlocks';
import { AthleteCard } from '@/components/AthleteCard';
import { ProgressRing } from '@/components/ProgressRing';
import { MatchBreakdown } from '@/components/MatchBreakdown';
import { matchAthleteToOpportunity } from '@/lib/domain/match';
import { PassportView, type PassportViewData } from '@/components/passport/PassportView';
import { computeReadiness } from '@/lib/domain/readiness';
import { galaMatch } from '@/lib/domain/gala-match/engine';
import { AthleteCommandCenter } from '@/components/dashboard/AthleteCommandCenter';
import { previewCommandCenter, previewPipeline } from '@/lib/preview/command-center';
import { PipelineView } from '@/components/pipeline/PipelineView';
import { ConfidenceBadge, DimensionChips, MatchBreakdownV2, MatchScore } from '@/components/match/MatchParts';

/** Atleta FICTICIA para revisar el diseño del Passport sin datos reales. */
const demoPassport: PassportViewData = {
  athleteId: '00000000-0000-0000-0000-000000000000', name: 'Lucía Martínez', country: 'ES', photoUrl: null, age: 18,
  profile: {
    user_id: '0', headline: 'Base zurda, visión de juego y defensa al hombre. Busco NCAA D-I o D-II para estudiar Business.', bio: null,
    sport_id: 'basketball', primary_position_id: 1, secondary_position_id: 2, graduation_year: 2027, height_cm: 178, weight_kg: null, dominant_side: 'left',
    current_team: 'Club Ficticio Valencia', competitive_level: 'Junior nacional', league: 'Liga Junior Autonómica', years_experience: 9, city: 'Valencia', nationality: 'ES',
    target_divisions: ['ncaa_d1', 'ncaa_d2'], intended_major: 'Business', open_to_opportunities: true, highlight_video_url: null, username: 'lucia-martinez',
    profile_visibility: 'public', academics_visibility: 'verified_orgs', stats_visibility: 'public', sport_visibility: 'public', videos_visibility: 'members', goals_visibility: 'verified_orgs', updated_at: '2026-11-28T10:00:00Z',
  },
  academics: { athlete_id: '0', gpa: 8.7, gpa_scale: 10, grade_display: '8,7 / 10', education_system: 'es', school_name: 'IES Ficticio', english_test: null, english_score: null, cambridge_level: 'c1', toefl_score: null, ielts_score: null, duolingo_score: null, sat_score: null, act_score: null, school_year: 'bach_2', gpa_source: 'documented', english_source: 'documented', tests_source: 'self_reported', updated_at: '2026-10-14T09:30:00Z' },
  stats: [
    { id: 's1', season: '2025-26', value: 14.2, team: 'Club Ficticio Valencia', competition: 'Liga Junior', source: 'club_verified', source_url: 'https://club-ficticio.example/estadisticas', created_at: '2026-11-03T18:00:00Z', sport_stat_definitions: { code: 'ppg', label_es: 'Puntos por partido', unit: 'pts', sort_order: 1 } },
    { id: 's2', season: '2025-26', value: 5.1, team: 'Club Ficticio Valencia', competition: 'Liga Junior', source: 'club_verified', created_at: '2026-11-03T18:00:00Z', sport_stat_definitions: { code: 'apg', label_es: 'Asistencias por partido', unit: 'ast', sort_order: 3 } },
    { id: 's3', season: '2025-26', value: 41, team: 'Club Ficticio Valencia', competition: 'Liga Junior', source: 'self_reported', created_at: '2026-11-20T09:15:00Z', sport_stat_definitions: { code: 'fg_pct', label_es: '% tiro de campo', unit: '%', sort_order: 4 } },
    { id: 's4', season: '2025-26', value: 2.3, team: 'Club Ficticio Valencia', competition: 'Liga Junior', source: 'self_reported', sport_stat_definitions: { code: 'spg', label_es: 'Robos por partido', unit: 'rob', sort_order: 7 } },
    { id: 's5', season: '2024-25', value: 11.6, team: 'Club Ficticio Valencia', competition: 'Liga Junior', source: 'club_verified', created_at: '2025-06-12T17:40:00Z', sport_stat_definitions: { code: 'ppg', label_es: 'Puntos por partido', unit: 'pts', sort_order: 1 } },
    { id: 's6', season: '2024-25', value: 4.4, team: 'Club Ficticio Valencia', competition: 'Liga Junior', source: 'self_reported', created_at: '2025-06-12T17:40:00Z', sport_stat_definitions: { code: 'apg', label_es: 'Asistencias por partido', unit: 'ast', sort_order: 3 } },
    { id: 's7', season: '2024-25', value: 37, team: 'Club Ficticio Valencia', competition: 'Liga Junior', source: 'self_reported', created_at: '2025-06-12T17:40:00Z', sport_stat_definitions: { code: 'fg_pct', label_es: '% tiro de campo', unit: '%', sort_order: 4 } },
  ],
  languages: [{ language_code: 'es', level: 'native' }, { language_code: 'en', level: 'c1' }],
  achievements: [
    { id: 'a1', title: 'Campeonato autonómico junior', year: 2025, description: null, source: 'club_verified', kind: 'championship', level: 'regional', created_at: '2025-06-02T12:00:00Z' },
    { id: 'a2', title: 'Capitana del equipo', year: 2025, description: null, source: 'self_reported', kind: 'captaincy', level: 'club', created_at: '2025-09-15T12:00:00Z' },
    { id: 'a3', title: 'Matrícula de honor en 1.º de Bachillerato', year: 2025, description: null, source: 'documented', kind: 'academic', level: null, created_at: '2025-07-01T12:00:00Z' },
  ],
  career: [
    { id: 'c2', team: 'Club Ficticio Valencia', league: 'Liga Junior Autonómica', country: 'ES', season_from: '2024-25', season_to: null, role: 'Base titular', created_at: '2025-09-15T12:00:00Z' },
    { id: 'c1', team: 'Escuela Ficticia', league: 'Cadete', country: 'ES', season_from: '2021-22', season_to: '2023-24', role: 'Titular', created_at: '2025-09-15T12:00:00Z' },
  ],
  videos: [{ id: 'v1', kind: 'highlight', url: 'https://www.hudl.com/video/ejemplo', title: 'Highlights 2025-26', season: '2025-26', is_featured: true }],
  goals: { athlete_id: '0', pathways: ['ncaa_d1', 'ncaa_d2'], countries: ['US'], regions: ['Florida'], intended_majors: ['Business'], school_size: 'medium', sport_level: 'competitive', scholarship_need: 'partial', campus_setting: 'any', start_term: '2027-08' },
  links: [], recs: [], sportName: 'Baloncesto', position: 'Base', position2: 'Escolta',
};
/** «Passport listo» de la atleta ficticia, con la misma función que usa la app (nada inventado a mano). */
const demoReadiness = computeReadiness({
  profile: demoPassport.profile, academics: demoPassport.academics,
  statsCount: demoPassport.stats.length, languagesCount: demoPassport.languages.length, achievementsCount: demoPassport.achievements.length,
  hasFamilyLink: false, isMinor: false, hasAvatar: false, careerCount: demoPassport.career.length, videos: demoPassport.videos,
  verifiedStatsCount: demoPassport.stats.filter((s) => s.source === 'club_verified').length, verifiedLinksCount: 0, goals: demoPassport.goals,
});
import { PublicOpportunityView } from '@/app/oportunidades/[id]/View';
import { DiscoveryView } from '@/app/app/opportunities/discover/DiscoveryView';
import { previewDiscoveryCards, previewDiscoveryRoster } from '@/lib/preview/discovery';
import { TrialsBoard } from '@/components/trials/TrialsBoard';
import { TrialPanel } from '@/components/trials/TrialPanel';
import { FamilyTrialCenter } from '@/components/trials/FamilyTrialCenter';
import { FamilyHome, FamilyOnboarding } from '@/components/family/FamilyHome';
import { CostComparison } from '@/components/family/CostComparison';
import { ThreadPausedNotice } from '@/components/inbox/ThreadPausedNotice';
import { DiscomfortButton } from '@/components/inbox/DiscomfortButton';
import { familyNextAction } from '@/lib/domain/family';
import { previewFamilyChild, previewFamilyLinks, previewFamilyToday, previewScenarios } from '@/lib/preview/family';
import { previewTrials, previewTrialPanel, previewFamilyTrials, previewProgram } from '@/lib/preview/trials';
import { ProgramPanel } from '@/components/trials/ProgramPanel';
import type { PublicOpportunity } from '@/lib/data/public-opportunity';

// Oportunidad pública ficticia (organización y cifras inventadas solo para revisar el diseño).
const demoPublicOpp: PublicOpportunity = {
  id: '00000000-0000-0000-0000-000000000000', title: 'Beca parcial de baloncesto femenino (ejemplo)', type: 'athletic_scholarship', sport_id: 'basketball',
  position_ids: [], graduation_years: [2027, 2028], division: 'ncaa_d2', min_gpa_4: 2.5, english_required: 'TOEFL 79', location: 'Ohio, EE. UU.', start_term: 'Otoño 2027',
  places: 2, deadline: '2027-03-01', annual_cost_usd: 42000, aid_amount_usd: 28000, financial_source: 'organization_provided',
  description: 'Ejemplo ficticio para revisar el diseño. Buscamos bases y escoltas con buena lectura de juego.\nIncluye alojamiento en campus.',
  status: 'published', is_reviewed: false, updated_at: new Date().toISOString(),
  organizations: { name: 'Universidad de ejemplo', type: 'university', verification_status: 'verified', website: 'https://example.edu' },
};
/** La misma oportunidad ficticia para revisar el probador en inglés. */
const demoPublicOppEn: PublicOpportunity = {
  ...demoPublicOpp, title: "Partial women's basketball scholarship (example)", location: 'Ohio, USA', start_term: 'Fall 2027',
  description: "Fictional example to review the design. We're looking for point guards and shooting guards who read the game well.\nIncludes on-campus housing.",
  organizations: { ...demoPublicOpp.organizations, name: 'Example University' },
};

/**
 * Probador interno de pantallas con datos ficticios. Solo existe si ENABLE_PREVIEW=1
 * (nunca en producción): sirve para revisar el diseño de cada rol sin cuentas reales.
 */
export const metadata: Metadata = { title: 'Probador interno', robots: { index: false, follow: false } };

const SCREENS = ['admin-global', 'admin-global-segment', 'admin-global-revenue', 'admin-global-revenue-empty', 'admin-global-users', 'admin-global-users-support', 'admin-global-forbidden', 'agent-inbox', 'agent-thread', 'agent-thread-revoked', 'agent-discovery', 'agent-discovery-eligible', 'agent-discovery-empty', 'agent-discovery-forbidden', 'agent-discovery-error', 'agent-discovery-pick', 'admin-difusion', 'admin-difusion-empty', 'difusion-respuesta', 'difusion-hecho', 'athlete-360', 'athlete-360-empty', 'athlete-360-viewer', 'athlete-360-locked', 'portfolio-100', 'portfolio-empty', 'agent-home', 'agent-home-empty', 'agent-home-partial', 'agent-home-no-agency', 'agent-home-error', 'portfolio', 'athlete-home', 'coach-home', 'pipeline', 'pipeline-table', 'coach-outreach', 'plan-trial', 'plan-full', 'plan-none', 'recruit-shell', 'guardian-verify', 'guardian-pending', 'guardian-queue', 'match', 'opportunity', 'passport', 'galamatch', 'command-center', 'athlete-pipeline', 'club-trials', 'trial-club', 'trial-athlete', 'family-trials', 'program-athlete', 'family-home', 'family-costs', 'family-costs-eur', 'thread-minor-paused', 'thread-org-paused', 'family-welcome', 'shell-agent', 'shell-athlete', 'shell-university', 'shell-operations', 'recruit-discover', 'recruit-discover-cards', 'recruit-discover-empty', 'talent-discover', 'recruit-compare', 'org-public', 'agency-automations', 'agency-automations-viewer', 'agency-automations-empty', 'agency-automations-error', 'admin-automations', 'admin-automations-empty', 'soporte', 'soporte-vacio', 'soporte-error', 'admin-soporte', 'admin-soporte-vacio', 'admin-moderacion', 'admin-moderacion-vacio', 'admin-moderacion-error', 'onboarding-agency', 'onboarding-agency-done', 'onboarding-agency-hidden', 'onboarding-coach', 'onboarding-coach-done', 'servicios-estado', 'servicios-estado-completo', 'agent-home-partial-processes', 'passport-menor-publico'] as const;

// Gala Match con el motor real y datos ficticios: un Passport completo y otro con muchos datos ausentes.
const demoOpp = { sport_id: 'basketball', position_ids: [1], graduation_years: [2027], division: 'ncaa_d2' as const, min_gpa_4: 2.5, english_required: 'TOEFL 80', annual_cost_usd: 40000, aid_amount_usd: 30000 };
const demoFull = matchAthleteToOpportunity({ sport_id: 'basketball', primary_position_id: 1, secondary_position_id: null, graduation_year: 2027, target_divisions: ['ncaa_d1'], annual_budget_usd: 8000 }, { gpa: 8, gpa_scale: 10, english_test: 'toefl', english_score: '92' }, demoOpp);
const demoThin = matchAthleteToOpportunity({ sport_id: 'basketball', primary_position_id: null, secondary_position_id: null, graduation_year: 2027, target_divisions: [], annual_budget_usd: null }, null, demoOpp);

export default async function PreviewPage({ params, searchParams }: { params: Promise<{ screen: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.ENABLE_PREVIEW !== '1') notFound();
  const { screen } = await params;
  if (!(SCREENS as readonly string[]).includes(screen)) notFound();
  // QA coach #18: el probador respeta el idioma (cookie tga_lang o navegador), como la app real.
  const tx = await getT();
  const locale = tx.locale;
  const d = previewPortfolio;
  if (screen.startsWith('shell-')) {
    const role = ({ 'shell-agent': 'agent', 'shell-athlete': 'athlete', 'shell-university': 'university', 'shell-operations': 'admin' } as const)[screen as 'shell-agent'];
    const people = role === 'agent' ? [...new Map(d.entries.map((e) => [e.athleteId, e])).values()].map((e) => ({ href: `/app/portfolio/${e.athleteId}`, label: e.name, kind: 'Atleta', desc: e.sportName ?? '' })) : [];
    return <ShellPreview role={role} people={people} demo={previewSearchDemo} />;
  }
  if (screen === 'difusion-respuesta' || screen === 'difusion-hecho') {
    return <OutreachResponseView token={'a'.repeat(64)} preview={{ organizationName: 'Agencia de ejemplo', status: 'invited', valid: true }} ask="accept" done={screen === 'difusion-hecho' ? 'accepted' : null} demo />;
  }
  return (
    <I18nProvider locale={locale}>
    <div className="min-h-dvh bg-ink px-5 py-8 sm:px-8 lg:px-10" lang={locale}>
      <div className="mx-auto max-w-6xl">
        {screen.startsWith('agency-automations') && <PageHeader kicker="Agencia" title="Avisos automáticos" description="Qué recordatorios recibe tu equipo sin que nadie tenga que acordarse. Solo avisamos a quien ya tiene acceso al atleta." />}
        {screen.startsWith('agency-automations') && (
          <AutomationSettings
            agencies={screen === 'agency-automations-empty' ? [] : previewAutomationAgencies(screen === 'agency-automations-viewer' ? 'viewer' : 'admin')}
            state={screen === 'agency-automations-error' ? 'error' : 'ok'}
          />
        )}
        {screen.startsWith('servicios-estado') && <PageHeader kicker="Operaciones Gala" title="Cumplimiento" description="Ejemplo con datos ficticios: estado de las conexiones." />}
        {screen.startsWith('servicios-estado') && <ServiceStatusCard items={integrationStatus(previewServiceEnv(screen === 'servicios-estado-completo'))} />}
        {screen.startsWith('admin-automations') && <PageHeader kicker="Operaciones Gala" title="Automatizaciones" description="Ejemplo con datos ficticios." />}
        {screen.startsWith('admin-automations') && <AutomationRunsCard runs={screen === 'admin-automations-empty' ? [] : previewAutomationRuns()} now={PREVIEW_NOW} />}
        {screen === 'agent-inbox' && <AgentInboxView groups={previewInbox()} />}
        {(screen === 'agent-thread' || screen === 'agent-thread-revoked') && (
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div><PageHeader kicker="Conversación" title="Norte Sports Management" description="Conversación de ejemplo (probador)." />
              {screen === 'agent-thread-revoked' ? <p className="mt-6 text-sm text-muted" data-testid="composer-locked">No puedes escribir en esta conversación: la representación ya no está activa.</p> : <p className="mt-6 text-sm text-muted" data-testid="composer">Escribe un mensaje…</p>}
            </div>
            <ThreadContext d={previewThreadContext(screen === 'agent-thread-revoked' ? 'revoked' : 'ok')} />
          </div>
        )}
        {screen.startsWith('agent-discovery') && (() => {
          const roster = previewDiscoveryRoster;
          const sports = [{ id: 'basketball', name: 'Baloncesto' }, { id: 'soccer', name: 'Fútbol' }];
          if (screen === 'agent-discovery-pick') return <DiscoveryView roster={roster} sports={sports} athlete={null} state="pick" demo />;
          if (screen === 'agent-discovery-forbidden' || screen === 'agent-discovery-error') return <DiscoveryView roster={roster} sports={sports} athlete={roster[0]} state={screen === 'agent-discovery-error' ? 'error' : 'forbidden'} demo />;
          const all = screen === 'agent-discovery-empty' ? [] : previewDiscoveryCards();
          const eligibleOnly = screen === 'agent-discovery-eligible';
          const cards = eligibleOnly ? all.filter((c) => c.eligible) : all;
          return (
            <DiscoveryView roster={roster} sports={sports} athlete={roster[0]} state="ok" demo cards={cards} hiddenIneligible={all.length - cards.length}
              filters={{ sport: 'basketball', ...(eligibleOnly ? { eligible: true as const } : {}) }} activeSearchId="00000000-0000-4000-8000-00000000c001"
              searches={[{ id: '00000000-0000-4000-8000-00000000c001', label: 'NCAA con beca', href: '/app/opportunities/discover', newCount: cards.filter((c) => c.isNew).length }]} />
          );
        })()}
        {(screen === 'guardian-verify' || screen === 'guardian-pending') && (
          <div className="mx-auto max-w-3xl">
            <GuardianVerification linkId="00000000-0000-4000-8000-000000000001" athleteId="00000000-0000-4000-8000-000000000002" athleteName={locale === 'en' ? 'Lucía (fictional)' : 'Lucía (ficticia)'} state={screen === 'guardian-verify' ? 'needs_attestation' : 'pending_review'} locale={locale} />
          </div>
        )}
        {screen === 'guardian-queue' && (
          <div className="mx-auto max-w-3xl">
            <PageHeader kicker="Admin" title="Trust & Safety" />
            <GuardianReviewQueue rows={[
              { link_id: '00000000-0000-4000-8000-000000000011', parent_name: 'Marta G. (ficticia)', athlete_name: 'Lucía (ficticia)', relationship: 'mother', attested_at: new Date().toISOString(), auto_checks_ok: true },
              { link_id: '00000000-0000-4000-8000-000000000012', parent_name: 'Álex R. (ficticio)', athlete_name: 'Hugo (ficticio)', relationship: 'legal_guardian', attested_at: new Date().toISOString(), auto_checks_ok: false },
            ]} />
          </div>
        )}
        {(screen === 'recruit-discover' || screen === 'recruit-discover-cards' || screen === 'recruit-discover-empty') && <RecruitDiscoverPreview tx={tx} screen={screen} sp={await searchParams} />}
        {screen === 'talent-discover' && <TalentDiscoverPreview tx={tx} sp={await searchParams} />}
        {screen === 'recruit-compare' && <CompareTable people={previewCompare} rows={compareRows(previewCompare, tx)} caption={tx('Comparación de atletas')} />}
        {screen === 'org-public' && <OrganizationPublicView org={previewOrg} opportunities={previewOrgOpps} tx={tx} locale={tx.locale} />}
        {(screen === 'onboarding-agency' || screen === 'onboarding-agency-done' || screen === 'onboarding-agency-hidden') && (
          <AgentHomeView displayName="Carlos Ruiz" tx={tx} data={previewAgentHome(screen === 'onboarding-agency-done' ? 'full' : 'empty')}
            startHere={<StartHere view={previewAgencyChecklist(screen === 'onboarding-agency-done' ? 'done' : screen === 'onboarding-agency-hidden' ? 'hidden' : 'half')} tx={tx} />} />
        )}
        {(screen === 'onboarding-coach' || screen === 'onboarding-coach-done') && (
          <>
            <PageHeader kicker={tx('Club o universidad · Hoy')} title={`${tx('Hola')}, Marta`} size="hero" />
            <RecruitShell
              active="/app/recruit"
              orgs={[]}
              org={{ id: 'demo', name: 'Demo State University', type: 'university', verification_status: screen === 'onboarding-coach-done' ? 'verified' : 'unverified', institution_id: null, division: 'ncaa_d1', role: 'head_coach', program_ids: [], verified: screen === 'onboarding-coach-done', caps: new Set<Cap>(['discover', 'shortlist', 'candidates', 'needs', 'tasks']) }}
            >
              <StartHere view={previewRecruitChecklist(screen === 'onboarding-coach-done' ? 'done' : 'half')} tx={tx} />
            </RecruitShell>
          </>
        )}
        {screen === 'recruit-shell' && (
          <RecruitShell
            active="/app/recruit/discover"
            orgs={[]}
            org={{ id: 'demo', name: 'Demo State University', type: 'university', verification_status: 'pending', institution_id: null, division: 'ncaa_d1', role: 'head_coach', program_ids: [], verified: false, caps: new Set<Cap>(['discover', 'shortlist', 'candidates', 'needs', 'tasks']) }}
          >
            <p>—</p>
          </RecruitShell>
        )}
        {(screen === 'plan-trial' || screen === 'plan-full' || screen === 'plan-none') && (() => {
          const now = new Date();
          const plan: Record<string, AgencyPlanStatus> = {
            'plan-trial': { source: 'trial', plan_code: 'agent_team', trial_ends_at: new Date(now.getTime() + 12 * 864e5).toISOString(), athletes_limit: 100, athletes_used: 18, seats_limit: 5, seats_used: 2 },
            'plan-full': { source: 'subscription', plan_code: 'agent_solo', trial_ends_at: null, athletes_limit: 25, athletes_used: 25, seats_limit: 1, seats_used: 1 },
            'plan-none': { source: 'none', plan_code: null, trial_ends_at: new Date(now.getTime() - 3 * 864e5).toISOString(), athletes_limit: 0, athletes_used: 7, seats_limit: 0, seats_used: 2 },
          };
          return <div className="mx-auto max-w-2xl"><PageHeader kicker="Cuenta" title="Facturación" /><PlanUsage status={plan[screen]} now={now} /></div>;
        })()}
        {screen === 'coach-outreach' && (() => {
          const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
          const rows: OutreachRow[] = [
            { id: '00000000-0000-0000-0000-0000000c0001', toEmail: 'coach@harbor.edu', subject: 'European basketball prospect – Lucía Marín (class of 2027)', status: 'sent', sentAt: ago(12), repliedAt: null, note: null, createdAt: ago(12), views: 0, lastViewedAt: null, linkActive: true },
            { id: '00000000-0000-0000-0000-0000000c0002', toEmail: 'assistant@lakeside.edu', subject: 'European basketball prospect – Lucía Marín (class of 2027)', status: 'replied', sentAt: ago(9), repliedAt: ago(4), note: 'Quiere ver un partido completo', createdAt: ago(9), views: 3, lastViewedAt: ago(5), linkActive: true },
            { id: '00000000-0000-0000-0000-0000000c0003', toEmail: 'coach@ridge.edu', subject: 'European basketball prospect – Lucía Marín (class of 2027)', status: 'draft', sentAt: null, repliedAt: null, note: null, createdAt: ago(0), views: 0, lastViewedAt: null, linkActive: true },
          ];
          const draft = coachEmailDraft({ athleteName: 'Lucía Marín', minor: false, sportId: 'basketball', gradYear: 2027, position: 'Point guard', institutionName: 'Harbor Tech', coachName: null, agencyName: 'Agencia de ejemplo', senderName: 'Ana Gil' });
          return (
            <div className="mx-auto max-w-2xl" data-testid="coach-outreach">
              <CoachOutreach caseId="00000000-0000-0000-0000-0000000ca5e1" canSend blockedReason={null} contacts={[{ id: '00000000-0000-0000-0000-0000000c0c01', name: 'Coach Reed · Harbor Tech', email: 'coach@harbor.edu' }]}
                defaultContactId={null} draft={draft} rows={rows} now={new Date().toISOString()} ncaaNote={null} />
            </div>
          );
        })()}
        {(screen === 'pipeline' || screen === 'pipeline-table') && <PageHeader kicker="Agencia" title="Procesos" description="Cada atleta con cada universidad, en un solo sitio." />}
        {(screen === 'pipeline' || screen === 'pipeline-table') && (
          <PipelineBoard cases={previewCases} view={screen === 'pipeline' ? 'board' : 'table'} sportName={new Map(previewSports.map((s) => [s.id, s.name_es]))} actions={previewPipelineActions()} canMove={new Set(previewCases.map((c) => c.agencyId))}
            gradYearOf={previewGradYears()} divisionOf={previewCaseDivisions} demo />
        )}
        {screen.startsWith('agent-home') && <AgentHomeView displayName="Carlos Ruiz" tx={tx} data={previewAgentHome(({ 'agent-home': 'full', 'agent-home-empty': 'empty', 'agent-home-partial': 'partial', 'agent-home-partial-processes': 'partial_processes', 'agent-home-no-agency': 'no_agency', 'agent-home-error': 'error' } as const)[screen as 'agent-home'])} />}
        {(screen === 'athlete-home' || screen === 'coach-home') && (
          <div className="space-y-6">
            <RoleHero
              role={screen === 'athlete-home' ? 'athlete' : 'coach'}
              locale={locale}
              firstName={screen === 'athlete-home' ? 'Lucía' : 'Marta'}
              status={tx('2 pasos por completar')}
              next={{ label: screen === 'athlete-home' ? tx('Apúntate a tu primera beca') : tx('Explora el escaparate de atletas'), href: screen === 'athlete-home' ? '/app/opportunities' : '/app/discover' }}
              stats={screen === 'athlete-home' ? [{ label: tx('Passport listo'), value: 82, suffix: '%' }, { label: tx('Primeros pasos'), value: 3, note: tx('de 5') }, { label: tx('Avisos sin leer'), value: 2 }] : [{ label: tx('Primeros pasos'), value: 2, note: tx('de 4') }, { label: tx('Avisos sin leer'), value: 1 }]}
            />
            <ShortcutTiles items={ROLE_SHORTCUTS[screen === 'athlete-home' ? 'athlete' : 'coach']!} locale={locale} />
            {screen === 'athlete-home' && <div className="flex items-center gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-6"><ProgressRing value={82} label="Passport listo" /><p className="font-display text-[28px] font-bold uppercase text-paper">En marcha</p></div>}
            {screen === 'athlete-home' && <PlanUnlocks plan="family_core" locale={locale} />}
            {screen === 'coach-home' && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {([['Lucía Ferrer', 'basketball', 'ES', 'Base', 2027, 178], ['Marco Sanz', 'soccer', 'IT', 'Delantero', 2028, 183], ['Inés Costa', 'tennis', 'PT', 'Individual', 2027, 171]] as const).map(([n, sp, cc, pos, gy, h], i) => (
                  <AthleteCard key={n} locale={locale} a={{ user_id: `demo-${i}`, display_name: n, country: cc, headline: tx('Ejemplo ficticio para revisar el diseño.'), sport_id: sp, primary_position_id: null, graduation_year: gy, height_cm: h, current_team: tx('Club de ejemplo'), competitive_level: null, target_divisions: ['ncaa_d1'], open_to_opportunities: true, has_video: i !== 1 }} sportName={tx(sp === 'basketball' ? 'Baloncesto' : sp === 'soccer' ? 'Fútbol' : 'Tenis')} positionName={tx(pos)} />
                ))}
              </div>
            )}
          </div>
        )}
        {screen === 'athlete-pipeline' && <PageHeader kicker="Recruiting" title={tx('Mi pipeline')} />}
        {screen === 'athlete-pipeline' && <PipelineView rows={previewPipeline} f={{ view: 'board', sort: 'urgency' }} athlete="" params={{}} editable locale={locale} />}
        {screen === 'command-center' && <AthleteCommandCenter d={previewCommandCenter} firstName="Lucía" isMinor={false} />}
        {screen === 'passport' && <PassportView d={demoPassport} mode="owner" locale={locale} readiness={demoReadiness} />}
        {/* Lo que ve un club verificado en la ficha de una menor (ficticia): origen sí; fecha, fuente y «Passport listo» no. */}
        {screen === 'passport-menor-publico' && <PassportView d={{ ...demoPassport, age: 16 }} mode="public" locale={locale} />}
        {screen === 'galamatch' && (() => {
          const m = galaMatch(
            { sport_id: 'basketball', primary_position_id: 1, secondary_position_id: 2, graduation_year: 2027, pathways: ['ncaa_d1', 'ncaa_d2'], countries: ['US'], regions: ['Florida'], intended_majors: ['Business'], school_size: 'medium', sport_level: 'competitive', campus_setting: 'urban', scholarship_need: 'partial', annual_budget_usd: 30000, gpa: 8.7, gpa_scale: 10, education_system: 'es', has_english_certificate: false, has_highlight: true, has_full_game: false, verified_stats: 0 },
            { kind: 'institution', id: 'demo', name: 'Universidad Ficticia', state: 'FL', sports_offered: ['basketball'], division: 'ncaa_d2', association: 'ncaa', athletic_source: 'manual_admin', ownership: 'private_nonprofit', locale: 'city', enrollment: 9000, cost_attendance_usd: 38000, tuition_in_state_usd: 28000, tuition_out_of_state_usd: 28000, program_cips: ['5214'] },
          );
          return (<div className="space-y-6"><div className="flex items-center gap-4"><MatchScore m={m} size="lg" /><div><p className="font-display text-3xl font-bold uppercase text-paper">Universidad Ficticia</p><ConfidenceBadge m={m} /><div className="mt-2"><DimensionChips m={m} /></div></div></div><MatchBreakdownV2 m={m} /></div>);
        })()}
        {screen === 'club-trials' && <div className="mx-auto max-w-xl"><PageHeader kicker="Recruiting" title="Trials" description={tx('Próximos trials, candidaturas por revisar y seguimiento después de cada prueba.')} /><TrialsBoard trials={previewTrials} locale={locale} /></div>}
        {screen === 'trial-club' && <div className="mx-auto max-w-xl space-y-4"><TrialPanel {...previewTrialPanel} locale={locale} me={null} asClub asFamily={false} preview={false} filterHref={(f) => `/preview/trial-club?pf=${f}`} /></div>}
        {screen === 'trial-athlete' && <div className="mx-auto max-w-xl space-y-4"><TrialPanel {...previewTrialPanel} locale={locale} me="00000000-0000-0000-0000-00000000a001" registrations={[]} applications={[]} asClub={false} asFamily={false} preview={false} /></div>}
        {screen === 'program-athlete' && <div className="mx-auto max-w-xl space-y-4"><ProgramPanel {...previewProgram} me="00000000-0000-0000-0000-00000000a001" applications={[]} asClub={false} asFamily locale={locale} /></div>}
        {screen === 'family-trials' && <div className="mx-auto max-w-xl"><FamilyTrialCenter items={previewFamilyTrials} locale={locale} /></div>}
        {screen === 'family-welcome' && <FamilyOnboarding name={previewFamilyLinks[0].name} scopes={previewFamilyLinks[0].scopes} locale={locale} />}
        {screen === 'family-home' && (
          <FamilyHome links={previewFamilyLinks} current={previewFamilyLinks[0]} home={previewFamilyChild} today={previewFamilyToday} locale={locale}
            action={familyNextAction({ today: previewFamilyToday, approvals: previewFamilyChild.approvals, deadlines: previewFamilyChild.deadlines, offers: [], incompleteCosts: 1, missingDocuments: 2, hasAthlete: true }, tx, locale)}
            switchHref={(id) => `/preview/family-home?child=${id}`} />
        )}
        {screen === 'family-costs' && <PageHeader kicker="Coste real" title="¿Cuánto nos costaría de verdad?" description="Coste publicado, ayuda confirmada y lo que todavía no se sabe, opción por opción. Preferimos decir «falta información» a darte una cifra falsa." />}
        {screen === 'family-costs' && <CostComparison scenarios={previewScenarios} budget={{ amount: 15000, currency: 'USD' }} canDelete={false} />}
        {/* Tipo de cambio ficticio, solo para revisar el diseño (en la app lo escribe la familia con su fecha y su fuente). */}
        {screen === 'family-costs-eur' && <CostComparison scenarios={previewScenarios} budget={{ amount: 15000, currency: 'USD' }} fx={{ eurPerUsd: 0.9, date: '2026-11-20', source: 'Ejemplo ficticio' }} canDelete={false} />}
        {screen === 'thread-minor-paused' && <div className="space-y-4"><ThreadPausedNotice side="athlete" /><DiscomfortButton requestId="00000000-0000-0000-0000-000000000000" /></div>}
        {screen === 'thread-org-paused' && <ThreadPausedNotice side="organization" />}
        {screen === 'opportunity' && <PublicOpportunityView o={locale === 'en' ? demoPublicOppEn : demoPublicOpp} sport={tx('Baloncesto')} positions={[tx('Base'), tx('Escolta')]} locale={locale} />}
        {screen === 'match' && (
          <div className="grid gap-5 md:grid-cols-2">
            {[demoFull, demoThin].map((m, i) => <section key={i} className="rounded-[var(--radius-card)] border border-line bg-surface p-6"><MatchBreakdown match={m} locale={locale} /></section>)}
          </div>
        )}
        {screen.startsWith('admin-global') && await (async () => {
          const sp = await searchParams;
          const tab = screen === 'admin-global' ? parseGlobalTab(sp.tab)
            : screen.startsWith('admin-global-revenue') ? 'ingresos' : screen.startsWith('admin-global-users') ? 'usuarios' : 'resumen';
          const segmented = screen === 'admin-global-segment';
          const sports = [{ id: 'basketball', name: 'Baloncesto' }, { id: 'soccer', name: 'Fútbol' }, { id: 'tennis', name: 'Tenis' }];
          if (screen === 'admin-global-forbidden') return <GlobalView tab="resumen" filters={previewGlobalFilters()} sports={sports} overview={{ ok: false, reason: 'forbidden' }} aviso={null} demo />;
          return (
            <GlobalView tab={tab} filters={previewGlobalFilters(segmented)} sports={sports} demo aviso={null}
              overview={{ ok: true, data: previewGlobalOverview(segmented) }}
              revenue={{ ok: true, data: previewRevenue(screen === 'admin-global-revenue-empty') }}
              users={{ canSearch: true, canSuspend: screen !== 'admin-global-users-support', query: 'ejemplo', rows: previewUsers(), error: null }} />
          );
        })()}
        {screen.startsWith('soporte') && (
          <div className="mx-auto max-w-4xl"><SupportCenter tickets={screen === 'soporte' ? previewUserTickets() : []} error={screen === 'soporte-error'} tx={tx} locale={locale} demo /></div>
        )}
        {screen.startsWith('admin-soporte') && <SupportQueueView rows={screen === 'admin-soporte' ? previewAdminTickets() : []} filters={DEFAULT_SUPPORT_FILTERS} aviso={null} demo />}
        {screen.startsWith('admin-moderacion') && <ModerationQueueView rows={screen === 'admin-moderacion' ? previewModerationQueue() : []} filters={DEFAULT_MODERATION_FILTERS} aviso={null} error={screen === 'admin-moderacion-error'} demo />}
        {screen.startsWith('admin-difusion') && (
          <OutreachView rows={screen === 'admin-difusion-empty' ? [] : previewOutreach()} filters={DEFAULT_OUTREACH} aviso={null} emailReady={false} demo />
        )}
        {screen.startsWith('athlete-360') && (
          <Athlete360View
            data={previewAthlete360(screen === 'athlete-360-empty' ? 'empty' : screen === 'athlete-360-viewer' ? 'viewer' : screen === 'athlete-360-locked' ? 'no-permissions' : 'full')}
            tab={parseA360Tab((await searchParams).tab).tab}
            userId="me"
          />
        )}
        {screen.startsWith('portfolio') && <AthletesCrm rows={screen === 'portfolio-100' ? previewCrmRows(100) : screen === 'portfolio-empty' ? [] : previewCrmRows()} initial={DEFAULT_CRM} agency={{ name: 'Norte Sports Management', verified: true }} importPanel={<PortfolioImport agencyId="00000000-0000-4000-8000-000000000001" agencyName="Norte Sports Management" invites={screen === 'portfolio-empty' ? [] : PREVIEW_INVITES} existing={screen === 'portfolio-empty' ? [] : previewCrmRows().map((r) => ({ full_name: r.name, email: null, graduation_year: r.intake }))} />} />}
      </div>
    </div>
    </I18nProvider>
  );
}
