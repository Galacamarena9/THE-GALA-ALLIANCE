import { isCaseStale } from './agency-cases.ts';
import { ncaaContactOpensOn } from './ncaa.ts';
import { DIVISION_LABEL, OPPORTUNITY_TYPE_LABEL } from './labels.ts';
import { NEW_OPP_DAYS, isRepresented, matchingOpportunities, type AgentHomeInput, type HomeCase } from './agent-home.ts';
import type { Division, OpportunityType } from '../types.ts';

/**
 * Centro de mando de la agencia (dic-2026): cifras, radar de oportunidades, agenda de 14 días y alertas.
 * Lógica pura y determinista sobre la misma proyección segura del Inicio (AgentHomeInput, cargada con la sesión
 * del agente y su RLS). No añade datos de atletas: solo cuenta, ordena y explica lo que el Inicio ya recibe.
 * Nada de tendencias inventadas: una variación solo sale si hay fechas reales detrás.
 * Si una fuente no se ha podido leer, la cifra que depende de ella sale como null («—» en pantalla), nunca como 0.
 * Fechas: días naturales en UTC (como el resto del Inicio).
 */

export const RECENT_DAYS = 30;
export const AGENDA_DAYS = 14;
export const NCAA_SOON_DAYS = 60;
export const RADAR_LIMIT = 4;
const FINAL = new Set(['committed', 'closed']);

const day = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => day(new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5));

// ——— Fuentes que pueden fallar ———

/** Fuentes del Inicio que pueden no cargarse (la página sale igualmente, con un aviso y «—» donde falten datos). */
export type HomeSource = 'ofertas' | 'tareas' | 'oportunidades' | 'procesos' | 'seguimientos' | 'fichas de atletas' | 'envíos a coaches';

/** true = a ese bloque le falta al menos una de sus fuentes: no puede decir «0» ni «todo al día». */
export interface CommandGaps {
  /** Marcador «Necesitan atención» y «Lo que toca hoy»: usan todas las fuentes. */
  attention: boolean;
  processes: boolean;
  phases: boolean;
  agenda: boolean;
  alerts: boolean;
  radar: boolean;
}

const AGENDA_SOURCES: HomeSource[] = ['ofertas', 'procesos', 'tareas', 'seguimientos', 'oportunidades', 'fichas de atletas'];

export function commandGaps(partial: readonly HomeSource[] = []): CommandGaps {
  const any = (...s: HomeSource[]) => s.some((x) => partial.includes(x));
  return {
    attention: partial.length > 0,
    processes: any('procesos'),
    phases: any('procesos'),
    agenda: any(...AGENDA_SOURCES),
    // Procesos parados (procesos) y ventana NCAA (deporte y promoción de la ficha del atleta).
    alerts: any('procesos', 'fichas de atletas'),
    // El encaje usa deporte y promoción de la ficha del atleta.
    radar: any('oportunidades', 'fichas de atletas'),
  };
}

/**
 * Procesos que cuentan como vivos: sin cerrar ni comprometidos y de un atleta cuya representación no ha terminado.
 * Los de atletas con la representación finalizada o rechazada siguen en el tablero, pero no en las cifras ni en la agenda.
 */
function liveCases(input: AgentHomeInput): HomeCase[] {
  const ended = new Set(input.athletes.filter((a) => a.status === 'other').map((a) => a.id));
  return input.cases.filter((c) => !FINAL.has(c.stage) && !ended.has(c.athleteId));
}

// ——— Cifras ———

/**
 * `*New`: altas de los últimos 30 días naturales (hoy incluido); null si ninguna fila trae fecha (entonces no se muestra variación).
 * `processes` y `deadlines` son null si su fuente no se ha podido leer.
 */
export interface CommandKpis {
  /** Atletas con representación vigente (activa: ni suspendida ni en disputa). */
  athletes: number;
  athletesNew: number | null;
  processes: number | null;
  processesNew: number | null;
  /** Atletas cuya representación espera la aprobación de su familia (tutor). */
  waitingFamily: number;
  /** Plazos con fecha entre hoy y dentro de 14 días (los de la agenda). */
  deadlines: number | null;
}

