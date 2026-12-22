import { dueText } from '@/lib/domain/agent-home';
import { ACTOR_LABEL, STATE_LABEL, TURN_LABEL, compareActions, type NextAction } from '@/lib/domain/next-action';
import { daysSince, isStale, phaseOfStage, type BoardCard } from '@/lib/domain/agency-pipeline-board';
import { DIVISION_LABEL } from '@/lib/domain/labels';
import type { CaseRow } from '@/lib/data/agency-cases';
import { PipelineWorkspace } from '@/components/agency/PipelineWorkspace';

const fallback = (c: CaseRow): NextAction => ({ key: 'none', action: c.nextAction ?? 'Revisar el proceso', actor: 'agent', due: c.nextActionDue, state: 'ready', blocker: null, cta: { label: 'Abrir proceso', href: `/app/pipeline/${c.id}` } });

/**
 * Agency OS · procesos en 5 fases. Prepara en el servidor una tarjeta plana por proceso abierto (siguiente acción del
 * motor determinista, días sin cambios, división y promoción si se conocen) y la pinta el cliente (PipelineWorkspace).
 * Sin datos propios: lo usan la página real, el probador y la demo pública (con datos ficticios).
 */
export function PipelineBoard({ cases, view, sportName, actions, today, canMove, gradYearOf, divisionOf, demo = false, initialOwner }: {
  cases: CaseRow[]; view: 'board' | 'table'; sportName: Map<string, string>; actions: Map<string, NextAction>; today?: string;
  /** Agencias en las que tu rol puede mover procesos (sin él, el tablero es de solo lectura). */
  canMove?: Set<string>;
  /** Promoción por atleta (athlete_directory.graduation_year, la misma que ve la agencia en su cartera). */
  gradYearOf?: Map<string, number | null>;
  /** Solo para datos ficticios del probador: división por proceso. En la app llega del directorio (CaseRow.division). */
  divisionOf?: Map<string, string>;
  /** Probador: los movimientos se ven pero no se guardan. */
  demo?: boolean;
  /** Filtro de responsable inicial (?owner=). */
  initialOwner?: string;
}) {
  const now = new Date();
  const day = today ?? now.toISOString().slice(0, 10);
  const open = cases.filter((c) => c.stage !== 'closed');
  const closed = cases.length - open.length;
  const na = (c: CaseRow) => actions.get(c.id) ?? fallback(c);
  // Orden de trabajo del motor (bloqueado, vencido, hoy, esta semana…), y a igualdad, por nombre: es el orden por defecto.
  const ordered = [...open].sort((x, y) => compareActions(na(x), na(y)) || x.athleteName.localeCompare(y.athleteName, 'es'));

  const cards: BoardCard[] = ordered.flatMap((c, rank) => {
    const phaseId = phaseOfStage(c.stage);
    if (!phaseId) return [];
    const a = na(c);
    const days = daysSince(c.updatedAt, day);
    return [{
      id: c.id, agencyId: c.agencyId, athleteId: c.athleteId, athleteName: c.athleteName, institutionName: c.institutionName,
      stage: c.stage, phaseId, cycle: c.cycle, sportId: c.sportId, sportName: c.sportId ? sportName.get(c.sportId) ?? null : null,
      division: divisionOf?.get(c.id) ?? (c.division ? DIVISION_LABEL[c.division] : null),
      gradYear: gradYearOf?.get(c.athleteId) ?? null,
      ownerId: c.ownerId, ownerName: c.ownerName, updatedAt: c.updatedAt, daysSinceUpdate: days, stale: isStale(c, now), rank,
      movable: !!canMove?.has(c.agencyId) && c.stage !== 'committed',
      action: a.action, actor: a.actor, due: a.due, dueLabel: a.due ? dueText(a.due, day) : null, state: a.state,
      stateLabel: STATE_LABEL[a.state], turnLabel: TURN_LABEL[a.actor], actorLabel: ACTOR_LABEL[a.actor], blocker: a.blocker, cta: a.cta,
    }];
  });

  return (
    <PipelineWorkspace cards={cards} closed={closed} initialView={view} initialOwner={initialOwner}
      mode={!canMove?.size ? 'readonly' : demo ? 'demo' : 'live'} />
  );
}
