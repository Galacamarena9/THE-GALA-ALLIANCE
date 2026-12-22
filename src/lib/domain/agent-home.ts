import { NO_REPLY_DAYS } from './coach-outreach.ts';
import { formatUsd } from '../i18n/format.ts';
import { CASE_PHASES } from './agency-cases.ts';
/**
 * Prompt 5 · Inicio del agente (Command Center). Lógica pura y determinista: prioridades, resumen, pipeline
 * y vista previa de la cartera. Recibe solo la proyección segura (ver AgentHomeInput) y nunca notas
 * internas de scouting ni datos de cumplimiento: solo hechos operativos (fechas, fases, títulos de tareas).
 */

export type AttentionKind = 'offer_expiring' | 'overdue' | 'university_reply' | 'visit' | 'new_opportunity';
/** Tipos extra de «Hoy» por secciones (no cuentan en «Necesita atención»). */
export type TodayKind = AttentionKind | 'case_action' | 'task' | 'follow_up' | 'representation' | 'waiting_reply' | 'waiting_case' | 'waiting_offer' | 'waiting_proposal' | 'done_task' | 'done_follow_up' | 'done_case';
export type DueState = 'overdue' | 'today' | 'soon' | 'upcoming' | 'new';

/** Orden de la especificación: una oferta que caduca gana a todo; una oportunidad nueva va la última. */
export const ATTENTION_RANK: Record<AttentionKind, number> = {
  offer_expiring: 1, overdue: 2, university_reply: 3, visit: 4, new_opportunity: 5,
};
export const ATTENTION_LABEL: Record<AttentionKind, string> = {
  offer_expiring: 'Oferta que caduca', overdue: 'Vencido', university_reply: 'Respuesta de universidad',
  visit: 'Visita o entrevista', new_opportunity: 'Oportunidad nueva',
};

export interface AttentionItem {
  key: string;
  kind: AttentionKind;
  rank: number;
  athleteId: string;
  athleteName: string;
  title: string;
  context: string;
  due: string | null;
  dueState: DueState;
  /** Universidad u organización implicada (si la hay). */
  organization?: string | null;
  /** Miembro de la agencia responsable (dueño del proceso, asignado de la tarea o autor del seguimiento). */
  owner?: string | null;
  /** Exactamente una acción principal por elemento. */
  cta: { label: string; href: string };
}

/**
 * `status` agrupa estados: «active» incluye también las representaciones suspendidas o en disputa (siguen en la cartera).
 * `repStatus`: estado real en la base de datos de esa representación (active, suspended, disputed…); sin dato se trata como activa.
 * `activeSince`: cuándo aceptó la representación activa (para «+N en 30 días»; sin dato no se cuenta).
 */
export interface HomeAthlete { id: string; name: string; sportId: string | null; sportName: string | null; positionName: string | null; graduationYear: number | null; status: 'active' | 'requested' | 'other'; lastActivityAt: string | null; activeSince?: string | null; repStatus?: string | null }

/** Representación vigente de verdad: activa y ni suspendida ni en disputa. Solo estos atletas cuentan como representados y reciben encajes. */
export function isRepresented(a: Pick<HomeAthlete, 'status' | 'repStatus'>): boolean {
  return a.status === 'active' && (a.repStatus == null || a.repStatus === 'active');
}
export interface HomeOffer { id: string; athleteId: string; university: string; aidUsd: number | null; deadline: string | null; /** pending | accepted | declined | expired (sin dato = pendiente). */ status?: string }
export interface HomeCase { id: string; athleteId: string; institution: string; stage: string; nextAction: string | null; nextActionDue: string | null; updatedAt: string; owner?: string | null; createdAt?: string | null }
export interface HomeTask { id: string; caseId: string; title: string; dueDate: string | null; assignee?: string | null; done?: boolean; doneAt?: string | null }
export interface HomeFollowUp { id: string; athleteId: string; dueDate: string | null; owner?: string | null; doneAt?: string | null }
/** `waitingOn`: la representación espera a la familia (aprobación de tutor) o a Gala (revisión); null si le toca a la agencia. */
export interface HomeRepAlert { athleteId: string; text: string; daysLeft: number | null; severe: boolean; waitingOn?: 'family' | 'gala' | null }
/** `division` y `type` son datos de la propia oportunidad (no del atleta): explican por qué encaja. */
export interface HomeOpportunity { id: string; title: string; organization: string; sportId: string | null; graduationYears: number[]; deadline: string | null; createdAt: string; division?: string | null; type?: string | null }