export function commandKpis(input: AgentHomeInput, agenda: AgendaItem[], now: Date = new Date(), gaps: CommandGaps = commandGaps()): CommandKpis {
  const today = day(now);
  const from = addDays(today, -(RECENT_DAYS - 1));
  const recent = (iso: string | null | undefined) => iso != null && iso.slice(0, 10) >= from && iso.slice(0, 10) <= today;
  const represented = input.athletes.filter(isRepresented);
  const representedDated = represented.filter((a) => a.activeSince);
  const open = liveCases(input);
  const openDated = open.filter((c) => c.createdAt);
  return {
    athletes: new Set(represented.map((a) => a.id)).size,
    athletesNew: representedDated.length ? representedDated.filter((a) => recent(a.activeSince)).length : null,
    processes: gaps.processes ? null : open.length,
    processesNew: gaps.processes || !openDated.length ? null : openDated.filter((c) => recent(c.createdAt)).length,
    waitingFamily: new Set(input.repAlerts.filter((r) => r.waitingOn === 'family').map((r) => r.athleteId)).size,
    deadlines: gaps.agenda ? null : agenda.length,
  };
}

// ——— Agenda: próximos 14 días ———

export type AgendaKind = 'offer' | 'representation' | 'case' | 'task' | 'follow_up' | 'opportunity';
const AGENDA_ORDER: Record<AgendaKind, number> = { offer: 0, representation: 1, case: 2, task: 3, follow_up: 4, opportunity: 5 };

/** `title`/`org` null: la interfaz pone el texto genérico del tipo (p. ej. «Seguimiento»). Nunca el texto de una nota interna. */
export interface AgendaItem { key: string; kind: AgendaKind; date: string; title: string | null; org: string | null; athletes: string[]; href: string }

/**
 * Todo lo que tiene fecha entre hoy y dentro de `days` días: fechas límite de ofertas pendientes, fin de representaciones,
 * próximas acciones y tareas de procesos vivos, seguimientos y cierre de oportunidades que encajan.
 */
export function buildAgenda(input: AgentHomeInput, now: Date = new Date(), days: number = AGENDA_DAYS): AgendaItem[] {
  const today = day(now);
  const end = addDays(today, days);
  const inWindow = (d: string | null | undefined): d is string => d != null && d >= today && d <= end;
  const name = new Map(input.athletes.map((a) => [a.id, a.name]));
  const active = new Set(input.athletes.filter((a) => a.status === 'active').map((a) => a.id));
  const live = liveCases(input);
  const liveById = new Map(live.map((c) => [c.id, c]));
  const who = (id: string) => (name.has(id) ? [name.get(id)!] : []);
  const items: AgendaItem[] = [];

  for (const o of input.offers) {
    if ((o.status && o.status !== 'pending') || !active.has(o.athleteId) || !inWindow(o.deadline)) continue;
    items.push({ key: `offer:${o.id}`, kind: 'offer', date: o.deadline, title: null, org: o.university, athletes: who(o.athleteId), href: `/app/portfolio/${o.athleteId}?tab=oportunidades` });
  }
  for (const r of input.repAlerts) {
    if (r.waitingOn || r.daysLeft == null || r.daysLeft < 0 || r.daysLeft > days) continue;
    items.push({ key: `rep:${r.athleteId}`, kind: 'representation', date: addDays(today, r.daysLeft), title: null, org: null, athletes: who(r.athleteId), href: `/app/portfolio/${r.athleteId}` });
  }
  for (const c of live) {
    if (!inWindow(c.nextActionDue)) continue;
    items.push({ key: `case:${c.id}`, kind: 'case', date: c.nextActionDue, title: c.nextAction, org: c.institution, athletes: who(c.athleteId), href: `/app/pipeline/${c.id}` });
  }
  for (const t of input.tasks) {
    const c = liveById.get(t.caseId);
    if (!c || t.done || t.doneAt || !inWindow(t.dueDate)) continue;
    items.push({ key: `task:${t.id}`, kind: 'task', date: t.dueDate, title: t.title, org: c.institution, athletes: who(c.athleteId), href: `/app/pipeline/${c.id}` });
  }
  for (const f of input.followUps) {
    if (f.doneAt || !inWindow(f.dueDate)) continue;
    items.push({ key: `follow:${f.id}`, kind: 'follow_up', date: f.dueDate, title: null, org: null, athletes: who(f.athleteId), href: `/app/portfolio/${f.athleteId}?tab=actividad` });
  }
  for (const { o, who: fits } of matchingOpportunities(input.opportunities, input.athletes, today)) {
    if (!inWindow(o.deadline)) continue;
    items.push({ key: `opp:${o.id}`, kind: 'opportunity', date: o.deadline, title: o.title, org: o.organization, athletes: fits.map((a) => a.name).sort((x, y) => x.localeCompare(y, 'es')), href: `/app/opportunities/${o.id}` });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || AGENDA_ORDER[a.kind] - AGENDA_ORDER[b.kind] || a.key.localeCompare(b.key));
}

