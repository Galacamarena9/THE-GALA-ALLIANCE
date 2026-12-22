import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { loadPortfolio } from '@/lib/data/portfolio';
import { loadAgencyCases } from '@/lib/data/agency-cases';
import { representationAlerts, type PortfolioEntry } from '@/lib/domain/portfolio';
import {
  DONE_DAYS, UPCOMING_DAYS, athletesPreview, isRepresented, buildAttention, buildToday, pipelineCounts, summarize,
  type AgentHomeInput, type AgentHomeSummary, type AthletePreviewRow, type AttentionItem, type HomeAthlete, type TodayGroup,
} from '@/lib/domain/agent-home';
import type { AgencyPlanStatus } from '@/lib/domain/plan-limits';
import { EMPTY_COMMAND, buildCommandCenter, type CommandCenter, type HomeSource } from '@/lib/domain/command-center';

/**
 * Contrato del Inicio del agente: SOLO estos campos llegan a la página (y al HTML). Se construye con la sesión
 * del agente, así que la RLS limita cada fuente a su agencia y a sus permisos de representación
 * (ofertas: offers.view). Nunca incluye cuerpos de notas internas, datos de cumplimiento ni documentos.
 */
export interface AgentHomeData {
  state: 'ok' | 'no_agency' | 'error';
  agency: { name: string; verified: boolean } | null;
  summary: AgentHomeSummary;
  attention: AttentionItem[];
  /** TGA A.7 · «Hoy» por secciones (Urgente, Vencido, Para hoy, Próximo, Esperando a otros, Completado). */
  today: TodayGroup[];
  athletes: AthletePreviewRow[];
  pipeline: { id: string; label: string; count: number }[];
  /** Fuentes que no se han podido cargar: la página se muestra igualmente con un aviso y «—» donde falten datos. */
  partial: HomeSource[];
  /** Atletas con propuesta pendiente (esperando su respuesta). */
  pendingProposals: number;
  /** Prueba / plan de la agencia y cupo de atletas (null si no se ha podido leer: entonces no se avisa). */
  plan?: AgencyPlanStatus | null;
  /** Centro de mando: cifras, radar de oportunidades, agenda de 14 días, alertas y qué bloques tienen datos incompletos. */
  command: CommandCenter;
}

/** Estado del plan de una agencia (cualquier miembro puede leerlo). Si falla, null: el aviso simplemente no sale. */
export async function loadAgencyPlanStatus(orgId: string | undefined | null): Promise<AgencyPlanStatus | null> {
  if (!orgId) return null;
  try {
    const { data, error } = await (await createClient()).rpc('agency_plan_status', { p_org: orgId });
    if (error) return null;
    return ((data as AgencyPlanStatus[] | null) ?? [])[0] ?? null;
  } catch {
    return null;
  }
}

const EMPTY_SUMMARY: AgentHomeSummary = { athletes: 0, needAttention: 0, activeOpportunities: 0, offers: 0, deadlinesToday: 0 };

export interface AgentSources {
  agency: { id?: string; name: string; verified: boolean };
  input: AgentHomeInput;
  partial: AgentHomeData['partial'];
  entries: PortfolioEntry[];
}

/**
 * Fuentes compartidas del Inicio y de «Mis atletas» (misma proyección, misma RLS): null si no hay agencia.
 * Lanza si las representaciones no se pueden leer (sin ellas no hay cartera que mostrar: el Inicio y «Mis atletas»
 * enseñan su estado de error); las demás fuentes degradan a «parcial».
 */