export interface AgentHomeInput {
  athletes: HomeAthlete[];
  offers: HomeOffer[];
  cases: HomeCase[];
  tasks: HomeTask[];
  followUps: HomeFollowUp[];
  repAlerts: HomeRepAlert[];
  opportunities: HomeOpportunity[];
  /** Ciclo 2 · emails a coaches enviados que siguen sin respuesta. */
  coachOutreach?: { id: string; caseId: string; sentAt: string }[];
}

export const OFFER_WINDOW_DAYS = 7;
export const REPLY_WINDOW_DAYS = 7;
export const VISIT_WINDOW_DAYS = 14;
export const NEW_OPP_DAYS = 7;
const FINAL = new Set(['committed', 'closed']);

const day = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => day(new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5));
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);

export function dueStateOf(due: string | null, today: string): DueState {
  if (!due) return 'upcoming';
  if (due < today) return 'overdue';
  if (due === today) return 'today';
  return daysBetween(today, due) <= 3 ? 'soon' : 'upcoming';
}

export function dueText(due: string | null, today: string): string {
  if (!due) return 'Sin fecha';
  const n = daysBetween(today, due);
  if (n < 0) return n === -1 ? 'Venció ayer' : `Venció hace ${-n} días`;
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  return `En ${n} días`;
}

/** Oportunidades que encajan con algún atleta representado (isRepresented): mismo deporte y (si la oportunidad lo fija) su promoción. */
export function matchingOpportunities(opps: HomeOpportunity[], athletes: HomeAthlete[], today: string) {
  const active = athletes.filter(isRepresented);
  return opps
    .filter((o) => !o.deadline || o.deadline >= today)
    .map((o) => ({ o, who: active.filter((a) => a.sportId && a.sportId === o.sportId && (!o.graduationYears.length || (a.graduationYear != null && o.graduationYears.includes(a.graduationYear)))) }))
    .filter((x) => x.who.length > 0);
}

/**
 * «Necesita atención» en orden determinista:
 * 1. ofertas que caducan en ≤ 7 días · 2. vencidos (próxima acción, tarea, seguimiento o representación que vence en ≤ 7 días)
 * · 3. respuestas de universidad (≤ 7 días) · 4. visitas o entrevistas (≤ 14 días) · 5. oportunidades nuevas que encajan (≤ 7 días).
 * Dentro de cada grupo: fecha más próxima primero, luego nombre del atleta, luego clave (orden total y estable).
 */
