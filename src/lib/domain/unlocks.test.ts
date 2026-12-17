import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PREMIUM_FEATURES, featureState, unlockSummary } from './unlocks.ts';

test('7 funciones de pago: 4 de Core y 3 de Elite (invitar a la familia es gratis)', () => {
  assert.equal(PREMIUM_FEATURES.length, 7);
  assert.equal(PREMIUM_FEATURES.filter((f) => f.plan === 'family_core').length, 4);
  assert.equal(PREMIUM_FEATURES.filter((f) => f.plan === 'family_elite').length, 3);
});

test('el plan gratis ve todo bloqueado; Core desbloquea lo suyo; Elite y Signature todo', () => {
  const core = PREMIUM_FEATURES.find((f) => f.plan === 'family_core')!;
  const elite = PREMIUM_FEATURES.find((f) => f.plan === 'family_elite')!;
  assert.equal(featureState('free', core), 'locked');
  assert.equal(featureState('family_core', core), 'unlocked');
  assert.equal(featureState('family_core', elite), 'locked');
  assert.equal(featureState('family_signature', elite), 'unlocked');
});

test('resumen: cuántas tiene y cuál es el siguiente plan', () => {
  assert.deepEqual(unlockSummary('free'), { unlocked: 0, total: 7, next: 'family_core' });
  assert.deepEqual(unlockSummary('family_core'), { unlocked: 4, total: 7, next: 'family_elite' });
  assert.deepEqual(unlockSummary('family_elite'), { unlocked: 7, total: 7, next: null });
});
