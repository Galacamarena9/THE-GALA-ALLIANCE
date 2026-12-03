import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agencySteps, recruitSteps, summarize, checklistMode, progressDelta, stepEventKey, completedEventKey, checklistTexts, EMPTY_STATE,
  type AgencyFacts, type RecruitFacts,
} from './onboarding-checklist.ts';
import { EN } from '../i18n/en.ts';

const agencyNone: AgencyFacts = { org: null, members: 0, invitations: 0, athletes: 0, cases: 0, notificationPrefs: 0, subscribed: false };
const agencyFull: AgencyFacts = {
  org: { name: 'Norte Sports', country: 'ES', website: 'https://norte.es', verification: 'verified' },
  members: 2, invitations: 0, athletes: 3, cases: 1, notificationPrefs: 5, subscribed: true,
};
const recruitNone: RecruitFacts = { org: null, programs: 0, needs: 0, savedSearches: 0, members: 1, invitations: 0, candidates: 0, opportunities: 0 };
const recruitFull: RecruitFacts = { org: { website: 'https://state.edu', verification: 'verified' }, programs: 1, needs: 2, savedSearches: 1, members: 1, invitations: 1, candidates: 4, opportunities: 1 };

test('agencia: los pasos pedidos, en orden, con obligatorio/opcional y pantalla exacta', () => {
  const s = agencySteps(agencyNone);
  assert.deepEqual(s.map((x) => x.key), ['profile', 'verification', 'team', 'import', 'process', 'alerts', 'plan']);
  assert.deepEqual(s.filter((x) => x.required).map((x) => x.key), ['profile', 'verification', 'import', 'process']);
  assert.equal(s.find((x) => x.key === 'import')!.href, '/app/portfolio#importar');
  assert.ok(s.every((x) => x.href.startsWith('/app/') && !x.done));
});

test('agencia: cada paso se marca solo con datos reales', () => {
  assert.ok(agencySteps(agencyFull).every((x) => x.done));
  // Perfil incompleto: falta el país.
  const noCountry = agencySteps({ ...agencyFull, org: { ...agencyFull.org!, country: null } });
  assert.equal(noCountry.find((x) => x.key === 'profile')!.done, false);
  // Verificación enviada cuenta como hecha (con su estado); rechazada no.
  const sub = agencySteps({ ...agencyFull, org: { ...agencyFull.org!, verification: 'submitted' } }).find((x) => x.key === 'verification')!;
  assert.equal(sub.done, true); assert.equal(sub.status, 'En revisión');
  assert.equal(agencySteps({ ...agencyFull, org: { ...agencyFull.org!, verification: 'rejected' } }).find((x) => x.key === 'verification')!.done, false);
  // Equipo: basta con una invitación enviada; una sola persona sin invitaciones no cuenta.
  assert.equal(agencySteps({ ...agencyFull, members: 1, invitations: 1 }).find((x) => x.key === 'team')!.done, true);
  assert.equal(agencySteps({ ...agencyFull, members: 1, invitations: 0 }).find((x) => x.key === 'team')!.done, false);
  // La prueba gratuita no es «elegir plan».
  assert.equal(agencySteps({ ...agencyFull, subscribed: false }).find((x) => x.key === 'plan')!.done, false);
});

test('coach/universidad: los pasos pedidos y sus datos', () => {
  const s = recruitSteps(recruitNone);
  assert.deepEqual(s.map((x) => x.key), ['organization', 'verification', 'program', 'needs', 'search', 'team', 'first_list', 'opportunity']);
  assert.ok(s.every((x) => !x.done));
  assert.ok(recruitSteps(recruitFull).every((x) => x.done));
  assert.equal(recruitSteps({ ...recruitFull, org: { website: '  ', verification: 'verified' } })[0].done, false);
});