export function buildAttention(input: AgentHomeInput, now: Date = new Date()): AttentionItem[] {
  const today = day(now);
  const name = new Map(input.athletes.map((a) => [a.id, a.name]));
  const caseById = new Map(input.cases.map((c) => [c.id, c]));
  const items: AttentionItem[] = [];
  const push = (i: Omit<AttentionItem, 'rank' | 'athleteName'> & { athleteName?: string }) =>
    items.push({ ...i, rank: ATTENTION_RANK[i.kind], athleteName: i.athleteName ?? name.get(i.athleteId) ?? 'Atleta' });

  const ownerFor = (athleteId: string, org: string) =>
    input.cases.find((c) => c.athleteId === athleteId && !FINAL.has(c.stage) && c.institution.toLowerCase() === org.toLowerCase())?.owner ?? null;
  for (const o of input.offers) {
    if (o.status && o.status !== 'pending') continue;
    if (!o.deadline || o.deadline < today || o.deadline > addDays(today, OFFER_WINDOW_DAYS)) continue;
    push({ key: `offer:${o.id}`, kind: 'offer_expiring', athleteId: o.athleteId, title: `Oferta de ${o.university} caduca`, organization: o.university, owner: ownerFor(o.athleteId, o.university),
      context: o.aidUsd ? formatUsd(o.aidUsd, 'es', { perYear: true })! : 'Ayuda sin indicar', due: o.deadline, dueState: dueStateOf(o.deadline, today),
      cta: { label: 'Revisar oferta', href: `/app/portfolio/${o.athleteId}?tab=oportunidades` } });
  }

  const open = input.cases.filter((c) => !FINAL.has(c.stage));
  for (const c of open) {
    if (c.nextActionDue && c.nextActionDue < today) {
      push({ key: `case:${c.id}`, kind: 'overdue', athleteId: c.athleteId, title: c.nextAction ?? 'Próxima acción vencida', context: c.institution, organization: c.institution, owner: c.owner ?? null,
        due: c.nextActionDue, dueState: 'overdue', cta: { label: 'Abrir proceso', href: `/app/pipeline/${c.id}` } });
    }
  }
  for (const t of input.tasks) {
    const c = caseById.get(t.caseId);
    if (!c || FINAL.has(c.stage) || t.done || !t.dueDate || t.dueDate >= today) continue;
    push({ key: `task:${t.id}`, kind: 'overdue', athleteId: c.athleteId, title: t.title, context: `Tarea · ${c.institution}`, organization: c.institution, owner: t.assignee ?? c.owner ?? null,
      due: t.dueDate, dueState: 'overdue', cta: { label: 'Hacer tarea', href: `/app/pipeline/${c.id}` } });
  }
  input.followUps.forEach((f) => {
    if (f.doneAt || !f.dueDate || f.dueDate >= today) return;
    // El texto del seguimiento es interno de la agencia: aquí solo el hecho y la fecha.
    push({ key: `follow:${f.id}`, kind: 'overdue', athleteId: f.athleteId, title: 'Seguimiento pendiente', context: 'Tu agenda', organization: null, owner: f.owner ?? null,
      due: f.dueDate, dueState: 'overdue', cta: { label: 'Ver seguimiento', href: `/app/portfolio/${f.athleteId}?tab=actividad` } });
  });
  for (const r of input.repAlerts) {
    if (!r.severe) continue;
    push({ key: `rep:${r.athleteId}`, kind: 'overdue', athleteId: r.athleteId, title: r.text, context: 'Representación',
      due: r.daysLeft != null ? addDays(today, r.daysLeft) : null, dueState: r.daysLeft == null ? 'overdue' : dueStateOf(addDays(today, r.daysLeft), today),
      cta: { label: 'Revisar representación', href: `/app/portfolio/${r.athleteId}` } });
  }

  for (const o of input.coachOutreach ?? []) {
    const c = caseById.get(o.caseId);
    const sent = o.sentAt.slice(0, 10);
    if (!c || FINAL.has(c.stage) || daysBetween(sent, today) < NO_REPLY_DAYS) continue;
    push({ key: `coach:${o.id}`, kind: 'overdue', athleteId: c.athleteId, title: `${c.institution} no ha contestado`, organization: c.institution, owner: c.owner ?? null,
      context: `Email al coach · hace ${daysBetween(sent, today)} días`, due: addDays(sent, NO_REPLY_DAYS), dueState: 'overdue',
      cta: { label: 'Hacer seguimiento', href: `/app/pipeline/${c.id}` } });
  }

  for (const c of open) {
    if (c.stage !== 'response_received') continue;
    const updated = c.updatedAt.slice(0, 10);
    if (daysBetween(updated, today) > REPLY_WINDOW_DAYS) continue;
    push({ key: `reply:${c.id}`, kind: 'university_reply', athleteId: c.athleteId, title: `${c.institution} ha respondido`, context: 'Respuesta recibida', organization: c.institution, owner: c.owner ?? null,
      due: updated, dueState: 'new', cta: { label: 'Responder', href: `/app/pipeline/${c.id}` } });
  }
  for (const c of open) {
    if (c.stage !== 'evaluation_visit' || !c.nextActionDue || c.nextActionDue < today || c.nextActionDue > addDays(today, VISIT_WINDOW_DAYS)) continue;
    push({ key: `visit:${c.id}`, kind: 'visit', athleteId: c.athleteId, title: c.nextAction ?? `Visita a ${c.institution}`, context: c.institution, organization: c.institution, owner: c.owner ?? null,
      due: c.nextActionDue, dueState: dueStateOf(c.nextActionDue, today), cta: { label: 'Preparar visita', href: `/app/pipeline/${c.id}` } });
  }

  const fresh = input.opportunities.filter((o) => daysBetween(o.createdAt.slice(0, 10), today) <= NEW_OPP_DAYS);
  for (const { o, who } of matchingOpportunities(fresh, input.athletes, today)) {
    const first = [...who].sort((a, b) => a.name.localeCompare(b.name, 'es'))[0];
    push({ key: `opp:${o.id}`, kind: 'new_opportunity', athleteId: first.id, athleteName: who.length > 1 ? `${first.name} y ${who.length - 1} más` : first.name,
      title: o.title, context: o.organization, organization: o.organization, owner: null, due: o.deadline, dueState: 'new', cta: { label: 'Ver oportunidad', href: `/app/opportunities/${o.id}` } });
  }

  return items.sort((a, b) => a.rank - b.rank || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.athleteName.localeCompare(b.athleteName, 'es') || a.key.localeCompare(b.key));
}

