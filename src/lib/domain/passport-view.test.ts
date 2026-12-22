import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROV_ORDER, buildTimeline, formatProvDate, groupStatsBySeason, heroStats, provBadge, provenanceMix, provenanceOf,
  readinessBreakdown, safeSourceUrl, seasonEndYear, seasonStartYear, showProvenanceDetail, statBarPct, statScale, type StatLike,
} from './passport-view.ts';
import { PROVENANCE_LABEL } from './passport.ts';

/* ───────── Procedencia ───────── */

test('procedencia: tres niveles y nada más (ni «oficial» ni «federación»)', () => {
  assert.deepEqual(PROV_ORDER, ['club_verified', 'documented', 'self_reported']);
  assert.deepEqual(Object.keys(PROVENANCE_LABEL).sort(), ['club_verified', 'documented', 'self_reported']);
  const labels = Object.values(PROVENANCE_LABEL).map((l) => l.badge.toLowerCase()).join(' ');
  assert.doesNotMatch(labels, /oficial|federaci/);
});

test('procedencia: cada origen tiene su etiqueta y los desconocidos nunca suben de nivel', () => {
  assert.equal(provBadge('self_reported').label, 'Declarado por el atleta');
  assert.equal(provBadge('documented').label, 'Documento verificado');
  assert.equal(provBadge('club_verified').label, 'Confirmado por el club');
  for (const raw of [undefined, null, '', 'official', 'federation', 'CLUB_VERIFIED', 'verified']) {
    assert.equal(provenanceOf(raw), 'self_reported', String(raw));
    assert.equal(provBadge(raw).backed, false);
  }
  assert.equal(provBadge('documented').backed, true);
  assert.equal(provBadge('club_verified').backed, true);
});

test('enlace de la fuente: solo http y https', () => {
  assert.equal(safeSourceUrl('https://club.example/estadisticas'), 'https://club.example/estadisticas');
  assert.equal(safeSourceUrl('  http://club.example  '), 'http://club.example/');
  for (const bad of ['javascript:alert(1)', 'data:text/html,hola', '/ruta/relativa', 'ftp://x.example', 'no es una url', '', null, undefined]) {
    assert.equal(safeSourceUrl(bad), null, String(bad));
  }
});

test('fecha del dato: se formatea en el idioma y sin fecha no se inventa', () => {
  assert.equal(formatProvDate(null), null);
  assert.equal(formatProvDate(undefined), null);
  assert.equal(formatProvDate(''), null);
  assert.equal(formatProvDate('no-es-fecha'), null);
  const es = formatProvDate('2025-11-03T10:00:00Z', 'es');
  const en = formatProvDate('2025-11-03T10:00:00Z', 'en');
  assert.match(es ?? '', /3.*nov.*2025/i);
  assert.match(en ?? '', /3.*Nov.*2025/);
  // Medianoche UTC del 1 de enero es ya 1 de enero en Madrid (UTC+1): no cae en el día anterior.
  assert.match(formatProvDate('2026-01-01T00:30:00Z', 'es') ?? '', /^1 /);
});

test('mezcla de orígenes: cuenta cada nivel y cuántos tienen respaldo', () => {
  assert.deepEqual(provenanceMix([]), { club_verified: 0, documented: 0, self_reported: 0, total: 0, backed: 0 });
  assert.deepEqual(
    provenanceMix(['club_verified', 'club_verified', 'documented', 'self_reported', 'raro', null]),
    { club_verified: 2, documented: 1, self_reported: 3, total: 6, backed: 3 },
  );
});

/* ───────── Temporadas ───────── */

test('temporadas: año de inicio y de fin, con cambio de siglo', () => {
  assert.equal(seasonStartYear('2025-26'), 2025);
  assert.equal(seasonStartYear('2025'), 2025);
  assert.equal(seasonStartYear('temporada'), null);
  assert.equal(seasonStartYear(null), null);
  assert.equal(seasonEndYear('2023-24'), 2024);
  assert.equal(seasonEndYear('2023-2024'), 2024);
  assert.equal(seasonEndYear('2023'), 2023);
  assert.equal(seasonEndYear('2099-00'), 2100);
  assert.equal(seasonEndYear('x'), null);
});

/* ───────── Trayectoria ───────── */

