import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_FILTERS, STALE_AFTER_DAYS, activeFilterCount, applyMove, daysSince, filterCards, filterOptions, fold, isOverdueCard,
  isStale, moveOptions, moveTarget, phaseOfStage, sortCards, summarize, updatedText, type BoardCard,
} from './agency-pipeline-board.ts';
import { phaseMove } from './agent-home.ts';
import { CASE_PHASES, STALE_DAYS } from './agency-cases.ts';

const card = (id: string, over: Partial<BoardCard> = {}): BoardCard => ({
  id, agencyId: 'org-1', athleteId: 'a1', athleteName: 'Atleta', institutionName: 'Universidad', stage: 'contacted', phaseId: 'introduction',
  cycle: '2027-28', sportId: 'basketball', sportName: 'Baloncesto', division: null, gradYear: null, ownerId: 'u1', ownerName: 'Carlos Ruiz',
  updatedAt: '2026-12-01T10:00:00Z', daysSinceUpdate: 0, stale: false, rank: 0, movable: true, action: 'Revisar el proceso', actor: 'agent',
  due: null, dueLabel: null, state: 'ready', stateLabel: 'Por hacer', turnLabel: 'Te toca', actorLabel: 'Tú', blocker: null, cta: { label: 'Abrir proceso', href: `/app/pipeline/${id}` }, ...over,
});

test('moveTarget: hacia delante entra en el primer paso; hacia atrás en el último (nunca «committed»)', () => {
  assert.equal(moveTarget('contacted', 'evaluation'), 'active_conversation');
  assert.equal(moveTarget('contacted', 'offer'), 'offer_discussion');
  assert.equal(moveTarget('contacted', 'placed'), 'decision_pending');
  assert.equal(moveTarget('offer_discussion', 'introduction'), 'response_received');
  assert.equal(moveTarget('decision_pending', 'evaluation'), 'academic_review');
  assert.equal(moveTarget('active_conversation', 'placed'), 'decision_pending');
});

test('moveTarget: sin movimiento válido devuelve null (misma fase, cerrado, comprometido, desconocido)', () => {
  assert.equal(moveTarget('contacted', 'introduction'), null);
  assert.equal(moveTarget('research', 'introduction'), null);
  assert.equal(moveTarget('closed', 'evaluation'), null);
  assert.equal(moveTarget('committed', 'offer'), null);
  assert.equal(moveTarget('no_existe', 'offer'), null);
  assert.equal(moveTarget('contacted', 'no_existe'), null);
});

test('moveTarget coincide con los botones anterior/siguiente de siempre (phaseMove)', () => {
  for (const p of CASE_PHASES) {
    for (const stage of p.stages) {
      const i = CASE_PHASES.findIndex((x) => x.id === p.id);
      const next = CASE_PHASES[i + 1], prev = CASE_PHASES[i - 1];
      assert.equal(next ? moveTarget(stage, next.id) : null, phaseMove(stage, 'next')?.stage ?? null, `${stage} → siguiente`);
      assert.equal(prev ? moveTarget(stage, prev.id) : null, phaseMove(stage, 'prev')?.stage ?? null, `${stage} → anterior`);
    }
  }
});

test('moveOptions: las otras 4 fases para un proceso abierto; ninguna para uno comprometido', () => {
  assert.deepEqual(moveOptions('contacted').map((o) => o.phaseId), ['evaluation', 'visit', 'offer', 'placed']);
  assert.deepEqual(moveOptions('evaluation_visit').map((o) => o.phaseId), ['introduction', 'evaluation', 'offer', 'placed']);
  assert.deepEqual(moveOptions('committed'), []);
  assert.deepEqual(moveOptions('closed'), []);
});

test('phaseOfStage y applyMove: el movimiento cambia paso y fase; un movimiento inválido no toca nada', () => {
  assert.equal(phaseOfStage('academic_review'), 'evaluation');
  assert.equal(phaseOfStage('closed'), null);
  const cards = [card('c1'), card('c2', { stage: 'committed', phaseId: 'placed' })];
  const moved = applyMove(cards, 'c1', 'visit');
  assert.equal(moved[0].stage, 'evaluation_visit');
  assert.equal(moved[0].phaseId, 'visit');
  assert.equal(cards[0].stage, 'contacted', 'no muta la lista original');
  assert.deepEqual(applyMove(cards, 'c2', 'offer')[1], cards[1]);
});