/* ------------------------------------------------------------------------------------------------
 * TGA A.7 · «Hoy / lo que toca hoy» por secciones. Cada elemento sale de un dato real (proceso, tarea,
 * seguimiento, oferta, email al coach, representación u oportunidad) y aparece en UNA sola sección.
 * ---------------------------------------------------------------------------------------------- */

export type TodaySection = 'urgent' | 'overdue' | 'today' | 'upcoming' | 'waiting' | 'done';
export type TodayPriority = 'high' | 'medium' | 'low';
export const PRIORITY_LABEL: Record<TodayPriority, string> = { high: 'Alta', medium: 'Media', low: 'Baja' };

export const TODAY_SECTIONS: { id: TodaySection; label: string; hint: string }[] = [
  { id: 'urgent', label: 'Urgente', hint: 'Ofertas que caducan, universidades que han respondido y representaciones en riesgo.' },
  { id: 'overdue', label: 'Vencido', hint: 'Se pasó la fecha: hazlo cuanto antes.' },
  { id: 'today', label: 'Para hoy', hint: 'Vence hoy.' },
  { id: 'upcoming', label: 'Próximo', hint: `Lo que vence en los próximos 14 días y oportunidades nuevas.` },
  { id: 'waiting', label: 'Esperando a otros', hint: 'El siguiente paso es de la universidad, del atleta o de su familia.' },
  { id: 'done', label: 'Completado recientemente', hint: 'Lo hecho en los últimos 7 días.' },
];

/** Quién tiene el siguiente paso cuando no es la agencia. */
export type WaitingOn = 'university' | 'athlete' | 'family' | 'athlete_or_university' | 'gala';
export const WAITING_LABEL: Record<WaitingOn, string> = {
  university: 'Universidad', athlete: 'Atleta', family: 'Familia', athlete_or_university: 'Atleta o universidad', gala: 'Gala (revisión)',
};

export interface TodayItem extends Omit<AttentionItem, 'kind'> {
  kind: TodayKind;
  section: TodaySection;
  priority: TodayPriority;
  /** Solo en «Esperando a otros». */
  waitingOn: WaitingOn | null;
  /** Cuenta en «Necesitan atención» del resumen (misma regla que buildAttention, rangos 1–4). */
  attention: boolean;
}

export interface TodayGroup { id: TodaySection; label: string; hint: string; items: TodayItem[] }

/**
 * Destino del chip de una sección de «Lo que toca hoy». Las secciones vacías no se pintan (salvo «Completado», que
 * siempre está), así que su chip no enlaza: antes llevaba a un #ancla inexistente y no hacía nada al pulsarlo.
 */
export const todayChipHref = (g: Pick<TodayGroup, 'id' | 'items'>): string | null => (g.id === 'done' || g.items.length ? `#hoy-${g.id}` : null);

export const UPCOMING_DAYS = 14;
export const DONE_DAYS = 7;
/** Pasos en los que el proceso espera a la universidad o a la decisión del atleta. */
export const WAITING_STAGES: Record<string, WaitingOn> = {
  contacted: 'university', academic_review: 'university', decision_pending: 'athlete_or_university',
};

const PRIORITY_ORDER: Record<TodayPriority, number> = { high: 0, medium: 1, low: 2 };

/**
 * Agrupa el trabajo del agente en Urgente · Vencido · Para hoy · Próximo · Esperando a otros · Completado recientemente.
 * Determinista y sin duplicados (una clave por elemento). Dentro de cada sección: plazo más próximo, prioridad,
 * atleta y clave; en «Completado», lo más reciente primero.
 */
