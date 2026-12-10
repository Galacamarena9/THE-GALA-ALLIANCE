import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legacyEnglish } from './english-legacy.ts';

const none = { toefl_score: null, ielts_score: null, cambridge_level: null, duolingo_score: null };

test('cada certificado del editor llega a las columnas que leen el CV, la tarjeta y los filtros', () => {
  assert.deepEqual(legacyEnglish({ ...none, toefl_score: 95 }), { english_test: 'toefl', english_score: '95' });
  assert.deepEqual(legacyEnglish({ ...none, ielts_score: 6.5 }), { english_test: 'ielts', english_score: '6.5' });
  assert.deepEqual(legacyEnglish({ ...none, duolingo_score: 120 }), { english_test: 'duolingo', english_score: '120' });
  assert.deepEqual(legacyEnglish({ ...none, cambridge_level: 'c1' }), { english_test: 'cambridge', english_score: 'C1' });
});

test('con varios certificados manda TOEFL, luego IELTS, Duolingo y Cambridge', () => {
  assert.equal(legacyEnglish({ toefl_score: 90, ielts_score: 7, cambridge_level: 'c2', duolingo_score: 130 }).english_test, 'toefl');
  assert.equal(legacyEnglish({ ...none, ielts_score: 7, cambridge_level: 'c2', duolingo_score: 130 }).english_test, 'ielts');
  assert.equal(legacyEnglish({ ...none, cambridge_level: 'b2', duolingo_score: 100 }).english_test, 'duolingo');
});

test('un 0 cuenta como dato; sin certificados, ambas columnas quedan vacías', () => {
  assert.deepEqual(legacyEnglish({ ...none, toefl_score: 0 }), { english_test: 'toefl', english_score: '0' });
  assert.deepEqual(legacyEnglish(none), { english_test: null, english_score: null });
  assert.deepEqual(legacyEnglish({ ...none, cambridge_level: '' }), { english_test: null, english_score: null });
});

test('la puntuación cabe en la columna antigua (máx. 20 caracteres)', () => {
  for (const c of [{ ...none, toefl_score: 120 }, { ...none, ielts_score: 9 }, { ...none, duolingo_score: 160 }, { ...none, cambridge_level: 'c2' }]) {
    assert.ok((legacyEnglish(c).english_score ?? '').length <= 20);
  }
});
