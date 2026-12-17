import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deadlinesCalendar, icsEscape, icsFold } from './ics.ts';
import { pickPrintAthlete } from './print-athlete.ts';

const unfold = (s: string) => s.replace(/\r\n /g, '');
const octets = (s: string) => new TextEncoder().encode(s).length;

test('ics · escapa comas, puntos y coma, barras y saltos de línea', () => {
  // String.raw: lo que se ve es lo que va en el archivo (antes la prueba aceptaba «;» sin escapar).
  assert.equal(icsEscape('a, b; c\\d\nE\rF'), String.raw`a\, b\; c\\d\nE\nF`);
  assert.equal(icsEscape('x;y'), String.raw`x\;y`);
});

test('ics · pliega a 75 octetos sin partir caracteres y se puede desplegar', () => {
  const ascii = `SUMMARY:${'x'.repeat(200)}`;
  const folded = icsFold(ascii);
  assert.ok(folded.split('\r\n').every((l) => octets(l) <= 75));
  assert.equal(unfold(folded), ascii);
  // Incluye un carácter fuera del plano básico (dos unidades UTF-16, 4 octetos): es el que podría partirse.
  const wide = `SUMMARY:${'ñá€🏅'.repeat(30)}`;
  const f2 = icsFold(wide);
  assert.ok(f2.split('\r\n').length > 1);
  for (const l of f2.split('\r\n')) {
    assert.ok(octets(l) <= 75, `línea de ${octets(l)} octetos`);
    assert.ok(!new TextDecoder().decode(new TextEncoder().encode(l)).includes('\uFFFD'));
  }
  assert.equal(unfold(f2), wide);
  assert.equal(icsFold('END:VEVENT'), 'END:VEVENT');
});

test('ics · calendario: CRLF en todas las líneas (también la última), fecha de día y nombre sin paréntesis vacíos', () => {
  const now = new Date('2026-12-13T08:00:00Z');
  const ics = deadlinesCalendar([
    { id: '11111111-1111-4111-8111-111111111111', title: 'Beca de prueba, temporada 2027; fútbol', deadline: '2027-03-01', organization: 'Universidad de Ejemplo' },
    { id: '22222222-2222-4222-8222-222222222222', title: 'Otra', deadline: '2027-04-15', organization: null },
  ], 'https://example.com', now);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics), 'hay saltos de línea sin CR');
  assert.ok(ics.split('\r\n').every((l) => octets(l) <= 75));
  const flat = unfold(ics);
  assert.match(flat, /DTSTART;VALUE=DATE:20270301\r\n/);
  assert.match(flat, /SUMMARY:Plazo: Beca de prueba\\, temporada 2027\\; fútbol \(Universidad de Ejemplo\)\r\n/);
  assert.match(flat, /SUMMARY:Plazo: Otra\r\n/);
  assert.match(flat, /DTSTAMP:20261213T080000Z\r\n/);
  assert.equal(flat.match(/BEGIN:VEVENT/g)?.length, 2);
  assert.equal(deadlinesCalendar([], 'https://example.com', now).split('\r\n').filter(Boolean).length, 6);
  const odd = deadlinesCalendar([{ id: 'x', title: 'Sin fecha real', deadline: 'infinity', organization: null }], 'https://example.com', now);
  assert.doesNotMatch(odd, /VEVENT/);
});

test('imprimibles · el atleta pedido o el primero; nunca otro distinto del pedido', () => {
  const kids = [{ id: 'a' }, { id: 'b' }];
  assert.equal(pickPrintAthlete(kids, 'b')?.id, 'b');
  assert.equal(pickPrintAthlete(kids, undefined)?.id, 'a');
  assert.equal(pickPrintAthlete(kids, 'z'), null);
  assert.equal(pickPrintAthlete([], undefined), null);
});