export function buildToday(input: AgentHomeInput, now: Date = new Date(), attention: AttentionItem[] = buildAttention(input, now)): TodayGroup[] {
  const today = day(now);
  const horizon = addDays(today, UPCOMING_DAYS);
  const doneFrom = addDays(today, -DONE_DAYS);
  const name = new Map(input.athletes.map((a) => [a.id, a.name]));
  const caseById = new Map(input.cases.map((c) => [c.id, c]));
  const open = input.cases.filter((c) => !FINAL.has(c.stage));
  const out: TodayItem[] = [];
  const seen = new Set<string>();
  const add = (i: Omit<TodayItem, 'rank' | 'athleteName' | 'attention'> & { athleteName?: string; rank?: number; attention?: boolean }) => {
    if (seen.has(i.key)) return;
    seen.add(i.key);
    out.push({ rank: 9, attention: false, ...i, athleteName: i.athleteName ?? name.get(i.athleteId) ?? 'Atleta' });
  };
  const soonPriority = (due: string | null): TodayPriority => (due && daysBetween(today, due) <= 3 ? 'medium' : 'low');

  // 1. Lo que ya calcula «Necesita atención», repartido por sección.
  for (const a of attention) {
    let section: TodaySection;
    let priority: TodayPriority;
    if (a.kind === 'offer_expiring' || a.kind === 'university_reply') { section = 'urgent'; priority = 'high'; }
    else if (a.kind === 'overdue') {
      // Una representación que vence pronto o está suspendida es urgente; el resto de vencidos, «Vencido».
      section = a.key.startsWith('rep:') ? 'urgent' : 'overdue'; priority = 'high';
    } else if (a.kind === 'visit') { section = a.due === today ? 'today' : 'upcoming'; priority = a.due === today ? 'high' : soonPriority(a.due); }
    else { section = 'upcoming'; priority = 'low'; }
    add({ ...a, organization: a.organization ?? null, owner: a.owner ?? null, section, priority, waitingOn: null, attention: a.rank <= 4 });
  }

  // 2. Próximas acciones de procesos (hoy y próximos 14 días) que no son ya vencidos, respuestas ni visitas.
  for (const c of open) {
    if (!c.nextActionDue || c.nextActionDue < today || c.nextActionDue > horizon) continue;
    if (seen.has(`visit:${c.id}`) || seen.has(`reply:${c.id}`)) continue;
    const isToday = c.nextActionDue === today;
    add({ key: `next:${c.id}`, kind: 'case_action', athleteId: c.athleteId, title: c.nextAction ?? `Siguiente paso con ${c.institution}`, context: c.institution,
      organization: c.institution, owner: c.owner ?? null, due: c.nextActionDue, dueState: dueStateOf(c.nextActionDue, today),
      section: isToday ? 'today' : 'upcoming', priority: isToday ? 'medium' : soonPriority(c.nextActionDue), waitingOn: null,
      cta: { label: 'Abrir proceso', href: `/app/pipeline/${c.id}` } });
  }

  // 3. Tareas abiertas para hoy y los próximos días.
  for (const t of input.tasks) {
    const c = caseById.get(t.caseId);
    if (!c || FINAL.has(c.stage) || t.done || t.doneAt || !t.dueDate || t.dueDate < today || t.dueDate > horizon) continue;
    const isToday = t.dueDate === today;
    add({ key: `task:${t.id}`, kind: 'task', athleteId: c.athleteId, title: t.title, context: `Tarea · ${c.institution}`, organization: c.institution,
      owner: t.assignee ?? c.owner ?? null, due: t.dueDate, dueState: dueStateOf(t.dueDate, today),
      section: isToday ? 'today' : 'upcoming', priority: isToday ? 'medium' : soonPriority(t.dueDate), waitingOn: null,
      cta: { label: 'Hacer tarea', href: `/app/pipeline/${c.id}` } });
  }

  // 4. Seguimientos de la agenda (sin su texto: es interno).
  for (const f of input.followUps) {
    if (f.doneAt || !f.dueDate || f.dueDate < today || f.dueDate > horizon) continue;
    const isToday = f.dueDate === today;
    add({ key: `follow:${f.id}`, kind: 'follow_up', athleteId: f.athleteId, title: 'Seguimiento pendiente', context: 'Tu agenda', organization: null,
      owner: f.owner ?? null, due: f.dueDate, dueState: dueStateOf(f.dueDate, today),
      section: isToday ? 'today' : 'upcoming', priority: isToday ? 'medium' : soonPriority(f.dueDate), waitingOn: null,
      cta: { label: 'Ver seguimiento', href: `/app/portfolio/${f.athleteId}?tab=actividad` } });
  }

  // 5. Representación: vence en 8–14 días (próximo) o espera a la familia / a Gala.
  for (const r of input.repAlerts) {
    if (r.severe) continue;
    if (r.waitingOn) {
      add({ key: `rep:${r.athleteId}`, kind: 'representation', athleteId: r.athleteId, title: r.text, context: 'Representación', organization: null, owner: null,
        due: null, dueState: 'upcoming', section: 'waiting', priority: 'low', waitingOn: r.waitingOn,
        cta: { label: 'Ver representación', href: `/app/portfolio/${r.athleteId}` } });
    } else if (r.daysLeft != null && r.daysLeft <= UPCOMING_DAYS) {
      const due = addDays(today, r.daysLeft);
      add({ key: `rep:${r.athleteId}`, kind: 'representation', athleteId: r.athleteId, title: r.text, context: 'Representación', organization: null, owner: null,
        due, dueState: dueStateOf(due, today), section: 'upcoming', priority: 'medium', waitingOn: null,
        cta: { label: 'Renovar representación', href: `/app/portfolio/${r.athleteId}` } });
    }
  }

  // 6. Esperando a otros.
  const waitingCase = new Set<string>();
  for (const o of input.coachOutreach ?? []) {
    const c = caseById.get(o.caseId);
    const sent = o.sentAt.slice(0, 10);
    if (!c || FINAL.has(c.stage) || daysBetween(sent, today) >= NO_REPLY_DAYS || waitingCase.has(c.id)) continue;
    waitingCase.add(c.id);
    const due = addDays(sent, NO_REPLY_DAYS);
    add({ key: `wait-coach:${o.id}`, kind: 'waiting_reply', athleteId: c.athleteId, title: `Esperando respuesta de ${c.institution}`,
      context: `Email al coach · si no contesta, seguimiento ${dueText(due, today).toLowerCase()}`, organization: c.institution, owner: c.owner ?? null,
      due, dueState: 'upcoming', section: 'waiting', priority: 'low', waitingOn: 'university',
      cta: { label: 'Ver proceso', href: `/app/pipeline/${c.id}` } });
  }
  const agencyHasCase = (id: string) => ['case', 'next', 'visit', 'reply'].some((p) => seen.has(`${p}:${id}`));
  for (const c of open) {
    const who = WAITING_STAGES[c.stage];
    if (!who || waitingCase.has(c.id) || agencyHasCase(c.id)) continue;
    add({ key: `wait-case:${c.id}`, kind: 'waiting_case', athleteId: c.athleteId,
      title: c.stage === 'decision_pending' ? `Decisión pendiente con ${c.institution}` : c.stage === 'academic_review' ? `${c.institution} revisa la admisión` : `Esperando respuesta de ${c.institution}`,
      context: c.institution, organization: c.institution, owner: c.owner ?? null, due: c.nextActionDue, dueState: 'upcoming',
      section: 'waiting', priority: 'low', waitingOn: who, cta: { label: 'Ver proceso', href: `/app/pipeline/${c.id}` } });
  }
  const active = new Set(input.athletes.filter((a) => a.status === 'active').map((a) => a.id));
  for (const o of input.offers) {
    if ((o.status && o.status !== 'pending') || !active.has(o.athleteId) || seen.has(`offer:${o.id}`) || (o.deadline && o.deadline < today)) continue;
    add({ key: `wait-offer:${o.id}`, kind: 'waiting_offer', athleteId: o.athleteId, title: `Oferta de ${o.university}: decide el atleta`,
      context: o.aidUsd ? formatUsd(o.aidUsd, 'es', { perYear: true })! : 'Ayuda sin indicar', organization: o.university,
      owner: input.cases.find((c) => c.athleteId === o.athleteId && !FINAL.has(c.stage) && c.institution.toLowerCase() === o.university.toLowerCase())?.owner ?? null,
      due: o.deadline, dueState: 'upcoming', section: 'waiting', priority: 'low', waitingOn: 'athlete',
      cta: { label: 'Ver oferta', href: `/app/portfolio/${o.athleteId}?tab=oportunidades` } });
  }
  for (const a of input.athletes) {
    if (a.status !== 'requested' || seen.has(`rep:${a.id}`)) continue;
    add({ key: `wait-rep:${a.id}`, kind: 'waiting_proposal', athleteId: a.id, title: 'Propuesta de representación enviada', context: 'Representación',
      organization: null, owner: null, due: null, dueState: 'upcoming', section: 'waiting', priority: 'low', waitingOn: 'athlete',
      cta: { label: 'Ver propuesta', href: `/app/portfolio/${a.id}` } });
  }

  // 7. Completado en los últimos 7 días: tareas, seguimientos y compromisos.
  for (const t of input.tasks) {
    const c = caseById.get(t.caseId);
    const at = t.doneAt?.slice(0, 10);
    if (!c || !at || at < doneFrom || at > today) continue;
    add({ key: `done-task:${t.id}`, kind: 'done_task', athleteId: c.athleteId, title: t.title, context: `Tarea · ${c.institution}`, organization: c.institution,
      owner: t.assignee ?? c.owner ?? null, due: at, dueState: 'upcoming', section: 'done', priority: 'low', waitingOn: null,
      cta: { label: 'Ver proceso', href: `/app/pipeline/${c.id}` } });
  }
  for (const f of input.followUps) {
    const at = f.doneAt?.slice(0, 10);
    if (!at || at < doneFrom || at > today) continue;
    add({ key: `done-follow:${f.id}`, kind: 'done_follow_up', athleteId: f.athleteId, title: 'Seguimiento hecho', context: 'Tu agenda', organization: null,
      owner: f.owner ?? null, due: at, dueState: 'upcoming', section: 'done', priority: 'low', waitingOn: null,
      cta: { label: 'Ver atleta', href: `/app/portfolio/${f.athleteId}?tab=actividad` } });
  }
  for (const c of input.cases) {
    const at = c.updatedAt.slice(0, 10);
    if (c.stage !== 'committed' || at < doneFrom || at > today) continue;
    add({ key: `done-case:${c.id}`, kind: 'done_case', athleteId: c.athleteId, title: `Compromiso con ${c.institution}`, context: c.institution,
      organization: c.institution, owner: c.owner ?? null, due: at, dueState: 'upcoming', section: 'done', priority: 'low', waitingOn: null,
      cta: { label: 'Ver proceso', href: `/app/pipeline/${c.id}` } });
  }

  const byDue = (a: TodayItem, b: TodayItem) => (a.due ?? '9999').localeCompare(b.due ?? '9999');
  const tie = (a: TodayItem, b: TodayItem) => a.athleteName.localeCompare(b.athleteName, 'es') || a.key.localeCompare(b.key);
  return TODAY_SECTIONS.map((s) => ({
    ...s,
    items: out.filter((i) => i.section === s.id).sort(s.id === 'done'
      ? (a, b) => (b.due ?? '').localeCompare(a.due ?? '') || tie(a, b)
      : s.id === 'urgent'
        ? (a, b) => a.rank - b.rank || byDue(a, b) || tie(a, b)
        : (a, b) => byDue(a, b) || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || tie(a, b)),
  }));
}