/** Agrupa la agenda por día (en orden) para pintarla como calendario. */
export function agendaByDay(items: AgendaItem[]): { date: string; items: AgendaItem[] }[] {
  const out: { date: string; items: AgendaItem[] }[] = [];
  for (const i of items) {
    const last = out.at(-1);
    if (last && last.date === i.date) last.items.push(i);
    else out.push({ date: i.date, items: [i] });
  }
  return out;
}

/** Recuento por día de hoy a hoy+`days` (la tira de 15 días de la agenda). */
export function agendaDensity(items: AgendaItem[], now: Date = new Date(), days: number = AGENDA_DAYS): { date: string; count: number }[] {
  const today = day(now);
  return Array.from({ length: days + 1 }, (_, n) => {
    const date = addDays(today, n);
    return { date, count: items.filter((i) => i.date === date).length };
  });
}

// ——— Radar de oportunidades ———

export interface RadarItem {
  id: string;
  title: string;
  organization: string;
  deadline: string | null;
  href: string;
  /** Por qué encaja: deporte de tus atletas, promociones que pide y comparten, división y tipo de la oportunidad. */
  sport: string | null;
  gradYears: number[];
  division: string | null;
  type: string | null;
  athletes: { id: string; name: string }[];
  isNew: boolean;
}

/** Oportunidades publicadas por organizaciones verificadas que encajan con atletas representados (deporte y promoción). */
export function opportunityRadar(input: AgentHomeInput, now: Date = new Date(), limit: number = RADAR_LIMIT): { items: RadarItem[]; total: number } {
  const today = day(now);
  const newFrom = addDays(today, -NEW_OPP_DAYS);
  const matches = matchingOpportunities(input.opportunities, input.athletes, today)
    .sort((a, b) => (a.o.deadline ?? '9999').localeCompare(b.o.deadline ?? '9999') || b.o.createdAt.localeCompare(a.o.createdAt) || a.o.id.localeCompare(b.o.id));
  const items = matches.slice(0, limit).map(({ o, who }): RadarItem => {
    const years = o.graduationYears.length ? [...new Set(who.map((a) => a.graduationYear).filter((y): y is number => y != null && o.graduationYears.includes(y)))].sort((x, y) => x - y) : [];
    return {
      id: o.id, title: o.title, organization: o.organization, deadline: o.deadline, href: `/app/opportunities/${o.id}`,
      sport: who.find((a) => a.sportName)?.sportName ?? null,
      gradYears: years,
      division: o.division ? DIVISION_LABEL[o.division as Division] ?? null : null,
      type: o.type ? OPPORTUNITY_TYPE_LABEL[o.type as OpportunityType] ?? null : null,
      athletes: [...who].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((a) => ({ id: a.id, name: a.name })),
      isNew: o.createdAt.slice(0, 10) >= newFrom,
    };
  });
  return { items, total: matches.length };
}

// ——— Alertas ———

export type AlertLevel = 'critical' | 'warning' | 'info';
export type AlertKind = 'representation' | 'family_pending' | 'gala_review' | 'stale_cases' | 'ncaa_window';
const LEVEL_RANK: Record<AlertLevel, number> = { critical: 0, warning: 1, info: 2 };

export interface CommandAlert {
  key: string;
  kind: AlertKind;
  level: AlertLevel;
  href: string;
  /** Fecha que ordena la alerta dentro de su nivel (hoy si no tiene). En ncaa_window es una fecha estimada. */
  date: string;
  /** representation: el aviso ya redactado por representationAlerts. */
  text?: string;
  athleteName?: string | null;
  /** family_pending, gala_review, stale_cases: cuántos. */
  count?: number;
  /** ncaa_window: divisiones cuya ventana se abre ese día («D-I y D-II», «D-I» o «D-II»). */
  divisions?: string;
}

