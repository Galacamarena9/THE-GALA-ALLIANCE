/**
 * Agency OS · tablero de procesos (dic-2026). Lógica pura del tablero y de la tabla: filtros, orden, cambio de fase,
 * procesos parados y resumen. Sin Next ni Supabase: la usan el componente de cliente y las pruebas.
 *
 * Nada se inventa: cada tarjeta sale de un proceso real (recruiting_cases, con RLS) y de la siguiente acción que
 * calcula el motor determinista (next-action.ts). Aquí solo se filtra, se ordena y se cuenta lo que ya llegó.
 */
import { CASE_PHASES, STALE_DAYS, isCaseStale } from './agency-cases.ts';
import type { Actor, ActionState } from './next-action.ts';

export type PhaseId = (typeof CASE_PHASES)[number]['id'];

/**
 * Días sin ningún cambio en el proceso a partir de los cuales la tarjeta se marca «Parado».
 * Es el mismo umbral que ya usa la app (agency-cases.ts → STALE_DAYS = 14) para no tener dos reglas distintas.
 * Cuenta desde `updated_at` del proceso, que cambia con cualquier edición del proceso (fase, responsable, siguiente paso).
 */
export const STALE_AFTER_DAYS = STALE_DAYS;

/** Tarjeta del tablero: datos planos (serializables) que el servidor prepara y el cliente pinta. */
export interface BoardCard {
  id: string;
  agencyId: string;
  athleteId: string;
  athleteName: string;
  institutionName: string;
  stage: string;
  phaseId: PhaseId;
  cycle: string;
  sportId: string | null;
  sportName: string | null;
  /** Etiqueta de división (NCAA D1…), solo si el proceso está enlazado a una universidad del directorio. */
  division: string | null;
  /** Promoción del atleta (athlete_directory.graduation_year), si la agencia la tiene en su cartera. */
  gradYear: number | null;
  ownerId: string | null;
  ownerName: string | null;
  updatedAt: string;
  /** Días enteros desde el último cambio del proceso hasta hoy. */
  daysSinceUpdate: number;
  stale: boolean;
  /** Posición en el orden de trabajo del motor (bloqueado, vencido, hoy…): el orden por defecto. */
  rank: number;
  /** Tu rol permite moverlo y no es un proceso ya comprometido. */
  movable: boolean;
  action: string;
  actor: Actor;
  due: string | null;
  dueLabel: string | null;
  state: ActionState;
  /** Textos del motor (en castellano; se traducen al pintar): estado, «Le toca a…» y quién la hace. */
  stateLabel: string;
  turnLabel: string;
  actorLabel: string;
  blocker: string | null;
  cta: { label: string; href: string };
}

/* ───────────────────────────── Fases y movimientos ───────────────────────────── */

export function phaseOfStage(stage: string): PhaseId | null {
  return CASE_PHASES.find((p) => (p.stages as readonly string[]).includes(stage))?.id ?? null;
}

export function phaseIndex(id: string): number {
  return CASE_PHASES.findIndex((p) => p.id === id);
}

/**
 * Paso al que entra un proceso que se suelta en otra fase. Mismas reglas que los botones anterior/siguiente
 * (agent-home.ts → phaseMove), generalizadas a cualquier fase:
 * - hacia delante entra en el PRIMER paso de la fase de destino;
 * - hacia atrás entra en el ÚLTIMO paso de la fase de destino, nunca en «committed»;
 * - devuelve null si no hay movimiento válido: misma fase, fase desconocida, proceso cerrado o ya comprometido
 *   (comprometer un proceso se hace desde su ficha, con su registro).
 */
export function moveTarget(stage: string, toPhase: string): string | null {
  if (stage === 'committed' || stage === 'closed') return null;
  const from = CASE_PHASES.findIndex((p) => (p.stages as readonly string[]).includes(stage));
  const to = phaseIndex(toPhase);
  if (from < 0 || to < 0 || from === to) return null;
  const stages = CASE_PHASES[to].stages as readonly string[];
  return to > from ? stages[0] : stages.filter((s) => s !== 'committed').at(-1) ?? null;
}

/** Fases a las que se puede mover un proceso (para el menú «Mover a…», alternativa a arrastrar). */
export function moveOptions(stage: string): { phaseId: PhaseId; label: string; stage: string }[] {
  return CASE_PHASES.flatMap((p) => {
    const s = moveTarget(stage, p.id);
    return s ? [{ phaseId: p.id, label: p.label, stage: s }] : [];
  });
}

/* ───────────────────────────── Procesos parados y vencidos ───────────────────────────── */

/** Proceso abierto sin cambios en más de STALE_AFTER_DAYS días (regla única de la app). */
export function isStale(c: { stage: string; updatedAt: string }, now: Date = new Date()): boolean {
  return isCaseStale(c, now);
}