/**
 * Pipeline del agente en 5 fases visibles (fase 9): Introducción · Evaluación · Visita o prueba · Oferta · Decisión o colocado.
 * Fuente única: `CASE_PHASES` (los 13 pasos internos se agrupan en ellas; «cerrado» no cuenta).
 */
export const PIPELINE_BUCKETS = CASE_PHASES;

/**
 * Mover una tarjeta del tablero a la fase anterior o siguiente (QA agente, hallazgo 11). Al avanzar se entra por la
 * primera fase interna del grupo de destino; al retroceder, por la última. Desde «Decisión o colocado» no se avanza
 * (comprometerse o cerrar se hace en la ficha del proceso, con su motivo); un proceso cerrado no se mueve.
 */
export function phaseMove(stage: string, dir: 'prev' | 'next'): { stage: string; label: string } | null {
  const i = PIPELINE_BUCKETS.findIndex((b) => (b.stages as readonly string[]).includes(stage));
  if (i < 0 || stage === 'committed') return null;
  const j = dir === 'next' ? i + 1 : i - 1;
  const target = PIPELINE_BUCKETS[j];
  if (!target) return null;
  const stages = target.stages as readonly string[];
  // «committed» nunca se elige desde el tablero: se entra en «Decisión o colocado» por decision_pending.
  return { stage: dir === 'next' ? stages[0] : stages.filter((s) => s !== 'committed').at(-1)!, label: target.label };
}