test('resumen: activación con los obligatorios y siguiente paso obligatorio primero', () => {
  const steps = agencySteps({ ...agencyFull, subscribed: false, notificationPrefs: 0, org: { ...agencyFull.org!, verification: 'unverified' } });
  const s = summarize(steps);
  assert.equal(s.total, 7); assert.equal(s.requiredTotal, 4); assert.equal(s.requiredDone, 3);
  assert.equal(s.activated, false); assert.equal(s.complete, false);
  assert.equal(s.next?.key, 'verification');
  const opt = summarize(agencySteps({ ...agencyFull, subscribed: false }));
  assert.equal(opt.activated, true); assert.equal(opt.complete, false); assert.equal(opt.next?.key, 'plan');
  assert.equal(summarize(agencySteps(agencyFull)).next, null);
});

test('modo: lista, oculta (reanudable), «todo listo» 7 días y nada', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const half = summarize(agencySteps(agencyNone));
  const full = summarize(agencySteps(agencyFull));
  assert.equal(checklistMode(half, EMPTY_STATE, now), 'list');
  assert.equal(checklistMode(half, { ...EMPTY_STATE, hiddenAt: '2026-12-01T00:00:00Z' }, now), 'hidden');
  assert.equal(checklistMode(full, { ...EMPTY_STATE, completedAt: '2026-12-08T00:00:00Z' }, now), 'done');
  assert.equal(checklistMode(full, { ...EMPTY_STATE, completedAt: '2026-11-20T00:00:00Z' }, now), 'gone');
  assert.equal(checklistMode(full, { ...EMPTY_STATE, hiddenAt: '2026-12-09T00:00:00Z' }, now), 'gone');
});

test('medición sin duplicados: solo los pasos nuevos y la activación una vez', () => {
  const steps = agencySteps({ ...agencyNone, org: { name: 'Norte', country: 'ES', website: 'https://n.es', verification: 'submitted' } });
  const d1 = progressDelta(steps, EMPTY_STATE);
  assert.deepEqual(d1.newSteps, ['profile', 'verification']);
  assert.equal(d1.activatedNow, false);
  const d2 = progressDelta(steps, { ...EMPTY_STATE, loggedSteps: d1.loggedSteps });
  assert.deepEqual(d2.newSteps, []);
  const all = agencySteps(agencyFull);
  const d3 = progressDelta(all, { ...EMPTY_STATE, loggedSteps: d1.loggedSteps });
  assert.deepEqual(d3.newSteps, ['team', 'import', 'process', 'alerts', 'plan']);
  assert.equal(d3.activatedNow, true);
  assert.equal(progressDelta(all, { hiddenAt: null, completedAt: '2026-12-01T00:00:00Z', loggedSteps: d3.loggedSteps }).activatedNow, false);
  // Un paso que vuelve a estar pendiente no borra lo ya registrado.
  assert.ok(progressDelta(agencySteps(agencyNone), { ...EMPTY_STATE, loggedSteps: ['profile'] }).loggedSteps.includes('profile'));
});

test('claves de idempotencia cortas y estables', () => {
  assert.equal(stepEventKey('recruit', 'first_list'), 'onb:recruit:first_list');
  assert.equal(completedEventKey('agency'), 'onb:agency:completed');
  for (const k of [...agencySteps(agencyNone), ...recruitSteps(recruitNone)].map((s) => stepEventKey('recruit', s.key))) assert.ok(k.length <= 80);
});

test('cada texto de la lista tiene traducción al inglés', () => {
  const missing = [...checklistTexts(), 'Empieza aquí', 'Tus primeros pasos', 'Obligatorio', 'Opcional', 'Hecho', 'Ocultar la lista', 'Mostrar mis primeros pasos', 'Todo listo', 'Lo esencial está hecho. Los pasos opcionales te ayudan a sacarle más partido.', 'Has completado los primeros pasos.', 'pasos hechos', 'Siguiente', 'Primeros pasos', 'Los pasos se marcan solos cuando lo haces en la app.', 'Ocultar']
    .filter((t) => !(t in EN));
  assert.deepEqual(missing, []);
});
