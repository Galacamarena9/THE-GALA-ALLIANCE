import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPARE_MAX, RECRUIT_COLUMN_SORTS, RECRUIT_SECTIONS, TALENT_COLUMN_SORTS, TALENT_SECTIONS, columnSort, compareHref, evidenceScore,
  evidenceSignals, fitCell, initials, parseCompareIds, parseView, recruitChips, sectionCounts, sectionKeys, selectionScope, toggleSelection,
  type PickedAthlete,
} from './discover-view.ts';
import { FILTER_KEYS, URL_KEY } from './recruit-search.ts';
import { TALENT_FILTER_KEYS } from './talent-search.ts';
import { EN } from '../i18n/en.ts';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const D = '44444444-4444-4444-8444-444444444444';

test('discover: vista tabla/tarjetas desde la URL, con valor por defecto', () => {
  assert.equal(parseView('cards'), 'cards');
  assert.equal(parseView(['table', 'cards']), 'table');
  assert.equal(parseView('grid'), 'table');
  assert.equal(parseView(undefined, 'cards'), 'cards');
});

test('discover: las secciones del staff cubren todos los filtros de la URL, sin repetir ninguno', () => {
  const keys = sectionKeys(RECRUIT_SECTIONS);
  assert.equal(new Set(keys).size, keys.length, 'sin repetidos');
  const urlKeys = FILTER_KEYS.map((k) => (URL_KEY as Record<string, string>)[k] ?? k).filter((k) => k !== 'q' && k !== 'sort');
  for (const k of urlKeys) assert.ok(keys.includes(k), `falta ${k} en las secciones`);
});

test('discover: las secciones de agentes cubren todos los filtros del directorio, sin repetir ninguno', () => {
  const keys = sectionKeys(TALENT_SECTIONS);
  assert.equal(new Set(keys).size, keys.length, 'sin repetidos');
  for (const k of TALENT_FILTER_KEYS.filter((k) => k !== 'q')) assert.ok(keys.includes(k), `falta ${k} en las secciones`);
});

test('discover: el contador por sección cuenta un rango una sola vez e ignora vacíos', () => {
  const c = sectionCounts(TALENT_SECTIONS, { min_height: '180', max_height: '200', min_weight: '', sport: 'basketball', video: '1', verified: undefined });
  assert.equal(c.body, 1, 'altura mín. y máx. = un filtro');
  assert.equal(c.sport, 1);
  assert.equal(c.trust, 1);
  assert.equal(c.origin, 0);
  const r = sectionCounts(RECRUIT_SECTIONS, { gpa: '3.2', eng: 'b2', etest: '1', acad: '', ncaa: '1' });
  assert.equal(r.academics, 3);
  assert.equal(r.trust, 1);
});

test('discover: chips del staff en lenguaje claro; quitar el deporte quita también la posición', () => {
  const chips = recruitChips(
    { q: 'Lucía', sport: 'basketball', position: 3, grad: 2027, min_height: 180, min_gpa: 3.2, english: 'b2', english_test: true, open: true, contactable: true },
    { sportName: () => 'Baloncesto', positionName: () => 'Base', englishLabel: () => 'B2 (intermedio alto)' },
  );
  assert.deepEqual(chips.map((c) => c.key), ['q', 'sport', 'position', 'grad', 'h', 'gpa', 'eng', 'etest', 'open', 'ncaa']);
  assert.deepEqual(chips.find((c) => c.key === 'sport')?.remove, ['sport', 'position']);
  assert.equal(chips.find((c) => c.key === 'h')?.label, 'Altura ≥ 180 cm');
  assert.equal(chips.find((c) => c.key === 'gpa')?.label, 'GPA ≥ 3.2');
  assert.equal(chips.find((c) => c.key === 'q')?.label, '«Lucía»');
  assert.deepEqual(recruitChips({}), [], 'sin filtros no hay chips');
});