const career = [
  { id: 'c2', team: 'Club Ficticio Valencia', league: 'Liga Junior', country: 'ES', season_from: '2024-25', season_to: null, role: 'Base', created_at: '2025-09-01T10:00:00Z' },
  { id: 'c1', team: 'Escuela Ficticia', league: 'Cadete', country: 'ES', season_from: '2021-22', season_to: '2023-24', role: 'Titular', created_at: '2025-09-01T10:00:00Z' },
];
const achievements = [
  { id: 'a1', title: 'Campeonato autonómico junior', year: 2025, source: 'club_verified', kind: 'championship', level: 'regional', created_at: '2025-06-10T10:00:00Z' },
  { id: 'a2', title: 'Capitana del equipo', year: 2025, source: 'self_reported', kind: 'captaincy', level: 'club' },
  { id: 'a3', title: 'Matrícula de honor', year: 2024, source: 'documented', kind: 'academic' },
  { id: 'a4', title: 'Mejor defensora', year: null, source: 'self_reported', kind: 'award' },
];

test('trayectoria: orden cronológico, equipos antes que logros y académicos fuera', () => {
  const { stops, undated } = buildTimeline({ career, achievements, current: { team: 'Club Ficticio Valencia', league: 'Liga Junior' } });
  assert.deepEqual(stops.map((s) => s.year), [2021, 2024, 2025]);
  assert.deepEqual(stops[1].items.map((i) => i.id), ['c2']);
  assert.deepEqual(stops[2].items.map((i) => i.id), ['a1', 'a2']); // mismo año: por título («Campeonato» antes que «Capitana»)
  assert.ok(stops.every((s) => s.items.every((i) => i.id !== 'a3')), 'el logro académico no entra en la trayectoria');
  assert.deepEqual(undated.map((u) => u.id), ['a4']);
});

test('trayectoria: el equipo actual se une con su fila abierta y no se duplica', () => {
  const { stops } = buildTimeline({ career, achievements: [], current: { team: '  club ficticio VALENCIA ', league: null } });
  const teams = stops.flatMap((s) => s.items).filter((i) => i.kind === 'team');
  assert.equal(teams.length, 2);
  const current = teams.find((t) => t.kind === 'team' && t.current);
  assert.equal(current?.id, 'c2');
  assert.ok(stops.every((s) => s.year !== null), 'no hay parada «Actual» extra');
});

test('trayectoria: sin fila abierta, el equipo actual va al final como «Actual»', () => {
  const { stops } = buildTimeline({ career: [career[1]], achievements: [], current: { team: 'Club Nuevo', league: 'Liga X' } });
  assert.deepEqual(stops.map((s) => s.year), [2021, null]);
  const last = stops[1].items[0];
  assert.equal(last.kind, 'team');
  assert.equal(last.id, 'current');
  assert.equal(last.kind === 'team' && last.current, true);
  assert.equal(last.kind === 'team' && last.league, 'Liga X');
});

test('trayectoria: los equipos siempre son «declarado» y conservan su fecha; los logros, su origen', () => {
  const { stops } = buildTimeline({ career, achievements, current: null });
  const items = stops.flatMap((s) => s.items);
  for (const t of items.filter((i) => i.kind === 'team')) assert.equal(t.source, 'self_reported');
  assert.equal(items.find((i) => i.id === 'c1')?.createdAt, '2025-09-01T10:00:00Z');
  assert.equal(items.find((i) => i.id === 'a1')?.source, 'club_verified');
  assert.equal(items.find((i) => i.id === 'a2')?.createdAt, null);
  assert.equal(items.find((i) => i.kind === 'team' && i.current), undefined, 'sin equipo actual no se marca ninguno');
});

test('trayectoria: vacía si no hay nada', () => {
  assert.deepEqual(buildTimeline({ career: [], achievements: [], current: { team: null, league: null } }), { stops: [], undated: [] });
});

/* ───────── Estadísticas ───────── */

const def = (code: string, sort_order: number, unit: string | null = null) => ({ code, label_es: code, unit, sort_order });
const stat = (id: string, season: string, code: string, sort: number, value: number, extra: Partial<StatLike> = {}): StatLike =>
  ({ id, season, value, team: 'Club', competition: 'Liga', source: 'self_reported', sport_stat_definitions: def(code, sort, code === 'pct' ? '%' : 'pts'), ...extra });

const stats: StatLike[] = [
  stat('s1', '2024-25', 'ppg', 1, 10),
  stat('s2', '2025-26', 'apg', 3, 5),
  stat('s3', '2025-26', 'ppg', 1, 14),
  stat('s4', '2025-26', 'pct', 4, 41),
  stat('s5', '2025-26', 'rpg', 2, 0),
  stat('s6', '2025-26', 'ppg', 1, 9, { team: 'Selección', competition: 'Torneo' }),
];

test('estadísticas: temporadas de la más reciente a la más antigua y cifras por orden del catálogo', () => {
  const g = groupStatsBySeason(stats);
  assert.deepEqual(g.map((s) => s.season), ['2025-26', '2024-25']);
  assert.deepEqual(g[0].blocks.map((b) => b.key), ['Club|Liga', 'Selección|Torneo']);
  assert.deepEqual(g[0].blocks[0].rows.map((r) => r.id), ['s3', 's5', 's2', 's4']);
});