/**
 * Señales reales, de más a menos grave:
 * representación suspendida o que vence (≤ 7 días: urgente; ≤ 30: atención) · procesos vivos parados ≥ 14 días (atención) ·
 * representaciones que esperan a la familia o a Gala (aviso) · ventana de contacto NCAA que se abre en ≤ 60 días (aviso).
 * La ventana NCAA es una estimación: sale del año de graduación y solo aplica si el atleta apunta a D-I o D-II;
 * solo se calcula para atletas con representación vigente.
 */
export function buildAlerts(input: AgentHomeInput, now: Date = new Date()): CommandAlert[] {
  const today = day(now);
  const name = new Map(input.athletes.map((a) => [a.id, a.name]));
  const out: CommandAlert[] = [];
  const family = new Set<string>();
  const gala = new Set<string>();

  for (const r of input.repAlerts) {
    if (r.waitingOn === 'family') { family.add(r.athleteId); continue; }
    if (r.waitingOn === 'gala') { gala.add(r.athleteId); continue; }
    out.push({
      key: `rep:${r.athleteId}:${r.daysLeft ?? 'x'}`, kind: 'representation', level: r.severe ? 'critical' : 'warning',
      href: `/app/portfolio/${r.athleteId}`, date: r.daysLeft != null ? addDays(today, Math.max(0, r.daysLeft)) : today,
      text: r.text, athleteName: name.get(r.athleteId) ?? null,
    });
  }

  const stale = liveCases(input).filter((c) => isCaseStale(c, now)).length;
  if (stale) out.push({ key: 'stale', kind: 'stale_cases', level: 'warning', href: '/app/pipeline', date: today, count: stale });
  if (family.size) out.push({ key: 'family', kind: 'family_pending', level: 'info', href: '/app/portfolio?rep=requested', date: today, count: family.size });
  if (gala.size) out.push({ key: 'gala', kind: 'gala_review', level: 'info', href: '/app/portfolio?rep=requested', date: today, count: gala.size });

  const end = addDays(today, NCAA_SOON_DAYS);
  for (const a of input.athletes) {
    if (!isRepresented(a) || !a.graduationYear || !a.sportId) continue;
    const byDate = new Map<string, string[]>();
    for (const [div, label] of [['ncaa_d1', 'D-I'], ['ncaa_d2', 'D-II']] as const) {
      const opens = ncaaContactOpensOn(a.graduationYear, div, a.sportId);
      if (opens && opens >= today && opens <= end) byDate.set(opens, [...(byDate.get(opens) ?? []), label]);
    }
    for (const [date, divs] of byDate) {
      out.push({ key: `ncaa:${a.id}:${date}`, kind: 'ncaa_window', level: 'info', href: `/app/portfolio/${a.id}`, date, athleteName: a.name, divisions: divs.join(' y ') });
    }
  }

  return out.sort((x, y) => LEVEL_RANK[x.level] - LEVEL_RANK[y.level] || x.date.localeCompare(y.date) || x.key.localeCompare(y.key));
}

// ——— Todo junto ———

export interface CommandCenter {
  kpis: CommandKpis;
  agenda: AgendaItem[];
  radar: { items: RadarItem[]; total: number };
  alerts: CommandAlert[];
  /** Bloques a los que les falta alguna fuente: la interfaz pone «—» y «datos incompletos» en vez de 0 o «todo al día». */
  gaps: CommandGaps;
}

/** `partial`: fuentes que no se han podido leer (AgentHomeData.partial). */
export function buildCommandCenter(input: AgentHomeInput, now: Date = new Date(), partial: readonly HomeSource[] = []): CommandCenter {
  const gaps = commandGaps(partial);
  const agenda = buildAgenda(input, now);
  return { kpis: commandKpis(input, agenda, now, gaps), agenda, radar: opportunityRadar(input, now), alerts: buildAlerts(input, now), gaps };
}

export const EMPTY_COMMAND: CommandCenter = {
  kpis: { athletes: 0, athletesNew: null, processes: 0, processesNew: null, waitingFamily: 0, deadlines: 0 },
  agenda: [], radar: { items: [], total: 0 }, alerts: [], gaps: commandGaps(),
};