test('discover: los chips se traducen con t()', () => {
  const t = (s: string) => EN[s] ?? `!${s}`;
  const chips = recruitChips({ grad: 2028, video: true, verified_stats: true, academics: true, contactable: true, open: true, english_test: true }, { t });
  for (const c of chips) assert.ok(!c.label.includes('!'), `sin traducir: ${c.label}`);
});

test('discover: solo se ordenan columnas con orden real en el servidor; pulsar la activa vuelve al orden por defecto', () => {
  assert.deepEqual(columnSort('height', 'recent', RECRUIT_COLUMN_SORTS), { sortable: false, active: false, next: 'recent', ariaSort: undefined });
  assert.deepEqual(columnSort('grad', 'recent', RECRUIT_COLUMN_SORTS), { sortable: true, active: false, next: 'grad', ariaSort: 'none' });
  assert.deepEqual(columnSort('grad', 'grad', RECRUIT_COLUMN_SORTS), { sortable: true, active: true, next: 'recent', ariaSort: 'ascending' });
  assert.equal(columnSort('height', 'height', TALENT_COLUMN_SORTS).ariaSort, 'descending');
  assert.equal(columnSort('fit', undefined, RECRUIT_COLUMN_SORTS, 'fit').next, 'fit');
});

test('discover: el respaldo nunca convierte un dato oculto (null) en «no tiene»', () => {
  const hidden = evidenceSignals({ verifiedStats: null, academicsDocumented: null, hasVideo: false });
  assert.deepEqual(hidden.map((s) => s.state), ['unknown', 'unknown', 'unknown']);
  assert.equal(hidden[0].label, 'Sin estadísticas visibles');
  assert.equal(hidden[1].label, 'Académico no visible');
  for (const s of hidden) assert.doesNotMatch(s.label, /^No tiene|sin datos$/i, 'oculto ≠ no tiene');
  const full = evidenceSignals({ verifiedStats: 4, academicsDocumented: true, hasVideo: true });
  assert.deepEqual(evidenceScore(full), { verified: 3, total: 3 });
  const declared = evidenceSignals({ verifiedStats: 0, academicsDocumented: false });
  assert.deepEqual(declared.map((s) => s.state), ['declared', 'declared']);
  assert.deepEqual(evidenceSignals({ verifiedStats: true, hasVideo: true }).map((s) => s.key), ['stats', 'video'], 'lo que el buscador no recibe no aparece');
  for (const s of [...hidden, ...full, ...declared, ...evidenceSignals({ verifiedStats: false })]) assert.ok(EN[s.label], `sin traducir: ${s.label}`);
});

test('discover: la etiqueta de estadísticas dice exactamente lo que se ha contado', () => {
  // Número (staff): cuenta fuentes «documentada» y «validada por el club», así que no puede decir solo «por su club».
  const counted = evidenceSignals({ verifiedStats: 2 })[0];
  assert.equal(counted.label, 'Estadísticas con respaldo (documento o club)');
  assert.doesNotMatch(counted.label, /por su club$/);
  // Booleano (directorio de agentes): has_verified_stats solo mira las validadas por el club.
  assert.equal(evidenceSignals({ verifiedStats: true })[0].label, 'Estadísticas validadas por su club');
  assert.equal(evidenceSignals({ verifiedStats: 0 })[0].label, 'Estadísticas solo declaradas');
  for (const v of [2, true, 0, false, null] as const) assert.ok(EN[evidenceSignals({ verifiedStats: v })[0].label]);
});

test('discover: la celda de encaje dice cuándo falla un requisito y la confianza del cálculo', () => {
  assert.equal(fitCell(null), null);
  const base = { factors: [], met: [], missing: [], unmet: [] };
  assert.deepEqual(fitCell({ ...base, score: 82, confidence: 'high', blocked: false }), { text: '82%', note: 'Confianza alta', tone: 'ok' });
  assert.deepEqual(fitCell({ ...base, score: 40, confidence: 'low', blocked: false }), { text: '40%', note: 'Confianza baja', tone: 'muted' });
  assert.equal(fitCell({ ...base, score: 90, confidence: 'high', blocked: true })?.tone, 'danger');
  assert.equal(fitCell({ ...base, score: null, confidence: 'low', blocked: false })?.text, 's/d');
  assert.equal(EN['s/d'], 'n/a', '«s/d» se traduce');
});

