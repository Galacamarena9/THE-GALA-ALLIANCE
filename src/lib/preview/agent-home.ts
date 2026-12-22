/**
 * Inicio del agente con datos FICTICIOS (solo /preview, nunca en producción): misma lógica real
 * (buildAttention, summarize…) sobre la cartera y los procesos de ejemplo.
 */
import type { AgentHomeData } from '@/lib/data/agent-home';
import { representationAlerts, type PortfolioEntry } from '@/lib/domain/portfolio';
import { athletesPreview, buildAttention, buildToday, pipelineCounts, summarize, type AgentHomeInput } from '@/lib/domain/agent-home';
import { buildCommandCenter } from '@/lib/domain/command-center';
import { crmRows, type CrmEntry } from '@/lib/domain/athletes-crm';
import { previewCases, previewPortfolio } from './fixtures';

const now = Date.now();
const inDays = (d: number) => new Date(now + d * 864e5).toISOString().slice(0, 10);
const ago = (d: number) => new Date(now - d * 864e5).toISOString();

/** Entrada de ejemplo completa (cartera, procesos, ofertas, tareas, seguimientos y oportunidades). */
export function previewAgentHomeInput(): AgentHomeInput {
  return buildInput(previewPortfolio.entries, false);
}

export function previewAgentHome(variant: 'full' | 'empty' | 'partial' | 'partial_processes' | 'no_agency' | 'error' = 'full'): AgentHomeData {
  const entries = variant === 'empty' ? [] : previewPortfolio.entries;
  const input = variant === 'empty' ? buildInput(entries, true) : withCommandExtras(buildInput(entries, false));
  const athletes = input.athletes;
  const attention = buildAttention(input);
  const partial: AgentHomeData['partial'] = variant === 'partial' ? ['ofertas'] : variant === 'partial_processes' ? ['procesos'] : [];
  return {
    state: variant === 'no_agency' ? 'no_agency' : variant === 'error' ? 'error' : 'ok',
    agency: { name: 'Norte Sports Management', verified: true },
    summary: summarize(input, attention), attention, today: buildToday(input, new Date(), attention), athletes: athletesPreview(input, attention), pipeline: pipelineCounts(input.cases),
    partial, pendingProposals: athletes.filter((a) => a.status === 'requested').length,
    command: buildCommandCenter(input, new Date(), partial),
  };
}

/** Del estado de la base de datos a «quién tiene que moverse», igual que el cargador real. */
const repAlertsOf = (entries: PortfolioEntry[]) => representationAlerts(entries).map((r) => {
  const st = entries.find((e) => e.repId === r.repId)?.dbStatus;
  return { athleteId: r.athleteId, text: r.text, daysLeft: r.daysLeft, severe: r.tone === 'danger', waitingOn: st === 'pending_guardian' ? 'family' as const : st === 'pending_review' ? 'gala' as const : null };
});

/**
 * Solo el Inicio de ejemplo (ficticio): una representación que vence en 12 días, una propuesta que espera a la familia
 * y dos oportunidades más, para que el centro de mando enseñe cada pieza. No toca la entrada que usan otras pantallas.
 */
function withCommandExtras(input: AgentHomeInput): AgentHomeInput {
  const marked = previewPortfolio.entries
    .filter((e) => e.athleteId === 'a1' || e.athleteId === 'a4')
    .map((e): PortfolioEntry => (e.athleteId === 'a1' ? { ...e, dbStatus: 'active', endDate: inDays(12) } : { ...e, dbStatus: 'pending_guardian' }));
  return {
    ...input,
    repAlerts: [...input.repAlerts, ...repAlertsOf(marked)],
    opportunities: [
      ...input.opportunities,
      // Un college no puede publicar pruebas (COLLEGE_BLOCKED_OPPORTUNITY_TYPES): su ejemplo es un campus.
      { id: 'op2', title: 'Campus de fútbol femenino (ejemplo)', organization: 'College de ejemplo', sportId: 'football', graduationYears: [2026], deadline: inDays(9), createdAt: ago(12), division: 'ncaa_d2', type: 'camp_showcase' },
      { id: 'op3', title: 'Showcase de baloncesto (ejemplo)', organization: 'Academia de ejemplo', sportId: 'basketball', graduationYears: [], deadline: null, createdAt: ago(20), division: null, type: 'camp_showcase' },
    ],
  };
}