export async function loadAgentSources(userId: string, now: Date = new Date()): Promise<AgentSources | null> {

    const portfolio = await loadPortfolio(userId);
    const ag = portfolio.agencies[0];
    if (!ag) return null;
    if (portfolio.failed.includes('representaciones')) throw new Error('No se han podido leer las representaciones');
    const agency = { id: ag.id, name: ag.name, verified: ag.verification_status === 'verified' };
    const partial: AgentHomeData['partial'] = [];
    if (portfolio.failed.includes('notas')) partial.push('seguimientos');
    if (portfolio.failed.includes('fichas')) partial.push('fichas de atletas');
    const supabase = await createClient();

    // Un atleta aparece una vez aunque tenga historial de varias representaciones: manda la vigente (activa de verdad),
    // luego la suspendida o en disputa, luego la pendiente; a igualdad, la más reciente (vienen ordenadas así).
    const rank = (a: Pick<HomeAthlete, 'status' | 'repStatus'>) => (a.status === 'active' ? (isRepresented(a) ? 3 : 2) : a.status === 'requested' ? 1 : 0);
    const byAthlete = new Map<string, HomeAthlete>();
    for (const e of portfolio.entries) {
      const status: HomeAthlete['status'] = e.status === 'active' ? 'active' : e.status === 'requested' ? 'requested' : 'other';
      const row: HomeAthlete = {
        id: e.athleteId, name: e.name, sportId: e.sportId, sportName: e.sportName, positionName: e.positionName,
        graduationYear: e.graduationYear, status, lastActivityAt: [e.lastNoteAt, e.respondedAt, e.createdAt].filter(Boolean).sort().at(-1) ?? null,
        activeSince: status === 'active' ? e.respondedAt ?? null : null,
        // Estado real: «Atletas representados», el radar y la ventana NCAA solo cuentan las representaciones activas de verdad.
        repStatus: e.dbStatus ?? null,
      };
      const prev = byAthlete.get(e.athleteId);
      if (prev && rank(prev) >= rank(row)) continue;
      byAthlete.set(e.athleteId, row);
    }
    const athletes = [...byAthlete.values()];
    const activeIds = athletes.filter((a) => a.status === 'active').map((a) => a.id);
    const sports = [...new Set(athletes.filter((a) => a.status === 'active' && a.sportId).map((a) => a.sportId!))];

    let cases: AgentHomeInput['cases'] = [];
    // Nombres de los miembros de la agencia (responsables): solo el nombre visible, nada más.
    const memberName = new Map<string, string>();
    try {
      const ac = await loadAgencyCases(userId);
      // Sin procesos no hay lista vacía que valga: se marca como parcial y la interfaz pone «—».
      if (ac.failed.includes('procesos')) partial.push('procesos');
      for (const list of ac.members.values()) for (const m of list) memberName.set(m.userId, m.name);
      cases = ac.cases.map((c) => ({
        id: c.id, athleteId: c.athleteId, institution: c.institutionName, stage: c.stage, nextAction: c.nextAction, nextActionDue: c.nextActionDue, updatedAt: c.updatedAt,
        owner: c.ownerName, createdAt: c.createdAt,
      }));
    } catch { if (!partial.includes('procesos')) partial.push('procesos'); }
    const openCaseIds = cases.filter((c) => c.stage !== 'committed' && c.stage !== 'closed').map((c) => c.id);
    const today = now.toISOString().slice(0, 10);

    const horizon = new Date(now.getTime() + UPCOMING_DAYS * 864e5).toISOString().slice(0, 10);
    const doneFrom = new Date(now.getTime() - (DONE_DAYS + 1) * 864e5).toISOString();
    const allCaseIds = cases.map((c) => c.id);
    // Los emails al coach se piden desde hace 60 días: los recientes van a «Esperando a otros», los de ≥ 10 días a «Vencido».
    const outreachFrom = new Date(now.getTime() - 60 * 864e5).toISOString();
    const TASK_COLS = 'id, case_id, title, due_date, assignee_id, done, done_at';
    const [offersRes, tasksRes, doneTasksRes, oppsRes, outreachRes] = await Promise.all([
      activeIds.length
        ? supabase.from('athlete_offers').select('id, athlete_id, university_name, aid_amount_usd, deadline, status').in('athlete_id', activeIds).limit(500)
        : Promise.resolve({ data: [], error: null }),
      openCaseIds.length
        ? supabase.from('recruiting_case_tasks').select(TASK_COLS).in('case_id', openCaseIds.slice(0, 500)).eq('done', false).not('due_date', 'is', null).lte('due_date', horizon).limit(500)
        : Promise.resolve({ data: [], error: null }),
      allCaseIds.length
        ? supabase.from('recruiting_case_tasks').select(TASK_COLS).in('case_id', allCaseIds.slice(0, 500)).eq('done', true).gte('done_at', doneFrom).limit(200)
        : Promise.resolve({ data: [], error: null }),
      sports.length
        ? supabase.from('opportunities').select('id, title, sport_id, graduation_years, deadline, created_at, division, type, organizations!inner(name, verification_status)')
            .eq('status', 'published').eq('organizations.verification_status', 'verified').in('sport_id', sports)
            .or(`deadline.is.null,deadline.gte.${today}`).order('created_at', { ascending: false }).limit(200)
        : Promise.resolve({ data: [], error: null }),
      openCaseIds.length
        ? supabase.from('case_outreach').select('id, case_id, sent_at').in('case_id', openCaseIds.slice(0, 500)).eq('status', 'sent').gte('sent_at', outreachFrom).limit(500)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (offersRes.error) partial.push('ofertas');
    if (tasksRes.error || doneTasksRes.error) partial.push('tareas');
    type RawTask = { id: string; case_id: string; title: string; due_date: string | null; assignee_id: string | null; done: boolean; done_at: string | null };
    const toTask = (t: RawTask) => ({ id: t.id, caseId: t.case_id, title: t.title, dueDate: t.due_date, assignee: t.assignee_id ? memberName.get(t.assignee_id) ?? null : null, done: t.done, doneAt: t.done_at });
    const statusByRep = new Map(portfolio.entries.map((e) => [e.repId, e.dbStatus]));
    if (oppsRes.error) partial.push('oportunidades');
    if (outreachRes.error) partial.push('envíos a coaches');

    const input: AgentHomeInput = {
      athletes,
      offers: ((offersRes.data ?? []) as { id: string; athlete_id: string; university_name: string; aid_amount_usd: number | null; deadline: string | null; status: string | null }[])
        .map((o) => ({ id: o.id, athleteId: o.athlete_id, university: o.university_name, aidUsd: o.aid_amount_usd, deadline: o.deadline, status: o.status ?? 'pending' })),
      cases,
      tasks: [...((tasksRes.data ?? []) as RawTask[]), ...((doneTasksRes.data ?? []) as RawTask[])].map(toTask),
      // Seguimientos abiertos y los hechos en los últimos días; nunca su texto (es interno de la agencia).
      followUps: portfolio.notes
        .filter((n) => n.kind === 'follow_up' && activeIds.includes(n.athlete_id) && (!n.done || (n.done_at != null && n.done_at >= doneFrom)))
        .map((n) => ({ id: n.id, athleteId: n.athlete_id, dueDate: n.due_date, owner: memberName.get(n.author_id) ?? null, doneAt: n.done ? n.done_at ?? today : null })),
      repAlerts: representationAlerts(portfolio.entries, now).map((r) => {
        const st = statusByRep.get(r.repId);
        return { athleteId: r.athleteId, text: r.text, daysLeft: r.daysLeft, severe: r.tone === 'danger', waitingOn: st === 'pending_guardian' ? 'family' as const : st === 'pending_review' ? 'gala' as const : null };
      }),
      opportunities: ((oppsRes.data ?? []) as unknown as { id: string; title: string; sport_id: string | null; graduation_years: number[] | null; deadline: string | null; created_at: string; division: string | null; type: string | null; organizations: { name: string } | null }[])
        .map((o) => ({ id: o.id, title: o.title, organization: o.organizations?.name ?? 'Organización verificada', sportId: o.sport_id, graduationYears: o.graduation_years ?? [], deadline: o.deadline, createdAt: o.created_at, division: o.division, type: o.type })),
      coachOutreach: ((outreachRes.data ?? []) as { id: string; case_id: string; sent_at: string | null }[])
        .filter((o) => o.sent_at).map((o) => ({ id: o.id, caseId: o.case_id, sentAt: o.sent_at as string })),
    };
    return { agency, input, partial, entries: portfolio.entries };
}

export async function loadAgentHome(userId: string, now: Date = new Date()): Promise<AgentHomeData> {
  const empty = (state: AgentHomeData['state'], agency: AgentHomeData['agency'] = null): AgentHomeData =>
    ({ state, agency, summary: EMPTY_SUMMARY, attention: [], today: buildToday({ athletes: [], offers: [], cases: [], tasks: [], followUps: [], repAlerts: [], opportunities: [] }, now, []), athletes: [], pipeline: pipelineCounts([]), partial: [], pendingProposals: 0, command: EMPTY_COMMAND });
  try {
    const src = await loadAgentSources(userId, now);
    if (!src) return empty('no_agency');
    const { agency, input, partial } = src;
    const athletes = input.athletes;
    const cases = input.cases;
    const attention = buildAttention(input, now);
    const plan = await loadAgencyPlanStatus(agency.id);
    return {
      state: 'ok', agency, attention,
      today: buildToday(input, now, attention),
      summary: summarize(input, attention, now),
      athletes: athletesPreview(input, attention),
      pipeline: pipelineCounts(cases),
      partial,
      pendingProposals: athletes.filter((a) => a.status === 'requested').length,
      plan,
      command: buildCommandCenter(input, now, partial),
    };
  } catch {
    return empty('error');
  }
}