test('parado: misma regla y umbral que el resto de la app (14 días sin cambios; cerrados y comprometidos nunca)', () => {
  assert.equal(STALE_AFTER_DAYS, STALE_DAYS);
  assert.equal(STALE_AFTER_DAYS, 14);
  const now = new Date('2026-12-21T12:00:00Z');
  assert.equal(isStale({ stage: 'contacted', updatedAt: '2026-12-06T11:00:00Z' }, now), true);
  assert.equal(isStale({ stage: 'contacted', updatedAt: '2026-12-08T12:00:00Z' }, now), false);
  assert.equal(isStale({ stage: 'committed', updatedAt: '2026-01-01T00:00:00Z' }, now), false);
  assert.equal(isStale({ stage: 'closed', updatedAt: '2026-01-01T00:00:00Z' }, now), false);
});

test('vencido: solo cuando la siguiente acción del motor está vencida', () => {
  assert.equal(isOverdueCard({ state: 'overdue' }), true);
  for (const s of ['blocked', 'today', 'soon', 'waiting', 'ready', 'done'] as const) assert.equal(isOverdueCard({ state: s }), false);
});

test('daysSince y updatedText: días enteros por fecha, nunca negativos', () => {
  assert.equal(daysSince('2026-12-21T23:59:00Z', '2026-12-21'), 0);
  assert.equal(daysSince('2026-12-20T00:01:00Z', '2026-12-21'), 1);
  assert.equal(daysSince('2026-12-18T08:00:00Z', '2026-12-21'), 3);
  assert.equal(daysSince('2026-12-25T08:00:00Z', '2026-12-21'), 0);
  assert.equal(daysSince('no-es-fecha', '2026-12-21'), 0);
  assert.equal(updatedText(0), 'Actualizado hoy');
  assert.equal(updatedText(1), 'Actualizado ayer');
  assert.equal(updatedText(3), 'Actualizado hace 3 días');
});

test('filtros: texto sin tildes en atleta o universidad, deporte, división, responsable y solo vencidas', () => {
  const cards = [
    card('c1', { athleteName: 'Sofía Martín', institutionName: 'Harbor Tech', sportId: 'football', division: 'NCAA D1', ownerId: 'u2', state: 'overdue' }),
    card('c2', { athleteName: 'Marcos Jiménez', institutionName: 'Northfield University', sportId: 'basketball', division: 'NCAA D2' }),
    card('c3', { athleteName: 'Daniel Kim', institutionName: 'Pinecrest University', sportId: 'football', division: null }),
  ];
  const ids = (f: Partial<typeof EMPTY_FILTERS>) => filterCards(cards, { ...EMPTY_FILTERS, ...f }).map((c) => c.id);
  assert.deepEqual(ids({}), ['c1', 'c2', 'c3']);
  assert.deepEqual(ids({ q: 'sofia' }), ['c1']);
  assert.deepEqual(ids({ q: '  JIMÉNEZ ' }), ['c2']);
  assert.deepEqual(ids({ q: 'university' }), ['c2', 'c3']);
  assert.deepEqual(ids({ sport: 'football' }), ['c1', 'c3']);
  assert.deepEqual(ids({ division: 'NCAA D1' }), ['c1']);
  assert.deepEqual(ids({ owner: 'u2' }), ['c1']);
  assert.deepEqual(ids({ overdueOnly: true }), ['c1']);
  assert.deepEqual(ids({ sport: 'football', overdueOnly: true, q: 'harbor' }), ['c1']);
  assert.deepEqual(ids({ q: 'nadie' }), []);
  assert.equal(activeFilterCount(EMPTY_FILTERS), 0);
  assert.equal(activeFilterCount({ ...EMPTY_FILTERS, q: '   ' }), 0);
  assert.equal(activeFilterCount({ q: 'x', sport: 'football', division: '', owner: 'u1', overdueOnly: true }), 4);
  assert.equal(fold('Ñandú Ávila'), 'nandu avila');
});