function buildInput(entries: typeof previewPortfolio.entries, empty: boolean): AgentHomeInput {
  const athletes = entries.map((e) => ({
    id: e.athleteId, name: e.name, sportId: e.sportId, sportName: e.sportName, positionName: e.positionName, graduationYear: e.graduationYear,
    status: (e.status === 'active' ? 'active' : e.status === 'requested' ? 'requested' : 'other') as 'active' | 'requested' | 'other', lastActivityAt: e.lastNoteAt ?? e.respondedAt,
    activeSince: e.status === 'active' ? e.respondedAt : null,
    repStatus: e.dbStatus ?? null,
  }));
  const cases = (empty ? [] : previewCases).map((c) => ({ id: c.id, athleteId: c.athleteId, institution: c.institutionName, stage: c.stage, nextAction: c.nextAction, nextActionDue: c.nextActionDue, updatedAt: c.updatedAt, owner: c.ownerName, createdAt: c.createdAt }));
  // Mismos procesos, oferta y tarea que el tablero (src/lib/preview/pipeline.ts): la demo cuenta una sola historia.
  return empty ? { athletes, offers: [], cases: [], tasks: [], followUps: [], repAlerts: [], opportunities: [] } : {
    athletes, cases,
    offers: [
      { id: 'o1', athleteId: 'a2', university: 'Harbor Tech', aidUsd: 18000, deadline: inDays(3), status: 'pending' },
      { id: 'o2', athleteId: 'a1', university: 'Northfield University', aidUsd: 22000, deadline: inDays(30), status: 'pending' },
    ],
    tasks: [
      { id: 't1', caseId: 'c2', title: 'Pedir el expediente traducido', dueDate: inDays(-2), assignee: 'Ana Gil' },
      { id: 't2', caseId: 'c5', title: 'Comparar coste neto con la familia', dueDate: inDays(0), assignee: 'Carlos Ruiz' },
      { id: 't3', caseId: 'c1', title: 'Grabar vídeo de tiro', dueDate: inDays(-3), assignee: 'Carlos Ruiz', done: true, doneAt: ago(1) },
    ],
    followUps: [
      { id: 'f1', athleteId: 'a3', dueDate: inDays(-1), owner: 'Carlos Ruiz' },
      { id: 'f2', athleteId: 'a2', dueDate: inDays(6), owner: 'Ana Gil' },
    ],
    repAlerts: repAlertsOf(entries),
    coachOutreach: [{ id: 'm1', caseId: 'c1', sentAt: ago(2) }],
    opportunities: [{ id: 'op1', title: 'Beca parcial de baloncesto masculino (ejemplo)', organization: 'Universidad de ejemplo', sportId: 'basketball', graduationYears: [2027], deadline: inDays(40), createdAt: ago(2), division: 'ncaa_d1', type: 'athletic_scholarship' }],
  };
}

/** «Mis atletas» con datos FICTICIOS: la cartera de ejemplo o `n` atletas generados (prueba de 50/100). */
export function previewCrmRows(n?: number) {
  // Solo deportes del piloto (baloncesto, fútbol y tenis): estos datos salen en la demo pública.
  const sports = [['basketball', 'Baloncesto', 'Base'], ['football', 'Fútbol', 'Delantero'], ['tennis', 'Tenis', null], ['basketball', 'Baloncesto', 'Alero'], ['football', 'Fútbol', 'Centrocampista']] as const;
  const countries = ['ES', 'AR', 'MX', 'PT', 'FR', 'IT'];
  const firsts = ['Lucía', 'Marcos', 'Sofía', 'Daniel', 'Nora', 'Álex', 'Irene', 'Pablo', 'Carla', 'Hugo'];
  const lasts = ['Martín', 'Kim', 'Vidal', 'Romero', 'Costa', 'Ferrer', 'Jiménez', 'Navarro', 'Ortega', 'Serra'];
  const entries: CrmEntry[] = n
    ? Array.from({ length: n }, (_, i) => {
        const s = sports[i % sports.length];
        return {
          athleteId: `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`, name: `${firsts[i % 10]} ${lasts[Math.floor(i / 10) % 10]} (ejemplo ${i + 1})`, avatarUrl: null,
          sportId: s[0], sportName: s[1], positionName: s[2], country: countries[i % countries.length], graduationYear: 2026 + (i % 3),
          status: i % 9 === 8 ? 'requested' : 'active', createdAt: ago(60 + i), respondedAt: ago(50 + (i % 30)), endedAt: null, lastNoteAt: i % 4 ? ago(i % 20) : null,
        } satisfies CrmEntry;
      })
    : previewPortfolio.entries.map((e) => ({ athleteId: e.athleteId, name: e.name, avatarUrl: e.avatarUrl, sportId: e.sportId, sportName: e.sportName, positionName: e.positionName, country: e.country, graduationYear: e.graduationYear, status: e.status, createdAt: e.createdAt, respondedAt: e.respondedAt, endedAt: e.endedAt, lastNoteAt: e.lastNoteAt }));
  const ids = entries.map((e) => e.athleteId);
  const stages = ['research', 'contacted', 'response_received', 'active_conversation', 'evaluation_visit', 'offer_discussion', 'committed'];
  const cases = n
    ? ids.flatMap((id, i) => (i % 5 === 4 ? [] : [{ id: `c-${i}`, athleteId: id, institution: `Universidad de ejemplo ${i % 12}`, stage: stages[i % stages.length], nextAction: i % 3 ? `Enviar vídeo a la universidad ${i % 12}` : null, nextActionDue: i % 3 ? inDays((i % 11) - 4) : null, updatedAt: ago(i % 15) }]))
    : previewAgentHomeInput().cases;
  const input: AgentHomeInput = n
    ? { athletes: entries.map((e) => ({ id: e.athleteId, name: e.name, sportId: e.sportId, sportName: e.sportName, positionName: e.positionName, graduationYear: e.graduationYear, status: e.status === 'active' ? 'active' : 'requested', lastActivityAt: e.lastNoteAt })),
        cases, offers: ids.filter((_, i) => i % 7 === 0).map((id, i) => ({ id: `o-${i}`, athleteId: id, university: 'Universidad de ejemplo', aidUsd: 15000, deadline: inDays(i % 9) })),
        tasks: [], followUps: [], repAlerts: [], opportunities: [] }
    : previewAgentHomeInput();
  const verification = ids.map((id, i) => ({ athleteId: id, verifiedStats: i % 2 === 0, video: i % 3 !== 1 }));
  return crmRows(entries, input, buildAttention(input), verification);
}