/** La siguiente acción del motor está vencida (tarea o plazo con fecha pasada). */
export const isOverdueCard = (c: Pick<BoardCard, 'state'>) => c.state === 'overdue';

/** Días enteros entre la fecha de un timestamp y `today` (AAAA-MM-DD). Nunca negativo. */
export function daysSince(iso: string, today: string): number {
  const a = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

/** Texto de «último cambio» en castellano (clave de traducción; el inglés va en en.ts). */
export function updatedText(days: number): string {
  if (days <= 0) return 'Actualizado hoy';
  if (days === 1) return 'Actualizado ayer';
  return `Actualizado hace ${days} días`;
}

/* ───────────────────────────── Filtros ───────────────────────────── */

export interface BoardFilters {
  q: string;
  sport: string;
  division: string;
  owner: string;
  overdueOnly: boolean;
}
export const EMPTY_FILTERS: BoardFilters = { q: '', sport: '', division: '', owner: '', overdueOnly: false };

/** Minúsculas y sin tildes: «sofia» encuentra «Sofía». */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function matchesFilters(c: BoardCard, f: BoardFilters): boolean {
  const q = fold(f.q);
  if (q && !fold(c.athleteName).includes(q) && !fold(c.institutionName).includes(q)) return false;
  if (f.sport && c.sportId !== f.sport) return false;
  if (f.division && c.division !== f.division) return false;
  if (f.owner && c.ownerId !== f.owner) return false;
  if (f.overdueOnly && !isOverdueCard(c)) return false;
  return true;
}

export const filterCards = (cards: BoardCard[], f: BoardFilters) => cards.filter((c) => matchesFilters(c, f));

export function activeFilterCount(f: BoardFilters): number {
  return [f.q.trim(), f.sport, f.division, f.owner, f.overdueOnly].filter(Boolean).length;
}

/** Opciones de los desplegables: solo valores que existen en los procesos cargados, sin repetir. */
export function filterOptions(cards: BoardCard[]) {
  const uniq = <T,>(xs: [string, T][]) => [...new Map(xs).entries()];
  const sports = uniq(cards.flatMap((c) => (c.sportId ? [[c.sportId, c.sportName ?? c.sportId] as [string, string]] : [])))
    .sort((a, b) => a[1].localeCompare(b[1], 'es'));
  const divisions = [...new Set(cards.flatMap((c) => (c.division ? [c.division] : [])))].sort((a, b) => a.localeCompare(b, 'es'));
  const owners = uniq(cards.flatMap((c) => (c.ownerId ? [[c.ownerId, c.ownerName ?? c.ownerId] as [string, string]] : [])))
    .sort((a, b) => a[1].localeCompare(b[1], 'es'));
  return { sports, divisions, owners };
}

/* ───────────────────────────── Orden (tabla) ───────────────────────────── */

export type SortKey = 'priority' | 'athlete' | 'institution' | 'phase' | 'due' | 'updated';
export type SortDir = 'asc' | 'desc';

/**
 * Orden de la tabla. «priority» es el orden de trabajo del motor (rank). En el resto, los vacíos (sin plazo)
 * van siempre al final y los empates se deshacen por el orden de trabajo, así el resultado es estable.
 */
export function sortCards(cards: BoardCard[], key: SortKey, dir: SortDir = 'asc'): BoardCard[] {
  const sign = dir === 'asc' ? 1 : -1;
  const val = (c: BoardCard): string | number | null => {
    switch (key) {
      case 'athlete': return fold(c.athleteName);
      case 'institution': return fold(c.institutionName);
      case 'phase': return phaseIndex(c.phaseId);
      case 'due': return c.due ? c.due.slice(0, 10) : null;
      case 'updated': return Date.parse(c.updatedAt);
      default: return c.rank;
    }
  };
  return [...cards].sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null && y != null) return 1;
    if (y == null && x != null) return -1;
    if (x != null && y != null && x !== y) {
      const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es');
      if (cmp) return cmp * sign;
    }
    return a.rank - b.rank;
  });
}

/* ───────────────────────────── Resumen ───────────────────────────── */

export function summarize(cards: BoardCard[]) {
  return {
    active: cards.length,
    overdue: cards.filter(isOverdueCard).length,
    stale: cards.filter((c) => c.stale).length,
    committed: cards.filter((c) => c.stage === 'committed').length,
    byPhase: CASE_PHASES.map((p) => ({ id: p.id, label: p.label, count: cards.filter((c) => c.phaseId === p.id).length })),
  };
}

/** Aplica un movimiento a la lista (para la actualización optimista y la demo). */
export function applyMove(cards: BoardCard[], id: string, toPhase: PhaseId): BoardCard[] {
  return cards.map((c) => {
    if (c.id !== id) return c;
    const stage = moveTarget(c.stage, toPhase);
    return stage ? { ...c, stage, phaseId: toPhase } : c;
  });
}