test('filterOptions: solo valores presentes, sin repetir y ordenados', () => {
  const o = filterOptions([
    card('c1', { sportId: 'tennis', sportName: 'Tenis', division: 'NCAA D2', ownerId: 'u2', ownerName: 'Ana Gil' }),
    card('c2', { sportId: 'basketball', sportName: 'Baloncesto', division: 'NCAA D1' }),
    card('c3', { sportId: 'tennis', sportName: 'Tenis', division: null, ownerId: null, ownerName: null }),
  ]);
  assert.deepEqual(o.sports, [['basketball', 'Baloncesto'], ['tennis', 'Tenis']]);
  assert.deepEqual(o.divisions, ['NCAA D1', 'NCAA D2']);
  assert.deepEqual(o.owners, [['u2', 'Ana Gil'], ['u1', 'Carlos Ruiz']]);
});

test('orden: prioridad por defecto, columnas en ambos sentidos, vacíos al final y empates estables', () => {
  const cards = [
    card('c1', { rank: 2, athleteName: 'Sofía', institutionName: 'Harbor', phaseId: 'offer', due: '2026-12-24', updatedAt: '2026-12-10T00:00:00Z' }),
    card('c2', { rank: 0, athleteName: 'Álex', institutionName: 'Lago College', phaseId: 'evaluation', due: null, updatedAt: '2026-12-20T00:00:00Z' }),
    card('c3', { rank: 1, athleteName: 'Marcos', institutionName: 'Northfield', phaseId: 'introduction', due: '2026-12-19', updatedAt: '2026-12-01T00:00:00Z' }),
    card('c4', { rank: 3, athleteName: 'Marcos', institutionName: 'Westbrook', phaseId: 'introduction', due: null, updatedAt: '2026-12-15T00:00:00Z' }),
  ];
  const ids = (k: Parameters<typeof sortCards>[1], d?: 'asc' | 'desc') => sortCards(cards, k, d).map((c) => c.id);
  assert.deepEqual(ids('priority'), ['c2', 'c3', 'c1', 'c4']);
  assert.deepEqual(ids('athlete'), ['c2', 'c3', 'c4', 'c1'], 'sin tildes: Álex primero; empate Marcos por prioridad');
  assert.deepEqual(ids('athlete', 'desc'), ['c1', 'c3', 'c4', 'c2']);
  assert.deepEqual(ids('institution'), ['c1', 'c2', 'c3', 'c4']);
  assert.deepEqual(ids('phase'), ['c3', 'c4', 'c2', 'c1']);
  assert.deepEqual(ids('due'), ['c3', 'c1', 'c2', 'c4'], 'sin plazo al final');
  assert.deepEqual(ids('due', 'desc'), ['c1', 'c3', 'c2', 'c4'], 'sin plazo al final también al invertir');
  assert.deepEqual(ids('updated', 'desc'), ['c2', 'c4', 'c1', 'c3']);
  assert.deepEqual(cards.map((c) => c.id), ['c1', 'c2', 'c3', 'c4'], 'no muta la lista original');
});

test('resumen: activos, vencidos, parados, comprometidos y procesos por fase (siempre las 5)', () => {
  const s = summarize([
    card('c1', { state: 'overdue', phaseId: 'evaluation', stage: 'active_conversation' }),
    card('c2', { stale: true }),
    card('c3', { stage: 'committed', phaseId: 'placed' }),
  ]);
  assert.equal(s.active, 3);
  assert.equal(s.overdue, 1);
  assert.equal(s.stale, 1);
  assert.equal(s.committed, 1);
  assert.deepEqual(s.byPhase.map((p) => [p.id, p.count]), [['introduction', 1], ['evaluation', 1], ['visit', 0], ['offer', 0], ['placed', 1]]);
  assert.deepEqual(summarize([]).byPhase.map((p) => p.count), [0, 0, 0, 0, 0]);
});