export function pipelineCounts(cases: HomeCase[]) {
  return PIPELINE_BUCKETS.map((b) => ({ id: b.id, label: b.label, count: cases.filter((c) => (b.stages as readonly string[]).includes(c.stage)).length }));
}

export interface AgentHomeSummary { athletes: number; needAttention: number; activeOpportunities: number; offers: number; deadlinesToday: number }

/** Resumen que cuadra con las fuentes (las pruebas lo recalculan a mano). */
export function summarize(input: AgentHomeInput, attention: AttentionItem[], now: Date = new Date()): AgentHomeSummary {
  const today = day(now);
  const activeIds = new Set(input.athletes.filter((a) => a.status === 'active').map((a) => a.id));
  return {
    athletes: activeIds.size,
    needAttention: attention.filter((i) => i.rank <= 4).length,
    activeOpportunities: matchingOpportunities(input.opportunities, input.athletes, today).length,
    offers: input.offers.filter((o) => activeIds.has(o.athleteId) && (!o.deadline || o.deadline >= today)).length,
    deadlinesToday: attention.filter((i) => i.due === today && i.kind !== 'university_reply' && i.kind !== 'new_opportunity').length,
  };
}

/**
 * La «siguiente acción» de un atleta, igual en Hoy y en Mis atletas (QA agente, hallazgo 8): manda lo que necesita
 * atención (una oferta que caduca, un vencido, una respuesta, una visita) y, si no hay nada, la próxima acción con fecha
 * de sus procesos abiertos. `attention` debe venir ordenada (buildAttention ya lo hace).
 */
