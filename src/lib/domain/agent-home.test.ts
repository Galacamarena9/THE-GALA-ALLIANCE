import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTENTION_RANK, athletesPreview, nextStepFor, phaseMove, buildAttention, buildToday, dueStateOf, pipelineCounts, safeInternalPath, summarize,
  type AgentHomeInput,
} from './agent-home.ts';
import { crmRows } from './athletes-crm.ts';

const NOW = new Date('2026-11-21T10:00:00Z');
const T = '2026-11-21';
const d = (n: number) => new Date(Date.parse(`${T}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const base = (): AgentHomeInput => ({
  athletes: [
    { id: 'a1', name: 'Marcos', sportId: 'basketball', sportName: 'Baloncesto', positionName: 'Base', graduationYear: 2027, status: 'active', lastActivityAt: '2026-11-20T09:00:00Z' },
    { id: 'a2', name: 'Sofía', sportId: 'volleyball', sportName: 'Voleibol', positionName: null, graduationYear: 2026, status: 'active', lastActivityAt: null },
    { id: 'a3', name: 'Lucía', sportId: 'tennis', sportName: 'Tenis', positionName: null, graduationYear: 2027, status: 'requested', lastActivityAt: null },
  ],
  offers: [
    { id: 'o1', athleteId: 'a1', university: 'Lakeshore', aidUsd: 18000, deadline: d(2) },
    { id: 'o2', athleteId: 'a1', university: 'Northfield', aidUsd: 24000, deadline: d(20) },
    { id: 'o3', athleteId: 'a2', university: 'Old', aidUsd: null, deadline: d(-3) },
  ],
  cases: [
    { id: 'c1', athleteId: 'a1', institution: 'Northfield', stage: 'response_received', nextAction: null, nextActionDue: null, updatedAt: `${d(-1)}T08:00:00Z` },
    { id: 'c2', athleteId: 'a1', institution: 'Lakeshore', stage: 'active_conversation', nextAction: 'Llamada', nextActionDue: d(-2), updatedAt: `${d(-5)}T08:00:00Z` },
    { id: 'c3', athleteId: 'a2', institution: 'Westbrook', stage: 'evaluation_visit', nextAction: 'Visita oficial', nextActionDue: d(5), updatedAt: `${d(-3)}T08:00:00Z` },
    { id: 'c4', athleteId: 'a2', institution: 'Harbor', stage: 'shortlisted', nextAction: null, nextActionDue: d(0), updatedAt: `${d(-8)}T08:00:00Z` },
    { id: 'c5', athleteId: 'a2', institution: 'Ridge', stage: 'closed', nextAction: 'x', nextActionDue: d(-9), updatedAt: `${d(-30)}T08:00:00Z` },
    { id: 'c6', athleteId: 'a1', institution: 'Pine', stage: 'committed', nextAction: null, nextActionDue: null, updatedAt: `${d(-30)}T08:00:00Z` },
  ],
  tasks: [{ id: 't1', caseId: 'c4', title: 'Pedir expediente', dueDate: d(-1) }, { id: 't2', caseId: 'c5', title: 'cerrado', dueDate: d(-4) }],
  followUps: [{ id: 'f1', athleteId: 'a2', dueDate: d(-1) }, { id: 'f2', athleteId: 'a2', dueDate: d(4) }],
  repAlerts: [{ athleteId: 'a1', text: 'La representación vence en 3 días', daysLeft: 3, severe: true }, { athleteId: 'a2', text: 'Esperando familia', daysLeft: null, severe: false }],
  opportunities: [
    { id: 'p1', title: 'Beca baloncesto', organization: 'Uni', sportId: 'basketball', graduationYears: [2027], deadline: d(40), createdAt: `${d(-2)}T00:00:00Z` },
    { id: 'p2', title: 'Beca tenis', organization: 'Uni', sportId: 'tennis', graduationYears: [], deadline: d(40), createdAt: `${d(-1)}T00:00:00Z` },
    { id: 'p3', title: 'Antigua', organization: 'Uni', sportId: 'volleyball', graduationYears: [], deadline: d(40), createdAt: `${d(-30)}T00:00:00Z` },
    { id: 'p4', title: 'Caducada', organization: 'Uni', sportId: 'basketball', graduationYears: [], deadline: d(-1), createdAt: `${d(-1)}T00:00:00Z` },
  ],
});

test('orden determinista: oferta → vencidos → respuesta → visita → oportunidad nueva', () => {
  const items = buildAttention(base(), NOW);
  const ranks = items.map((i) => i.rank);
  assert.deepEqual([...ranks].sort((a, b) => a - b), ranks, 'ordenado por rango');
  assert.equal(items[0].key, 'offer:o1');
  assert.deepEqual(items.map((i) => i.kind), ['offer_expiring', 'overdue', 'overdue', 'overdue', 'overdue', 'university_reply', 'visit', 'new_opportunity']);
  // Mismo resultado aunque las fuentes lleguen en otro orden.
  const shuffled = base();
  for (const k of ['offers', 'cases', 'tasks', 'followUps', 'opportunities'] as const) (shuffled[k] as unknown[]).reverse();
  assert.deepEqual(buildAttention(shuffled, NOW).map((i) => i.key), items.map((i) => i.key));
});

test('reglas: fuera de ventana, cerrados, caducados y otros deportes no aparecen', () => {
  const keys = buildAttention(base(), NOW).map((i) => i.key);
  assert.ok(!keys.includes('offer:o2'), 'oferta a 20 días');
  assert.ok(!keys.includes('offer:o3'), 'oferta ya caducada');
  assert.ok(!keys.includes('case:c5') && !keys.includes('task:t2'), 'proceso cerrado');
  assert.ok(!keys.includes('opp:p2'), 'tenis: la atleta no está activa');
  assert.ok(!keys.includes('opp:p3'), 'oportunidad antigua');
  assert.ok(!keys.includes('opp:p4'), 'oportunidad caducada');
  assert.ok(keys.includes('rep:a1') && !keys.includes('rep:a2'), 'solo alertas de representación graves');
});

test('cada elemento tiene exactamente una acción principal, con destino interno', () => {
  for (const i of buildAttention(base(), NOW)) {
    assert.equal(typeof i.cta.label, 'string');
    assert.ok(i.cta.label.length > 0 && i.cta.href.startsWith('/app/'), i.key);
    assert.equal(Object.keys(i.cta).length, 2);
  }
});

test('el seguimiento interno no expone su texto', () => {
  const f = buildAttention(base(), NOW).find((i) => i.key.startsWith('follow:'))!;
  assert.equal(f.title, 'Seguimiento pendiente');
});

test('el resumen cuadra con las fuentes (recuento independiente)', () => {
  const input = base();
  const items = buildAttention(input, NOW);
  const s = summarize(input, items, NOW);
  assert.equal(s.athletes, input.athletes.filter((a) => a.status === 'active').length);
  assert.equal(s.offers, input.offers.filter((o) => ['a1', 'a2'].includes(o.athleteId) && (o.deadline ?? '9') >= T).length);
  assert.equal(s.needAttention, items.filter((i) => i.rank <= 4).length);
  // Abiertas que encajan con un atleta activo: p1 (baloncesto 2027). p2 tenis (no activa), p3 voleibol sin año → encaja, p4 caducada.
  assert.equal(s.activeOpportunities, 2);
  assert.equal(s.deadlinesToday, items.filter((i) => i.due === T && i.kind !== 'university_reply' && i.kind !== 'new_opportunity').length);
});

test('pipeline en 6 fases: los cerrados no cuentan y el total cuadra', () => {
  const p = pipelineCounts(base().cases);
  assert.deepEqual(p.map((x) => x.label), ['Introducción', 'Evaluación', 'Visita o prueba', 'Oferta', 'Decisión o colocado']);
  assert.equal(p.reduce((n, x) => n + x.count, 0), base().cases.filter((c) => c.stage !== 'closed').length);
});

test('vista previa de atletas: primero quien necesita atención; procesos abiertos y siguiente acción', () => {
  const input = base();
  const rows = athletesPreview(input, buildAttention(input, NOW));
  assert.equal(rows.length, 2, 'solo activos');
  assert.ok(rows.every((r) => r.needsAttention));
  const marcos = rows.find((r) => r.id === 'a1')!;
  assert.equal(marcos.processes, 2);
  // QA agente (hallazgo 8): una oferta que caduca manda sobre la próxima acción del proceso, igual que en Mis atletas.
  assert.equal(marcos.nextAction, 'Oferta de Lakeshore caduca');
});

test('Hoy y Mis atletas dan la misma siguiente acción para cada atleta', () => {
  const input = base();
  const attention = buildAttention(input, NOW);
  const entries = input.athletes.filter((a) => a.status === 'active').map((a) => ({
    athleteId: a.id, name: a.name, avatarUrl: null, sportId: a.sportId, sportName: a.sportName, positionName: a.positionName,
    country: null, graduationYear: a.graduationYear, status: 'active' as const, createdAt: '2026-01-01T00:00:00Z',
    respondedAt: null, endedAt: null, lastNoteAt: null,
  }));
  const crm = new Map(crmRows(entries as never, input, attention, [], NOW).map((r) => [r.id, r]));
  for (const r of athletesPreview(input, attention)) {
    assert.equal(r.nextAction, crm.get(r.id)?.nextAction, r.name);
    assert.equal(r.nextDue, crm.get(r.id)?.nextDue, r.name);
  }
  // Sin nada urgente, la próxima acción con fecha del proceso.
  assert.deepEqual(nextStepFor('a1', input.cases.filter((c) => c.athleteId === 'a1'), []).action, input.cases.filter((c) => c.athleteId === 'a1' && c.nextActionDue).sort((x, y) => x.nextActionDue!.localeCompare(y.nextActionDue!))[0]?.nextAction ?? null);
});

test('estados de plazo', () => {
  assert.equal(dueStateOf(d(-1), T), 'overdue');
  assert.equal(dueStateOf(T, T), 'today');
  assert.equal(dueStateOf(d(2), T), 'soon');
  assert.equal(dueStateOf(d(10), T), 'upcoming');
  assert.equal(Object.keys(ATTENTION_RANK).length, 5);
});

test('/app/go: solo rutas internas de /app', () => {
  assert.equal(safeInternalPath('/app/portfolio/abc?tab=pasos'), '/app/portfolio/abc?tab=pasos');
  for (const bad of ['https://evil.com', '//evil.com', '/app//evil.com', '/\\evil', '/login', '/app/../admin', 'javascript:alert(1)', null]) {
    assert.equal(safeInternalPath(bad as string | null), '/app', String(bad));
  }
});

test('contrato: ningún campo privado (notas, scouting, cumplimiento, contacto) en lo que se envía a la página', async () => {
  const { readFileSync } = await import('node:fs');
  const input = base();
  const items = buildAttention(input, NOW);
  const payload = JSON.stringify({ items, athletes: athletesPreview(input, items), pipeline: pipelineCounts(input.cases), summary: summarize(input, items, NOW) });
  for (const k of ['"body"', '"notes"', '"message"', '"scouting', '"compliance', '"budget', '"email"', '"phone"', '"dateOfBirth"', '"source_text"']) assert.ok(!payload.includes(k), k);
  // El cargador solo pide columnas explícitas y nunca el texto de las notas.
  const loader = readFileSync(new URL('../data/agent-home.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(loader, /select\('\*'\)/);
  assert.doesNotMatch(loader, /\bbody\b/);
  assert.doesNotMatch(loader, /source_text|agency_athlete_notes/);
});

test('ciclo 2: email al coach sin respuesta a 10 días pide seguimiento; antes, no', () => {
  const now = new Date('2026-12-20T10:00:00Z');
  const input = {
    athletes: [{ id: 'a1', name: 'Lucía', sportId: 'basketball', graduationYear: 2027 }],
    offers: [], tasks: [], followUps: [], repAlerts: [], opportunities: [],
    cases: [{ id: 'c1', athleteId: 'a1', institution: 'State U', stage: 'contacted', nextAction: null, nextActionDue: null, updatedAt: '2026-12-01T00:00:00Z' }],
    coachOutreach: [{ id: 'o1', caseId: 'c1', sentAt: '2026-12-08T09:00:00Z' }, { id: 'o2', caseId: 'c1', sentAt: '2026-12-15T09:00:00Z' }],
  } as unknown as Parameters<typeof buildAttention>[0];
  const items = buildAttention(input, now).filter((i) => i.key.startsWith('coach:'));
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'State U no ha contestado');
  assert.equal(items[0].cta.href, '/app/pipeline/c1');
});

test('tablero: mover de fase con anterior/siguiente, sin saltarse el cierre ni mover cerrados', () => {
  assert.deepEqual(phaseMove('contacted', 'next'), { stage: 'active_conversation', label: 'Evaluación' });
  assert.equal(phaseMove('contacted', 'prev'), null);
  assert.deepEqual(phaseMove('academic_review', 'prev'), { stage: 'response_received', label: 'Introducción' });
  assert.deepEqual(phaseMove('offer_discussion', 'next'), { stage: 'decision_pending', label: 'Decisión o colocado' });
  assert.deepEqual(phaseMove('decision_pending', 'prev'), { stage: 'offer_discussion', label: 'Oferta' });
  assert.equal(phaseMove('decision_pending', 'next'), null);
  assert.equal(phaseMove('committed', 'prev'), null);
  assert.equal(phaseMove('closed', 'next'), null);
});

/* ---------------- TGA A.7 · «Hoy» por secciones ---------------- */
const todayInput = (): AgentHomeInput => {
  const i = base();
  i.cases = i.cases.map((c) => ({ ...c, owner: c.id === 'c3' ? 'Ana Gil' : 'Carlos Ruiz' }));
  i.cases.push(
    { id: 'c7', athleteId: 'a2', institution: 'Lakeview', stage: 'contacted', nextAction: null, nextActionDue: null, updatedAt: `${d(-2)}T08:00:00Z`, owner: 'Carlos Ruiz' },
    { id: 'c8', athleteId: 'a1', institution: 'Summit', stage: 'decision_pending', nextAction: null, nextActionDue: null, updatedAt: `${d(-2)}T08:00:00Z`, owner: null },
    { id: 'c9', athleteId: 'a1', institution: 'Bayside', stage: 'committed', nextAction: null, nextActionDue: null, updatedAt: `${d(-2)}T08:00:00Z`, owner: 'Carlos Ruiz' },
    { id: 'c10', athleteId: 'a2', institution: 'Crest', stage: 'active_conversation', nextAction: 'Enviar notas', nextActionDue: d(6), updatedAt: `${d(-2)}T08:00:00Z`, owner: 'Ana Gil' },
  );
  i.tasks.push(
    { id: 't3', caseId: 'c2', title: 'Llamar hoy', dueDate: T, assignee: 'Ana Gil' },
    { id: 't4', caseId: 'c2', title: 'Hecha', dueDate: d(-3), done: true, doneAt: `${d(-1)}T10:00:00Z` },
    { id: 't5', caseId: 'c2', title: 'Hecha hace mucho', dueDate: d(-30), done: true, doneAt: `${d(-20)}T10:00:00Z` },
  );
  i.followUps.push({ id: 'f3', athleteId: 'a1', dueDate: d(-5), doneAt: `${d(-2)}T09:00:00Z`, owner: 'Carlos Ruiz' });
  i.repAlerts.push({ athleteId: 'a3', text: 'Esperando la aprobación de la familia', daysLeft: null, severe: false, waitingOn: 'family' });
  i.coachOutreach = [{ id: 'm1', caseId: 'c7', sentAt: `${d(-2)}T09:00:00Z` }];
  return i;
};
const sectionOf = (groups: ReturnType<typeof buildToday>) => new Map(groups.flatMap((g) => g.items.map((i) => [i.key, g.id] as const)));

test('Hoy: seis secciones en orden fijo y cada elemento en una sola sección', () => {
  const groups = buildToday(todayInput(), NOW);
  assert.deepEqual(groups.map((g) => g.id), ['urgent', 'overdue', 'today', 'upcoming', 'waiting', 'done']);
  const keys = groups.flatMap((g) => g.items.map((i) => i.key));
  assert.equal(new Set(keys).size, keys.length, 'sin duplicados');
  for (const g of groups) for (const i of g.items) assert.equal(i.section, g.id);
});

test('Hoy: reparto por sección según el dato real', () => {
  const s = sectionOf(buildToday(todayInput(), NOW));
  assert.equal(s.get('offer:o1'), 'urgent', 'oferta que caduca');
  assert.equal(s.get('reply:c1'), 'urgent', 'universidad ha respondido');
  assert.equal(s.get('rep:a1'), 'urgent', 'representación que vence');
  assert.equal(s.get('case:c2'), 'overdue');
  assert.equal(s.get('task:t1'), 'overdue');
  assert.equal(s.get('follow:f1'), 'overdue');
  assert.equal(s.get('next:c4'), 'today', 'próxima acción con fecha de hoy');
  assert.equal(s.get('task:t3'), 'today');
  assert.equal(s.get('visit:c3'), 'upcoming');
  assert.equal(s.get('next:c10'), 'upcoming');
  assert.equal(s.get('follow:f2'), 'upcoming');
  assert.equal(s.get('opp:p1'), 'upcoming');
  assert.equal(s.get('wait-coach:m1'), 'waiting', 'email enviado hace 2 días: le toca a la universidad');
  assert.equal(s.get('wait-case:c8'), 'waiting', 'decisión pendiente');
  assert.equal(s.get('wait-offer:o2'), 'waiting', 'oferta lejos de caducar: decide el atleta');
  assert.equal(s.get('rep:a3'), 'waiting', 'aprobación de la familia');
  assert.equal(s.get('wait-rep:a3'), undefined, 'sin repetir al atleta pendiente de familia');
  assert.equal(s.get('done-task:t4'), 'done');
  assert.equal(s.get('done-follow:f3'), 'done');
  assert.equal(s.get('done-case:c9'), 'done');
  assert.equal(s.get('done-task:t5'), undefined, 'más de 7 días: fuera');
  assert.equal(s.get('wait-case:c7'), undefined, 'ya está en espera por el email al coach');
  assert.ok(![...s.keys()].some((k) => k.includes('c5') || k.includes('t2')), 'nada de procesos cerrados');
});

test('Hoy: cada elemento lleva qué, atleta, organización, responsable, plazo, prioridad y UNA acción', () => {
  const groups = buildToday(todayInput(), NOW);
  const all = groups.flatMap((g) => g.items);
  for (const i of all) {
    assert.ok(i.title && i.athleteName, i.key);
    assert.ok('organization' in i && 'owner' in i && 'due' in i, i.key);
    assert.ok(['high', 'medium', 'low'].includes(i.priority), i.key);
    assert.deepEqual(Object.keys(i.cta).sort(), ['href', 'label']);
    assert.ok(i.cta.href.startsWith('/app/'), i.key);
  }
  const byKey = new Map(all.map((i) => [i.key, i]));
  assert.equal(byKey.get('task:t3')!.owner, 'Ana Gil', 'la tarea manda sobre el dueño del proceso');
  assert.equal(byKey.get('case:c2')!.owner, 'Carlos Ruiz');
  assert.equal(byKey.get('case:c2')!.organization, 'Lakeshore');
  assert.equal(byKey.get('offer:o1')!.owner, 'Carlos Ruiz', 'responsable del proceso con esa universidad');
  assert.equal(byKey.get('wait-coach:m1')!.waitingOn, 'university');
  assert.equal(byKey.get('wait-offer:o2')!.waitingOn, 'athlete');
  assert.equal(byKey.get('rep:a3')!.waitingOn, 'family');
  assert.equal(byKey.get('offer:o1')!.priority, 'high');
  assert.equal(byKey.get('next:c10')!.priority, 'low');
  // Orden: vencidos por fecha; completado, lo más reciente primero.
  const overdue = groups.find((g) => g.id === 'overdue')!.items.map((i) => i.due ?? '');
  assert.deepEqual(overdue, [...overdue].sort());
  assert.deepEqual(groups.find((g) => g.id === 'done')!.items.map((i) => i.key), ['done-task:t4', 'done-case:c9', 'done-follow:f3']);
});

test('Hoy: «necesita atención» cuadra con el resumen y las tareas hechas no cuentan como vencidas', () => {
  const input = todayInput();
  const attention = buildAttention(input, NOW);
  const groups = buildToday(input, NOW, attention);
  const flagged = groups.flatMap((g) => g.items).filter((i) => i.attention).length;
  assert.equal(flagged, summarize(input, attention, NOW).needAttention);
  assert.ok(!attention.some((i) => i.key === 'task:t4' || i.key === 'follow:f3'));
  // Determinista aunque las fuentes lleguen en otro orden.
  const shuffled = todayInput();
  for (const k of ['offers', 'cases', 'tasks', 'followUps', 'opportunities'] as const) (shuffled[k] as unknown[]).reverse();
  assert.deepEqual(buildToday(shuffled, NOW).map((g) => g.items.map((i) => i.key)), groups.map((g) => g.items.map((i) => i.key)));
});

test('Hoy: sin datos, seis secciones vacías; el texto del seguimiento nunca sale', () => {
  const empty = buildToday({ athletes: [], offers: [], cases: [], tasks: [], followUps: [], repAlerts: [], opportunities: [] }, NOW);
  assert.equal(empty.length, 6);
  assert.ok(empty.every((g) => g.items.length === 0));
  const payload = JSON.stringify(buildToday(todayInput(), NOW));
  for (const k of ['"body"', '"notes"', '"message"', '"email"', '"phone"']) assert.ok(!payload.includes(k), k);
});

test('«Lo que toca hoy»: el chip de una sección vacía no enlaza a un ancla que no existe', async () => {
  const { todayChipHref } = await import('./agent-home.ts');
  assert.equal(todayChipHref({ id: 'today', items: [] }), null);
  assert.equal(todayChipHref({ id: 'overdue', items: [{} as never] }), '#hoy-overdue');
  assert.equal(todayChipHref({ id: 'done', items: [] }), '#hoy-done', '«Completado» siempre se pinta');
});

test('pantallas de ejemplo: la hora no se fija al cargar el módulo (las pruebas no dependen de la medianoche)', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['src/lib/preview/agent-home.ts', 'src/lib/preview/athlete-360.ts']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /^const now = Date\.now\(\);/m, f);
  }
});
