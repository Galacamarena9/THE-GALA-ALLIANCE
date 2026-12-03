import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deadlineWindow, dispatchKey, documentExpiryState, passportMissing, passportNoticeDue, summarizeRuns, type AutomationRunRow } from './automations.ts';

test('plazos: solo a 7 y a 2 días; otra fecha abre otra ventana', () => {
  assert.equal(deadlineWindow('2027-01-03', '2027-01-10'), 'd7:2027-01-10');
  assert.equal(deadlineWindow('2027-01-08', '2027-01-10'), 'd2:2027-01-10');
  assert.equal(deadlineWindow('2027-01-09', '2027-01-10'), null);
  assert.equal(deadlineWindow('2027-01-03', null), null);
  assert.notEqual(deadlineWindow('2027-01-03', '2027-01-10'), deadlineWindow('2027-01-04', '2027-01-11'));
});

test('documentos: caducado, por caducar (≤ 30 días) o nada', () => {
  assert.equal(documentExpiryState('2027-01-10', '2027-01-09'), 'expired');
  assert.equal(documentExpiryState('2027-01-10', '2027-01-10'), 'expiring');
  assert.equal(documentExpiryState('2027-01-10', '2027-02-09'), 'expiring');
  assert.equal(documentExpiryState('2027-01-10', '2027-02-10'), null);
  assert.equal(documentExpiryState('2027-01-10', null), null);
});

test('idempotencia: la misma regla, objeto, ventana y destinatario dan la misma clave; un envío por clave', () => {
  const sent = new Set<string>();
  const deliver = (k: string) => (sent.has(k) ? false : (sent.add(k), true));
  const keys = [dispatchKey('deadline', 'o1', 'd7:2027-01-10', 'u1'), dispatchKey('deadline', 'o1', 'd7:2027-01-10', 'u2'), dispatchKey('offer_task', 'o1', 'case:c1', null)];
  assert.deepEqual(keys.map(deliver), [true, true, true]);
  assert.deepEqual(keys.map(deliver), [false, false, false], 'la segunda ejecución no envía nada');
  assert.notEqual(dispatchKey('deadline', 'o1', 'd7:2027-01-10', 'u1'), dispatchKey('deadline', 'o1', 'd2:2027-01-10', 'u1'));
});

test('el SQL usa la misma clave única que el espejo (regla, objeto, ventana, destinatario)', () => {
  const sql = readFileSync(new URL('../../../supabase/migrations/20270103000100_automation_engine.sql', import.meta.url), 'utf8');
  assert.match(sql, /unique nulls not distinct \(rule, object_id, time_window, recipient_id\)/);
  assert.match(sql, /on conflict do nothing/);
  assert.match(sql, /in \(7, 2\)/, 'umbrales 7 y 2');
  assert.match(sql, /current_date \+ 30/);
});

test('Passport: lista lo que falta; una sola vez entre el día 7 y el 30', () => {
  const empty = passportMissing({ hasGrade: false, hasHighlight: false });
  assert.deepEqual(empty, ['deporte y posición', 'año de graduación', 'equipo y nivel actual', 'nota media', 'Highlight Reel']);
  assert.deepEqual(passportMissing({ sport_id: 'basketball', primary_position_id: 1, graduation_year: 2027, current_team: 'X', competitive_level: 'Y', hasGrade: true, hasHighlight: true }), []);
  assert.equal(passportNoticeDue('2027-01-01T10:00:00Z', '2027-01-08T11:00:00Z', empty), true);
  assert.equal(passportNoticeDue('2027-01-01T10:00:00Z', '2027-01-05T11:00:00Z', empty), false, 'antes del día 7');
  assert.equal(passportNoticeDue('2026-11-01T10:00:00Z', '2027-01-08T11:00:00Z', empty), false, 'cuentas antiguas no');
  assert.equal(passportNoticeDue('2027-01-01T10:00:00Z', '2027-01-08T11:00:00Z', []), false, 'completo');
});

test('resumen de ejecuciones para admins', () => {
  const run = (o: Partial<AutomationRunRow>): AutomationRunRow => ({ id: 1, rule: 'deadline', status: 'ok', notices: 0, tasks: 0, flagged: 0, error: null, started_at: '2027-01-10T09:23:00Z', finished_at: '2027-01-10T09:23:01Z', ...o });
  const s = summarizeRuns([run({ notices: 3 }), run({ rule: 'offer_recorded', tasks: 1, notices: 2 }), run({ status: 'error', error: 'x' }), run({ started_at: '2027-01-08T09:00:00Z', notices: 50 })], '2027-01-10T10:00:00Z');
  assert.equal(s.notices24h, 5); assert.equal(s.tasks24h, 1); assert.equal(s.errors24h, 1); assert.equal(s.stale, false);
  assert.equal(summarizeRuns([], '2027-01-10T10:00:00Z').stale, true);
});
