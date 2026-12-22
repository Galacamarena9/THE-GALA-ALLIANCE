import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASK_IA_KEY, GROUP_LABEL, GROUP_ORDER, MIN_QUERY, NOTE_TEXT, PER_GROUP, SEARCHABLE_ORG, activeIndex, buildGroups, cleanQuery, flatOptions,
  groupNotices, matchLocal, moveSelection, openDeadlineFilter, optionKeys, remoteGroupsFor,
  type SearchHit,
} from './universal-search.ts';
import { EN } from '../i18n/en.ts';

const hits = (n: number, p = 'x'): SearchHit[] => Array.from({ length: n }, (_, i) => ({ href: `/${p}/${i}`, label: `${p} ${i}` }));

test('búsqueda: el texto se limpia de comodines y filtros antes de ir a la base de datos', () => {
  assert.equal(cleanQuery('a'), '', `menos de ${MIN_QUERY} letras no se busca`);
  assert.equal(cleanQuery(42), '');
  assert.equal(cleanQuery('  Lu  '), 'Lu');
  assert.equal(cleanQuery('50%_off'), '50 off');
  assert.equal(cleanQuery('a,b.or(id.eq.1)'), 'a b.or id.eq.1');
  assert.equal(cleanQuery('x*y\\z:"w"'), 'x y z w');
  assert.equal(cleanQuery('%%'), '', 'solo comodines = nada que buscar');
  assert.equal(cleanQuery('n'.repeat(200)).length, 60);
});

test('búsqueda: coincidencias locales sin tildes ni mayúsculas, primero las que empiezan por el texto', () => {
  const items = [
    { label: 'Mis becas', href: '/a' },
    { label: 'Becas y ayudas', href: '/b' },
    { label: 'Documentos', desc: 'Pasaporte y becas', href: '/c' },
    { label: 'Lucía Martín', href: '/d' },
  ];
  assert.deepEqual(matchLocal(items, 'becas').map((i) => i.href), ['/b', '/a', '/c']);
  assert.deepEqual(matchLocal(items, 'LUCIA').map((i) => i.href), ['/d']);
  assert.deepEqual(matchLocal(items, 'lucia martin').map((i) => i.href), ['/d'], 'todas las palabras');
  assert.equal(matchLocal(items, '', 2).length, 2, 'sin texto: los primeros');
  assert.deepEqual(matchLocal(items, 'zzz'), []);
});

test('búsqueda: las listas solo se piden para quien tiene listas', () => {
  assert.deepEqual(remoteGroupsFor(['athlete'], false), ['opportunities', 'universities', 'organizations']);
  assert.ok(remoteGroupsFor(['agent'], false).includes('lists'));
  assert.ok(remoteGroupsFor(['athlete'], true).includes('lists'), 'staff de una organización de reclutamiento');
});

test('búsqueda: grupos en orden fijo, máximo por grupo y ids de opción únicos', () => {
  const g = buildGroups({
    nav: hits(2, 'nav'), athletes: hits(7, 'ath'), searched: true,
    remote: { lists: { items: hits(1, 'list'), ok: true }, opportunities: { items: hits(3, 'opp'), ok: true } },
  });
  assert.deepEqual(g.map((x) => x.id), ['nav', 'athletes', 'opportunities', 'lists']);
  assert.equal(g[1].items.length, PER_GROUP);
  const ids = flatOptions(g).map((o) => o.optionId);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids[0], 'palette-nav-0');
  assert.deepEqual(g.map((x) => x.id), [...GROUP_ORDER].filter((id) => g.some((x) => x.id === id)));
});

test('búsqueda: un fallo o un catálogo vacío se dicen; un grupo vacío sin aviso no sale', () => {
  const g = buildGroups({
    nav: [], athletes: [], searched: true,
    remote: { universities: { items: [], ok: true, note: 'catalog_empty' }, organizations: { items: [], ok: false }, opportunities: { items: [], ok: true } },
  });
  assert.deepEqual(g.map((x) => [x.id, x.note]), [['universities', 'catalog_empty'], ['organizations', 'error']]);
  assert.equal(flatOptions(g).length, 0, 'los avisos no son opciones');
});

test('búsqueda: sin búsqueda remota (menos de 2 letras) solo salen navegación y atletas', () => {
  const g = buildGroups({ nav: hits(1, 'nav'), athletes: hits(1, 'ath'), searched: false, remote: { opportunities: { items: hits(2, 'opp'), ok: true } } });
  assert.deepEqual(g.map((x) => x.id), ['nav', 'athletes']);
});

test('búsqueda: las flechas dan la vuelta y no fallan sin opciones', () => {
  assert.equal(moveSelection(0, 1, 3), 1);
  assert.equal(moveSelection(2, 1, 3), 0);
  assert.equal(moveSelection(0, -1, 3), 2);
  assert.equal(moveSelection(0, 1, 0), 0);
});

test('búsqueda: los avisos de grupo (fallo, catálogo vacío) también se anuncian, en orden y traducidos', () => {
  const g = buildGroups({
    nav: hits(1, 'nav'), athletes: [], searched: true,
    remote: { universities: { items: [], ok: true, note: 'catalog_empty' }, organizations: { items: [], ok: false }, opportunities: { items: hits(1, 'opp'), ok: true } },
  });
  assert.deepEqual(groupNotices(g), [
    { group: 'universities', text: NOTE_TEXT.catalog_empty },
    { group: 'organizations', text: NOTE_TEXT.error },
  ]);
  assert.deepEqual(groupNotices(buildGroups({ nav: hits(2), athletes: [], searched: false })), [], 'sin avisos no se añade nada');
  for (const t of Object.values(NOTE_TEXT)) assert.ok(EN[t], `sin traducir: ${t}`);
});

test('búsqueda: la opción activa no salta cuando llegan los resultados del servidor', () => {
  const before = buildGroups({ nav: hits(2, 'nav'), athletes: [], searched: true });
  const keysBefore = [...optionKeys(before), ASK_IA_KEY];
  // La persona baja con las flechas hasta «Preguntar a Gala IA» (la última) mientras se busca.
  const chosen = keysBefore[activeIndex(keysBefore, ASK_IA_KEY)];
  const after = buildGroups({ nav: hits(2, 'nav'), athletes: [], searched: true, remote: { opportunities: { items: hits(3, 'opp'), ok: true } } });
  const keysAfter = [...optionKeys(after), ASK_IA_KEY];
  assert.equal(keysAfter[activeIndex(keysAfter, chosen)], ASK_IA_KEY, 'sigue en la misma opción aunque haya cambiado de posición');
  assert.equal(activeIndex(keysAfter, 'nav:/nav/1'), 1);
  assert.equal(activeIndex(keysAfter, 'opportunities:/ya-no-esta'), 0, 'si la opción desaparece, la primera');
  assert.equal(activeIndex(keysAfter, null), 0);
  assert.equal(activeIndex([], 'nav:/nav/0'), -1, 'sin opciones no hay activa');
  assert.equal(new Set(keysAfter).size, keysAfter.length, 'claves únicas');
});

test('búsqueda: oportunidades vencidas fuera (mismo filtro que /app/opportunities) y solo organizaciones verificadas y activas', () => {
  assert.equal(openDeadlineFilter(new Date('2026-12-22T23:30:00Z')), 'deadline.is.null,deadline.gte.2026-12-22');
  assert.deepEqual(SEARCHABLE_ORG, { verification_status: 'verified', org_status: 'active' });
});

test('búsqueda: los nombres de los grupos están traducidos', () => {
  for (const label of Object.values(GROUP_LABEL)) assert.ok(EN[label], `sin traducir: ${label}`);
});