test('comparar: máximo 3, sin repetir, solo UUID; acepta «a,b» y ids=a&ids=b', () => {
  assert.deepEqual(toggleSelection([], A), [A]);
  assert.deepEqual(toggleSelection([A], A), []);
  assert.deepEqual(toggleSelection([A, B, C], D), [A, B, C], `no pasa de ${COMPARE_MAX}`);
  assert.deepEqual(parseCompareIds(`${A},${B.toUpperCase()},${A},nope`), [A, B]);
  assert.deepEqual(parseCompareIds([A, B, C, D]), [A, B, C]);
  assert.deepEqual(parseCompareIds(undefined), []);
  assert.equal(compareHref([A]), null, 'con uno solo no se compara');
  assert.equal(compareHref([A, B], C), `/app/recruit/compare?ids=${A},${B}&org=${C}`);
  assert.equal(compareHref([A, B], 'x"><script>'), `/app/recruit/compare?ids=${A},${B}`, 'org no válida no entra en la URL');
});

test('comparar: la selección guarda id y nombre y se envía entera aunque el atleta ya no esté en la página', () => {
  const ana: PickedAthlete = { id: A, name: 'Ana (ficticia)' };
  const bea: PickedAthlete = { id: B, name: 'Bea (ficticia)' };
  // Página 1: se marca a Ana. Página 2 (Ana ya no está en pantalla): se marca a Bea.
  let sel = toggleSelection<PickedAthlete>([], ana);
  sel = toggleSelection(sel, bea);
  assert.deepEqual(sel.map((p) => p.id), [A, B], 'lo que se envía son los dos ids, no solo las casillas visibles');
  assert.deepEqual(sel.map((p) => p.name), ['Ana (ficticia)', 'Bea (ficticia)'], 'la barra puede nombrar a cada uno');
  assert.deepEqual(toggleSelection(sel, { id: A, name: 'otro nombre' }).map((p) => p.id), [B], 'quitar va por id');
  const full = [ana, bea, { id: C, name: 'Cris' }];
  assert.equal(toggleSelection(full, { id: D, name: 'Dani' }).length, COMPARE_MAX);
  assert.equal(compareHref(sel.map((p) => p.id)), `/app/recruit/compare?ids=${A},${B}`);
});

test('comparar: pasar de página, cambiar la vista o el orden no vacía la selección; cambiar un filtro sí', () => {
  const base = { sport: 'basketball', grad: '2027', org: C };
  const scope = selectionScope(base);
  assert.equal(selectionScope({ ...base, page: '2' }), scope, 'otra página');
  assert.equal(selectionScope({ ...base, view: 'cards' }), scope, 'otra vista');
  assert.equal(selectionScope({ ...base, sort: 'grad' }), scope, 'otro orden');
  assert.equal(selectionScope({ grad: '2027', org: C, sport: 'basketball', h: '' }), scope, 'el orden de los parámetros y los vacíos no cuentan');
  assert.notEqual(selectionScope({ ...base, grad: '2028' }), scope, 'otro filtro');
  assert.notEqual(selectionScope({ ...base, org: D }), scope, 'otra organización');
  assert.notEqual(selectionScope({ ...base, need: A }), scope, 'otra necesidad');
});

test('monograma: iniciales sin fotos, ignorando el «(ficticia)» de las demos', () => {
  assert.equal(initials('Lucía Martín'), 'LM');
  assert.equal(initials('Lucía M. (ficticia)'), 'LM');
  assert.equal(initials('Marta'), 'MA');
  assert.equal(initials('  '), '?');
  assert.equal(initials(null), '?');
});