export function nextStepFor(athleteId: string, openCases: HomeCase[], attention: AttentionItem[]): { action: string | null; due: string | null } {
  const top = attention.find((i) => i.athleteId === athleteId && i.rank <= 4);
  const next = openCases.filter((c) => c.athleteId === athleteId && c.nextActionDue).sort((x, y) => x.nextActionDue!.localeCompare(y.nextActionDue!))[0];
  return {
    action: top?.title ?? next?.nextAction ?? (next ? `Siguiente paso con ${next.institution}` : null),
    due: top?.due ?? next?.nextActionDue ?? null,
  };
}

export interface AthletePreviewRow { id: string; name: string; meta: string; status: string; nextAction: string | null; nextDue: string | null; processes: number; lastActivityAt: string | null; needsAttention: boolean }

/** Vista previa de la cartera: primero los que necesitan atención, luego por siguiente fecha y actividad. */
export function athletesPreview(input: AgentHomeInput, attention: AttentionItem[], limit = 5): AthletePreviewRow[] {
  const flagged = new Set(attention.filter((i) => i.rank <= 4).map((i) => i.athleteId));
  const rows = input.athletes.filter((a) => a.status === 'active').map((a) => {
    const open = input.cases.filter((c) => c.athleteId === a.id && !FINAL.has(c.stage));
    const step = nextStepFor(a.id, open, attention);
    const last = [a.lastActivityAt, ...open.map((c) => c.updatedAt)].filter(Boolean).sort().at(-1) ?? null;
    const placed = input.cases.some((c) => c.athleteId === a.id && c.stage === 'committed');
    const offer = open.some((c) => c.stage === 'offer_discussion' || c.stage === 'decision_pending');
    return {
      id: a.id, name: a.name, meta: [a.sportName, a.positionName, a.graduationYear].filter(Boolean).join(' · '),
      status: placed ? 'Colocado' : offer ? 'Con oferta' : open.length ? 'En proceso' : 'Sin procesos',
      nextAction: step.action, nextDue: step.due,
      processes: open.length, lastActivityAt: last, needsAttention: flagged.has(a.id),
    };
  });
  return rows.sort((x, y) => Number(y.needsAttention) - Number(x.needsAttention) || (x.nextDue ?? '9999').localeCompare(y.nextDue ?? '9999') || (y.lastActivityAt ?? '').localeCompare(x.lastActivityAt ?? '') || x.name.localeCompare(y.name, 'es')).slice(0, limit);
}

/** Destino seguro para /app/go: solo rutas de /app con caracteres de ruta y query simples; si no, /app. */
export function safeInternalPath(to: string | null | undefined): string {
  if (!to || to.includes('//') || to.includes('\\')) return '/app';
  return /^\/app(\/[A-Za-z0-9_\-/]*)?(\?[A-Za-z0-9_\-=&%.]*)?$/.test(to) ? to : '/app';
}
