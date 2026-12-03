import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUPPORT_FILTERS, SUPPORT_CATEGORIES, SUPPORT_CATEGORY_LABEL, USER_PRIORITIES, filterSupportCases, parseSupportFilters,
  sortSupportQueue, supportErrorMessage, supportSummary, type SupportCaseRow,
} from './support.ts';
import {
  MODERATION_KINDS, caseCategoryFor, classifyReport, filterModerationQueue, parseModerationFilters, pendingByKind, severityOf,
  sortModerationQueue, type QueueRow,
} from './moderation-queue.ts';

const sc = (o: Partial<SupportCaseRow> & { id: string }): SupportCaseRow => ({
  subject: 'Asunto', body: 'Texto del caso', category: 'other', status: 'open', priority: 'normal', escalated_at: null,
  created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z', ...o,
});

test('soporte: temas pedidos en el addendum y «urgente» nunca lo elige la persona', () => {
  for (const c of ['account', 'billing', 'verification', 'platform', 'onboarding', 'other']) assert.ok((SUPPORT_CATEGORIES as readonly string[]).includes(c), c);
  assert.match(SUPPORT_CATEGORY_LABEL.onboarding, /empezar/i);
  assert.equal((USER_PRIORITIES as readonly string[]).includes('urgent'), false);
});

test('soporte: los filtros de la URL nunca rompen y por defecto muestran lo activo', () => {
  assert.deepEqual(parseSupportFilters({}), DEFAULT_SUPPORT_FILTERS);
  assert.deepEqual(parseSupportFilters({ estado: 'hack', tema: 'x', prioridad: ['urgent', 'low'], escalados: '1' }),
    { status: 'active', category: 'all', priority: 'urgent', escalated: true });
  assert.equal(parseSupportFilters({ estado: 'waiting_user' }).status, 'waiting_user');
  assert.equal(parseSupportFilters({ tema: 'data' }).category, 'data', 'temas antiguos siguen filtrables');
});

test('soporte: filtra por estado, tema, prioridad y escalado', () => {
  const rows = [
    sc({ id: 'a', status: 'open', category: 'billing' }),
    sc({ id: 'b', status: 'resolved', category: 'billing' }),
    sc({ id: 'c', status: 'waiting_user', category: 'onboarding', priority: 'high', escalated_at: '2026-12-02T00:00:00Z' }),
  ];
  assert.deepEqual(filterSupportCases(rows, DEFAULT_SUPPORT_FILTERS).map((r) => r.id), ['a', 'c']);
  assert.deepEqual(filterSupportCases(rows, { ...DEFAULT_SUPPORT_FILTERS, status: 'all', category: 'billing' }).map((r) => r.id), ['a', 'b']);
  assert.deepEqual(filterSupportCases(rows, { ...DEFAULT_SUPPORT_FILTERS, escalated: true }).map((r) => r.id), ['c']);
  assert.deepEqual(filterSupportCases(rows, { ...DEFAULT_SUPPORT_FILTERS, priority: 'high' }).map((r) => r.id), ['c']);
});

test('soporte: la cola pone primero lo que nos toca, luego escalados, prioridad y antigüedad', () => {
  const rows = [
    sc({ id: 'waiting-urgent', status: 'waiting_user', priority: 'urgent' }),
    sc({ id: 'old-normal', priority: 'normal', created_at: '2026-11-01T00:00:00Z' }),
    sc({ id: 'new-normal', priority: 'normal', created_at: '2026-12-02T00:00:00Z' }),
    sc({ id: 'high', priority: 'high', created_at: '2026-12-03T00:00:00Z' }),
    sc({ id: 'escalated-low', priority: 'low', escalated_at: '2026-12-02T00:00:00Z' }),
    sc({ id: 'closed', status: 'closed', priority: 'urgent' }),
  ];
  assert.deepEqual(sortSupportQueue(rows).map((r) => r.id), ['escalated-low', 'high', 'old-normal', 'new-normal', 'waiting-urgent', 'closed']);
  assert.deepEqual(supportSummary(rows), { active: 5, waitingUs: 4, escalated: 1, urgent: 2 });
});

test('soporte: errores de la BD en lenguaje claro', () => {
  assert.match(supportErrorMessage('admin_only'), /rol de soporte/);
  assert.match(supportErrorMessage('case_closed'), /cerrado/);
  assert.match(supportErrorMessage('rate_limited'), /límite/);
  assert.equal(supportErrorMessage('boom'), 'No se ha podido completar.');
});

const qr = (o: Partial<QueueRow> & { id: string }): QueueRow => ({
  entity_type: 'opportunity', entity_id: 'e', reason: 'fake_or_misleading', details: null, status: 'open', priority: 2,
  created_at: '2026-12-01T00:00:00Z', decided_at: null, decision_reason: null, case_id: null, case_status: null,
  involves_minor: false, same_entity_reports: 1, events: [], ...o,
});

