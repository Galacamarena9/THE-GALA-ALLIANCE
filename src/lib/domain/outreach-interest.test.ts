import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysAgoText, interestSignal, sortInterest, summarizeInterest, viewsText, type OutreachInterestRow } from './outreach-interest.ts';

const row = (id: string, over: Partial<OutreachInterestRow> = {}): OutreachInterestRow => ({
  id, case_id: `c-${id}`, athlete_id: 'a1', institution_name: 'Example State University', stage: 'contacted',
  to_email: 'coach@example.edu', status: 'sent', sent_at: '2026-12-01T10:00:00Z', replied_at: null,
  created_at: '2026-12-01T09:00:00Z', views: 0, last_viewed_at: null, link_active: true, ...over,
});

test('interés · cada envío dice qué pide: seguimiento, sin abrir, respondido, rebotado o borrador', () => {
  assert.equal(interestSignal(row('1', { views: 2 })), 'follow_up');
  assert.equal(interestSignal(row('2')), 'not_opened');
  assert.equal(interestSignal(row('3', { status: 'no_reply' })), 'not_opened');
  assert.equal(interestSignal(row('4', { status: 'replied', views: 3 })), 'replied');
  assert.equal(interestSignal(row('5', { status: 'bounced' })), 'bounced');
  assert.equal(interestSignal(row('6', { status: 'draft', sent_at: null })), 'draft');
  // Un borrador que alguien abrió (se envió sin marcarlo) pide seguimiento igual.
  assert.equal(interestSignal(row('7', { status: 'draft', views: 1 })), 'follow_up');
});

test('interés · orden de trabajo: abiertos sin respuesta (el más reciente arriba), luego sin abrir (el más antiguo arriba)', () => {
  const rows = [
    row('replied', { status: 'replied', views: 1, last_viewed_at: '2026-12-12T10:00:00Z' }),
    row('newSent', { sent_at: '2026-12-10T10:00:00Z' }),
    row('oldOpen', { views: 1, last_viewed_at: '2026-12-02T10:00:00Z' }),
    row('draft', { status: 'draft', sent_at: null }),
    row('oldSent', { sent_at: '2026-11-20T10:00:00Z' }),
    row('newOpen', { views: 4, last_viewed_at: '2026-12-11T10:00:00Z' }),
    row('bounced', { status: 'bounced' }),
  ];
  assert.deepEqual(sortInterest(rows).map((r) => r.id), ['newOpen', 'oldOpen', 'oldSent', 'newSent', 'replied', 'bounced', 'draft']);
  assert.equal(rows[0].id, 'replied', 'no cambia el array original');
});

test('interés · cifras de cabecera sin contar borradores como enviados', () => {
  const s = summarizeInterest([
    row('a', { views: 2 }), row('b'), row('c', { status: 'replied', views: 1 }), row('d', { status: 'draft', sent_at: null }),
  ]);
  assert.deepEqual(s, { sent: 3, opened: 2, followUp: 1, replied: 1, notOpened: 1 });
  assert.deepEqual(summarizeInterest([]), { sent: 0, opened: 0, followUp: 0, replied: 0, notOpened: 0 });
  // Un borrador que alguien abrió cuenta como enviado y abierto: «abiertos sin respuesta» nunca supera a «abiertos».
  const s2 = summarizeInterest([row('e', { status: 'draft', sent_at: null, views: 1 })]);
  assert.deepEqual(s2, { sent: 1, opened: 1, followUp: 1, replied: 0, notOpened: 0 });
  assert.ok(s2.followUp <= s2.opened);
});

test('interés · textos de aperturas y fechas relativas', () => {
  const now = new Date('2026-12-13T08:00:00Z');
  assert.equal(viewsText(row('x'), now), 'Sin abrir');
  assert.equal(viewsText(row('x', { views: 1, last_viewed_at: '2026-12-13T07:00:00Z' }), now), 'Abierto 1 vez · la última, hoy');
  assert.equal(viewsText(row('x', { views: 3, last_viewed_at: '2026-12-12T23:00:00Z' }), now), 'Abierto 3 veces · la última, ayer');
  assert.equal(daysAgoText('2026-12-03T12:00:00Z', now), 'hace 10 días');
  assert.equal(daysAgoText('2026-12-14T12:00:00Z', now), 'hoy', 'una fecha futura (reloj desfasado) no da días negativos');
});