test('estadísticas: la cabecera muestra 3 cifras de la última temporada sin repetir', () => {
  assert.deepEqual(heroStats(stats).map((s) => s.id), ['s3', 's5', 's2']);
  assert.deepEqual(heroStats(stats, 10).map((s) => s.id), ['s3', 's5', 's2', 's4']);
  assert.deepEqual(heroStats([]), []);
});

test('estadísticas: escala de las barras (porcentaje sobre 100, el resto frente a su mejor temporada)', () => {
  const scale = statScale(stats);
  assert.deepEqual(scale.pct, { best: 100, lowerIsBetter: false });
  assert.deepEqual(scale.ppg, { best: 14, lowerIsBetter: false });
  assert.equal(scale.apg, null, 'una sola temporada: sin barra');
  assert.equal(scale.rpg, null);
  assert.equal(statBarPct(stats[2], scale), 100);
  assert.equal(Math.round(statBarPct(stats[0], scale)!), 71);
  assert.equal(statBarPct(stats[3], scale), 41);
  assert.equal(statBarPct(stats[1], scale), null);
  // Nunca fuera de 0–100.
  assert.equal(statBarPct(stat('x', '2025-26', 'pct', 4, 140), scale), 100);
  assert.equal(statBarPct(stat('y', '2025-26', 'pct', 4, -5), scale), 0);
});

test('estadísticas: cuando menos es mejor (tiempos, ranking), la barra llena es la mejor marca', () => {
  const low = (id: string, season: string, code: string, value: number) =>
    stat(id, season, code, 1, value, { sport_stat_definitions: { ...def(code, 1, 's'), higher_is_better: false } });
  const run = [low('a', '2023-24', 't100', 11.9), low('b', '2024-25', 't100', 11.2)];
  const scale = statScale(run);
  assert.deepEqual(scale.t100, { best: 11.2, lowerIsBetter: true });
  assert.equal(statBarPct(run[1], scale), 100, 'la mejor marca, barra llena');
  assert.equal(Math.round(statBarPct(run[0], scale)!), 94, 'la marca más lenta, barra más corta');
  // Un valor 0 o negativo no permite comparar: sin barra.
  assert.equal(statScale([low('c', '2023-24', 'hcp', -1), low('d', '2024-25', 'hcp', 3)]).hcp, null);
});

/* ───────── Passport listo ───────── */

test('Passport listo: puntos por componente y como mucho 3 siguientes pasos', () => {
  const r = {
    score: 62,
    target: 80,
    categories: [
      { key: 'profile', label: 'Datos básicos', max: 20, earned: 20 },
      { key: 'sport', label: 'Información deportiva', max: 20, earned: 13 },
      { key: 'video', label: 'Vídeo', max: 15, earned: 0 },
    ],
    plan: [
      { key: 'full_game', label: 'Partido completo', action: 'Añade un partido completo', href: '/a', points: 4 },
      { key: 'highlight', label: 'Highlight Reel', action: 'Sube tu Highlight Reel', href: '/b', points: 9 },
      { key: 'stats', label: 'Estadísticas', action: 'Añade al menos 3 estadísticas de esta temporada', href: '/c', points: 5 },
      { key: 'more', label: 'Más', action: 'Añade un clip o un entrenamiento', href: '/d', points: 2 },
    ],
  };
  const b = readinessBreakdown(r);
  assert.equal(b.score, 62);
  assert.equal(b.gain, 18);
  assert.deepEqual(b.rows.map((x) => [x.key, x.earned, x.max, x.pct, x.complete]), [
    ['profile', 20, 20, 100, true], ['sport', 13, 20, 65, false], ['video', 0, 15, 0, false],
  ]);
  assert.deepEqual(b.next.map((n) => n.key), ['highlight', 'stats', 'full_game']);
  assert.equal(readinessBreakdown({ ...r, plan: [], target: 50 }).gain, 0);
});

/* ───────── Menores: fecha y fuente ───────── */

test('fecha y fuente: el atleta siempre; los demás solo con edad de 18 o más devuelta por la base de datos', () => {
  assert.equal(showProvenanceDetail('owner', null), true);
  assert.equal(showProvenanceDetail('owner', 15), true);
  assert.equal(showProvenanceDetail('public', 18), true);
  assert.equal(showProvenanceDetail('public', 24), true);
  assert.equal(showProvenanceDetail('public', 17), false);
  assert.equal(showProvenanceDetail('public', null), false);
  assert.equal(showProvenanceDetail('public', undefined), false);
  assert.equal(showProvenanceDetail('public', Number.NaN), false);
});