test('moderación: clasifica las denuncias existentes en los tipos del addendum', () => {
  assert.equal(classifyReport('opportunity', 'fake_or_misleading'), 'fake_opportunity');
  assert.equal(classifyReport('opportunity', 'false_guarantee'), 'fake_opportunity');
  assert.equal(classifyReport('opportunity', 'incorrect_cost'), 'misleading_scholarship');
  assert.equal(classifyReport('campaign', 'misleading_fees'), 'misleading_scholarship');
  assert.equal(classifyReport('organization', 'payment_request'), 'fraudulent_org');
  assert.equal(classifyReport('institution', 'impersonation'), 'fraudulent_org');
  assert.equal(classifyReport('contact_request', 'spam'), 'inappropriate_message');
  assert.equal(classifyReport('athlete_profile', 'impersonation'), 'fake_profile');
  assert.equal(classifyReport('athlete_profile', 'spam'), 'suspicious_behavior');
  assert.equal(classifyReport('organization', 'spam'), 'suspicious_behavior');
  assert.equal(classifyReport('opportunity', 'child_safety'), 'child_safety');
  assert.equal(classifyReport('desconocida', 'other'), 'suspicious_behavior');
  assert.equal(MODERATION_KINDS.length, 7);
});

test('moderación: gravedad (menores e ilegal = crítica; acumulación sube a alta; spam aislado = baja)', () => {
  assert.equal(severityOf(qr({ id: '1', involves_minor: true, reason: 'spam', priority: 3 })), 'critical');
  assert.equal(severityOf(qr({ id: '2', reason: 'illegal_content', priority: 1 })), 'critical');
  assert.equal(severityOf(qr({ id: '3', reason: 'payment_request', priority: 1 })), 'high');
  assert.equal(severityOf(qr({ id: '4', same_entity_reports: 3 })), 'high');
  assert.equal(severityOf(qr({ id: '5', reason: 'spam' })), 'low');
  assert.equal(severityOf(qr({ id: '6' })), 'medium');
});

test('moderación: lo relacionado con menores sale primero, aunque sea más reciente o menos grave', () => {
  const rows = [
    qr({ id: 'adult-illegal', reason: 'illegal_content', priority: 1, created_at: '2026-11-01T00:00:00Z' }),
    qr({ id: 'decided-minor', involves_minor: true, status: 'dismissed' }),
    qr({ id: 'minor-new', involves_minor: true, reason: 'spam', created_at: '2026-12-03T00:00:00Z' }),
    qr({ id: 'minor-old', involves_minor: true, reason: 'other', created_at: '2026-12-01T00:00:00Z', status: 'reviewing' }),
    qr({ id: 'adult-spam', reason: 'spam', created_at: '2026-10-01T00:00:00Z' }),
    qr({ id: 'adult-high', reason: 'harassment', priority: 1 }),
  ];
  assert.deepEqual(sortModerationQueue(rows).map((r) => r.id), ['minor-old', 'minor-new', 'adult-illegal', 'adult-high', 'adult-spam', 'decided-minor']);
});

test('moderación: filtros por estado, tipo y solo menores; recuento por tipo de lo pendiente', () => {
  const rows = [
    qr({ id: 'a', entity_type: 'contact_request', reason: 'harassment', involves_minor: true }),
    qr({ id: 'b', reason: 'incorrect_cost' }),
    qr({ id: 'c', status: 'actioned' }),
  ];
  const f = parseModerationFilters({});
  assert.deepEqual(filterModerationQueue(rows, f).map((r) => r.id), ['a', 'b']);
  assert.deepEqual(filterModerationQueue(rows, parseModerationFilters({ estado: 'decided' })).map((r) => r.id), ['c']);
  assert.deepEqual(filterModerationQueue(rows, parseModerationFilters({ menores: '1' })).map((r) => r.id), ['a']);
  assert.deepEqual(filterModerationQueue(rows, parseModerationFilters({ tipo: 'misleading_scholarship' })).map((r) => r.id), ['b']);
  assert.equal(parseModerationFilters({ tipo: 'nope', estado: 'x' }).kind, 'all');
  const n = pendingByKind(rows);
  assert.equal(n.inappropriate_message, 1); assert.equal(n.misleading_scholarship, 1); assert.equal(n.fake_opportunity, 0);
});

test('moderación: al escalar, un menor siempre abre caso «minor»', () => {
  assert.equal(caseCategoryFor({ involves_minor: true, entity_type: 'organization', reason: 'payment_request' }), 'minor');
  assert.equal(caseCategoryFor({ involves_minor: false, entity_type: 'organization', reason: 'payment_request' }), 'payment');
  assert.equal(caseCategoryFor({ involves_minor: false, entity_type: 'contact_request', reason: 'harassment' }), 'messaging');
  assert.equal(caseCategoryFor({ involves_minor: false, entity_type: 'opportunity', reason: 'incorrect_cost' }), 'fraud');
});

test('soporte: los avisos de Ayuda solo aceptan códigos conocidos (nada de texto libre en la URL)', async () => {
  const { supportNoticeFor, supportNoticeCode } = await import('./support.ts');
  assert.equal(supportNoticeFor('sent')?.ok, true);
  assert.equal(supportNoticeFor('Llama a este número para recuperar tu cuenta'), null);
  assert.equal(supportNoticeFor('__proto__'), null);
  assert.equal(supportNoticeFor(undefined), null);
  assert.equal(supportNoticeCode('rate_limited'), 'limit');
  assert.equal(supportNoticeCode('case_closed'), 'closed');
  assert.equal(supportNoticeCode('boom'), 'failed');
});
