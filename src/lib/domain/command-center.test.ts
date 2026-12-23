import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_COMMAND, agendaByDay, agendaDensity, buildAgenda, buildAlerts, buildCommandCenter, commandGaps, commandKpis, opportunityRadar,
} from './command-center.ts';
import { isRepresented, type AgentHomeInput, type HomeAthlete } from './agent-home.ts';
import { gapsFor, noteGap, type DataGap } from './data-gaps.ts';

const NOW = new Date('2026-11-21T10:00:00Z');
const T = '2026-11-21';
const d = (n: number) => new Date(Date.parse(`${T}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const ts = (n: number) => `${d(n)}T08:00:00Z`;

const base = (): AgentHomeInput => ({
  athletes: [
    { id: 'a1', name: 'Marcos', sportId: 'basketball', sportName: 'Baloncesto', positionName: 'Base', graduationYear: 2027, status: 'active', lastActivityAt: null, activeSince: ts(-10) },
    { id: 'a2', name: 'Sofía', sportId: 'volleyball', sportName: 'Voleibol', positionName: null, graduationYear: 2026, status: 'active', lastActivityAt: null, activeSince: ts(-90) },
    { id: 'a3', name: 'Lucía', sportId: 'tennis', sportName: 'Tenis', positionName: null, graduationYear: 2027, status: 'requested', lastActivityAt: null },
  ],
  offers: [
    { id: 'o1', athleteId: 'a1', university: 'Lago College', aidUsd: 18000, deadline: d(2), status: 'pending' },
    { id: 'o2', athleteId: 'a1', university: 'Northfield', aidUsd: 24000, deadline: d(20) },
    { id: 'o3', athleteId: 'a2', university: 'Old', aidUsd: null, deadline: d(-3) },
    { id: 'o4', athleteId: 'a2', university: 'Accepted U', aidUsd: null, deadline: d(4), status: 'accepted' },
    { id: 'o5', athleteId: 'a3', university: 'Not active', aidUsd: null, deadline: d(4) },
  ],
  cases: [
    { id: 'c1', athleteId: 'a1', institution: 'Northfield', stage: 'contacted', nextAction: 'Enviar vídeo', nextActionDue: d(5), updatedAt: ts(-1), createdAt: ts(-5) },
    { id: 'c2', athleteId: 'a2', institution: 'Westbrook', stage: 'evaluation_visit', nextAction: null, nextActionDue: null, updatedAt: ts(-20), createdAt: ts(-60) },
    { id: 'c3', athleteId: 'a1', institution: 'Ridge', stage: 'closed', nextAction: 'x', nextActionDue: d(1), updatedAt: ts(-40), createdAt: ts(-2) },
    { id: 'c4', athleteId: 'a2', institution: 'Pine', stage: 'committed', nextAction: null, nextActionDue: null, updatedAt: ts(-40) },
  ],
  tasks: [
    { id: 't1', caseId: 'c1', title: 'Pedir expediente', dueDate: d(3) },
    { id: 't2', caseId: 'c1', title: 'Hecha', dueDate: d(3), done: true, doneAt: ts(-1) },
    { id: 't3', caseId: 'c3', title: 'De un proceso cerrado', dueDate: d(3) },
    { id: 't4', caseId: 'c1', title: 'Lejana', dueDate: d(15) },
  ],
  followUps: [{ id: 'f1', athleteId: 'a2', dueDate: d(4) }, { id: 'f2', athleteId: 'a2', dueDate: d(-1) }, { id: 'f3', athleteId: 'a1', dueDate: d(6), doneAt: ts(-1) }],
  repAlerts: [
    { athleteId: 'a1', text: 'La representación vence en 3 días', daysLeft: 3, severe: true, waitingOn: null },
    { athleteId: 'a2', text: 'La representación vence en 25 días', daysLeft: 25, severe: false, waitingOn: null },
    { athleteId: 'a3', text: 'Esperando la aprobación de la familia', daysLeft: null, severe: false, waitingOn: 'family' },
    { athleteId: 'a4', text: 'Gala revisa un solape con otra representación exclusiva', daysLeft: null, severe: false, waitingOn: 'gala' },
  ],
  opportunities: [
    { id: 'p1', title: 'Beca baloncesto', organization: 'Uni A', sportId: 'basketball', graduationYears: [2027, 2028], deadline: d(10), createdAt: ts(-2), division: 'ncaa_d1', type: 'athletic_scholarship' },
    { id: 'p2', title: 'Sin fecha', organization: 'Uni B', sportId: 'volleyball', graduationYears: [], deadline: null, createdAt: ts(-30) },
    { id: 'p3', title: 'Tenis (atleta no activa)', organization: 'Uni C', sportId: 'tennis', graduationYears: [], deadline: d(5), createdAt: ts(-1) },
    { id: 'p4', title: 'Caducada', organization: 'Uni D', sportId: 'basketball', graduationYears: [], deadline: d(-1), createdAt: ts(-1) },
    { id: 'p5', title: 'Otra promoción', organization: 'Uni E', sportId: 'basketball', graduationYears: [2030], deadline: d(3), createdAt: ts(-1) },
    { id: 'p6', title: 'Voleibol con plazo', organization: 'Uni F', sportId: 'volleyball', graduationYears: [2026], deadline: d(30), createdAt: ts(-12), division: 'ncaa_d2', type: 'tryout' },
  ],
});

test('agenda: solo lo que tiene fecha entre hoy y dentro de 14 días, ordenado por fecha y tipo', () => {
  const items = buildAgenda(base(), NOW);
  assert.deepEqual(items.map((i) => i.key), ['offer:o1', 'rep:a1', 'task:t1', 'follow:f1', 'case:c1', 'opp:p1']);
  assert.deepEqual(items.map((i) => i.date), [d(2), d(3), d(3), d(4), d(5), d(10)]);
  // La oferta lleva la universidad y su atleta; el seguimiento nunca lleva texto (es interno de la agencia).
  assert.equal(items[0].org, 'Lago College');
  assert.deepEqual(items[0].athletes, ['Marcos']);
  assert.equal(items.find((i) => i.kind === 'follow_up')!.title, null);
  // Fuera: ofertas lejanas, caducadas, aceptadas o de atletas no activos; procesos cerrados; tareas hechas o lejanas; avisos que esperan a otros.
  const keys = items.map((i) => i.key);
  for (const k of ['offer:o2', 'offer:o3', 'offer:o4', 'offer:o5', 'case:c3', 'task:t2', 'task:t3', 'task:t4', 'follow:f2', 'follow:f3', 'rep:a2', 'rep:a3', 'opp:p3', 'opp:p5']) {
    assert.ok(!keys.includes(k), k);
  }
});

test('agenda: agrupada por día y tira de 15 días que cuadra con la lista', () => {
  const items = buildAgenda(base(), NOW);
  const days = agendaByDay(items);
  assert.deepEqual(days.map((g) => [g.date, g.items.length]), [[d(2), 1], [d(3), 2], [d(4), 1], [d(5), 1], [d(10), 1]]);
  const strip = agendaDensity(items, NOW);
  assert.equal(strip.length, 15);
  assert.equal(strip[0].date, T);
  assert.equal(strip[14].date, d(14));
  assert.equal(strip.reduce((n, s) => n + s.count, 0), items.length);
});

test('cifras: salen de las fuentes; la variación solo si hay fechas reales', () => {
  const input = base();
  const k = commandKpis(input, buildAgenda(input, NOW), NOW);
  assert.equal(k.athletes, 2, 'solo atletas activos');
  assert.equal(k.athletesNew, 1, 'a1 activa hace 10 días; a2 hace 90');
  assert.equal(k.processes, 2, 'abiertos: sin comprometidos ni cerrados');
  assert.equal(k.processesNew, 1, 'c1 abierto hace 5 días; c3 es reciente pero está cerrado');
  assert.equal(k.waitingFamily, 1);
  assert.equal(k.deadlines, 6);

  // Sin fechas no hay variación (nada de tendencias inventadas).
  const noDates = base();
  noDates.athletes = noDates.athletes.map((a) => ({ ...a, activeSince: undefined }));
  noDates.cases = noDates.cases.map((c) => ({ ...c, createdAt: undefined }));
  const k2 = commandKpis(noDates, [], NOW);
  assert.equal(k2.athletesNew, null);
  assert.equal(k2.processesNew, null);
});

test('radar: encaja por deporte y promoción, explica por qué y ordena por plazo', () => {
  const r = opportunityRadar(base(), NOW);
  assert.deepEqual(r.items.map((i) => i.id), ['p1', 'p6', 'p2'], 'plazo más próximo primero; sin plazo al final');
  assert.equal(r.total, 3);
  const p1 = r.items[0];
  assert.equal(p1.sport, 'Baloncesto');
  assert.deepEqual(p1.gradYears, [2027], 'solo las promociones que pide y que tienen tus atletas');
  assert.equal(p1.division, 'NCAA D1');
  assert.equal(p1.type, 'Beca deportiva');
  assert.deepEqual(p1.athletes, [{ id: 'a1', name: 'Marcos' }]);
  assert.equal(p1.isNew, true);
  assert.equal(p1.href, '/app/opportunities/p1');
  const p2 = r.items.find((i) => i.id === 'p2')!;
  assert.deepEqual(p2.gradYears, [], 'sin promoción fijada: cualquiera');
  assert.equal(p2.division, null);
  assert.equal(p2.isNew, false);
  // Límite: el total sigue contando todas.
  const one = opportunityRadar(base(), NOW, 1);
  assert.equal(one.items.length, 1);
  assert.equal(one.total, 3);
});

test('alertas: de más a menos grave, con señales reales', () => {
  const a = buildAlerts(base(), NOW);
  assert.deepEqual(a.map((x) => [x.kind, x.level]), [
    ['representation', 'critical'], ['stale_cases', 'warning'], ['representation', 'warning'], ['family_pending', 'info'], ['gala_review', 'info'],
  ]);
  assert.equal(a[2].date, d(25), 'dentro de cada nivel, por fecha');
  assert.equal(a[0].text, 'La representación vence en 3 días');
  assert.equal(a[0].athleteName, 'Marcos');
  assert.equal(a[0].date, d(3));
  assert.equal(a.find((x) => x.kind === 'stale_cases')!.count, 1, 'c2 lleva 20 días sin moverse; cerrados y comprometidos no cuentan');
  assert.equal(a.find((x) => x.kind === 'family_pending')!.count, 1);
  assert.equal(a.find((x) => x.kind === 'gala_review')!.count, 1);
});

test('alertas NCAA: ventana que se abre en ≤ 60 días, por división', () => {
  const input = base();
  input.repAlerts = [];
  input.cases = [];
  input.athletes = [
    { id: 'b1', name: 'Pablo', sportId: 'basketball', sportName: 'Baloncesto', positionName: null, graduationYear: 2029, status: 'active', lastActivityAt: null },
    { id: 'b2', name: 'Hugo', sportId: 'baseball', sportName: 'Béisbol', positionName: null, graduationYear: 2029, status: 'active', lastActivityAt: null },
    { id: 'b3', name: 'Irene', sportId: 'basketball', sportName: 'Baloncesto', positionName: null, graduationYear: 2029, status: 'requested', lastActivityAt: null },
    { id: 'b4', name: 'Nora', sportId: 'basketball', sportName: 'Baloncesto', positionName: null, graduationYear: 2028, status: 'active', lastActivityAt: null },
  ];
  const a = buildAlerts(input, new Date('2027-06-10T09:00:00Z'));
  assert.deepEqual(a.map((x) => [x.athleteName, x.date, x.divisions]), [
    ['Pablo', '2027-06-15', 'D-I y D-II'],
    ['Hugo', '2027-06-15', 'D-II'],
    ['Hugo', '2027-08-01', 'D-I'],
  ]);
  assert.ok(a.every((x) => x.kind === 'ncaa_window' && x.level === 'info'));
  // Ya abierta (promoción 2028) o atleta no activo: sin alerta. En noviembre no se abre ninguna ventana.
  assert.deepEqual(buildAlerts(input, NOW), []);
});

test('determinista: el mismo resultado aunque las fuentes lleguen en otro orden', () => {
  const a = buildCommandCenter(base(), NOW);
  const shuffled = base();
  for (const k of ['athletes', 'offers', 'cases', 'tasks', 'followUps', 'repAlerts', 'opportunities'] as const) (shuffled[k] as unknown[]).reverse();
  assert.deepEqual(buildCommandCenter(shuffled, NOW), a);
});

test('contrato: el centro de mando no lleva campos privados ni el texto de las notas', () => {
  const input = base();
  // Aunque una fuente trajera texto interno, la salida solo lleva hechos: fechas, títulos de tareas, nombres y recuentos.
  (input.followUps[0] as unknown as Record<string, string>).body = 'Nota interna de la agencia';
  const payload = JSON.stringify(buildCommandCenter(input, NOW));
  for (const k of ['"body"', '"notes"', '"message"', '"scouting', '"compliance', '"budget', '"email"', '"phone"', '"dateOfBirth"', '"source_text"', 'Nota interna']) {
    assert.ok(!payload.includes(k), k);
  }
});

test('cartera vacía: todo a cero y sin variaciones', () => {
  const empty: AgentHomeInput = { athletes: [], offers: [], cases: [], tasks: [], followUps: [], repAlerts: [], opportunities: [] };
  assert.deepEqual(buildCommandCenter(empty, NOW), EMPTY_COMMAND);
});

const ath = (o: Partial<HomeAthlete> & Pick<HomeAthlete, 'id' | 'name'>): HomeAthlete => ({
  sportId: 'basketball', sportName: 'Baloncesto', positionName: null, graduationYear: 2027, status: 'active', lastActivityAt: null, ...o,
});

test('representación suspendida o en disputa: no cuenta como representada, ni en el radar ni en la ventana NCAA (prueba negativa)', () => {
  assert.equal(isRepresented({ status: 'active', repStatus: 'active' }), true);
  assert.equal(isRepresented({ status: 'active' }), true, 'sin dato de estado real se trata como activa');
  assert.equal(isRepresented({ status: 'active', repStatus: 'suspended' }), false);
  assert.equal(isRepresented({ status: 'active', repStatus: 'disputed' }), false);
  assert.equal(isRepresented({ status: 'requested', repStatus: 'pending_guardian' }), false);

  const input = base();
  input.repAlerts = [];
  input.cases = [];
  input.athletes = [
    ath({ id: 'a1', name: 'Marcos', repStatus: 'active', activeSince: ts(-10) }),
    ath({ id: 's1', name: 'Suspendida', repStatus: 'suspended', activeSince: ts(-3) }),
    ath({ id: 's2', name: 'En disputa', sportId: 'volleyball', sportName: 'Voleibol', graduationYear: 2026, repStatus: 'disputed', activeSince: ts(-3) }),
  ];
  const k = commandKpis(input, [], NOW);
  assert.equal(k.athletes, 1, '«Atletas representados» solo cuenta la representación activa de verdad');
  assert.equal(k.athletesNew, 1, 'las altas recientes suspendidas o en disputa tampoco suman');
  const r = opportunityRadar(input, NOW);
  assert.deepEqual(r.items.map((i) => i.id), ['p1'], 'las de voleibol solo encajaban con la representación en disputa');
  assert.deepEqual(r.items[0].athletes.map((x) => x.id), ['a1']);
  assert.ok(!buildAgenda(input, NOW).some((i) => i.kind === 'opportunity' && i.athletes.includes('Suspendida')));

  const ncaa = buildAlerts({ ...input, athletes: [
    ath({ id: 'n1', name: 'Pablo', graduationYear: 2029, repStatus: 'active' }),
    ath({ id: 'n2', name: 'Susana', graduationYear: 2029, repStatus: 'suspended' }),
    ath({ id: 'n3', name: 'Diego', graduationYear: 2029, repStatus: 'disputed' }),
  ] }, new Date('2027-06-10T09:00:00Z'));
  assert.deepEqual(ncaa.map((x) => x.athleteName), ['Pablo']);
});

test('fuente que no carga: null («—») en vez de 0 y bloques marcados como incompletos', () => {
  assert.deepEqual(buildCommandCenter(base(), NOW).gaps, { attention: false, processes: false, phases: false, agenda: false, alerts: false, radar: false });

  const noCases = buildCommandCenter({ ...base(), cases: [], tasks: [] }, NOW, ['procesos']);
  assert.equal(noCases.kpis.processes, null, 'sin procesos no se dice «0 procesos activos»');
  assert.equal(noCases.kpis.processesNew, null);
  assert.equal(noCases.kpis.deadlines, null, 'la agenda depende de los procesos');
  assert.equal(noCases.kpis.athletes, 2, 'lo que sí cargó se sigue contando');
  assert.deepEqual(noCases.gaps, { attention: true, processes: true, phases: true, agenda: true, alerts: true, radar: false });

  const noOpps = buildCommandCenter({ ...base(), opportunities: [] }, NOW, ['oportunidades']);
  assert.equal(noOpps.kpis.processes, 2);
  assert.equal(noOpps.kpis.deadlines, null);
  assert.deepEqual(noOpps.gaps, { attention: true, processes: false, phases: false, agenda: true, alerts: false, radar: true });

  // Los envíos a coaches solo pesan en «Necesitan atención» y «Hoy»; las fichas, en el encaje, la agenda y la ventana NCAA.
  assert.deepEqual(commandGaps(['envíos a coaches']), { attention: true, processes: false, phases: false, agenda: false, alerts: false, radar: false });
  assert.deepEqual(commandGaps(['fichas de atletas']), { attention: true, processes: false, phases: false, agenda: true, alerts: true, radar: true });
  assert.deepEqual(commandGaps(['seguimientos']), { attention: true, processes: false, phases: false, agenda: true, alerts: false, radar: false });
});

test('«últimos 30 días»: 30 días naturales con hoy incluido', () => {
  const input = base();
  input.athletes = [
    ath({ id: 'a1', name: 'Marcos', activeSince: ts(-29) }),
    ath({ id: 'a2', name: 'Sofía', activeSince: ts(-30) }),
  ];
  input.cases = [
    { id: 'c1', athleteId: 'a1', institution: 'Northfield', stage: 'contacted', nextAction: null, nextActionDue: null, updatedAt: ts(-1), createdAt: ts(-29) },
    { id: 'c2', athleteId: 'a2', institution: 'Westbrook', stage: 'contacted', nextAction: null, nextActionDue: null, updatedAt: ts(-1), createdAt: ts(-30) },
  ];
  const k = commandKpis(input, [], NOW);
  assert.equal(k.athletesNew, 1, 'hace 29 días entra; hace 30, no');
  assert.equal(k.processesNew, 1);
});

test('procesos de atletas cuya representación terminó: fuera de las cifras, la agenda y los parados', () => {
  const input = base();
  input.athletes = [...input.athletes, ath({ id: 'e1', name: 'Terminada', sportId: 'tennis', sportName: 'Tenis', status: 'other' })];
  input.cases = [...input.cases, { id: 'c9', athleteId: 'e1', institution: 'Lago', stage: 'contacted', nextAction: 'Llamar', nextActionDue: d(2), updatedAt: ts(-30), createdAt: ts(-3) }];
  input.tasks = [...input.tasks, { id: 't9', caseId: 'c9', title: 'Tarea del proceso de e1', dueDate: d(2) }];
  const agenda = buildAgenda(input, NOW);
  assert.ok(!agenda.some((i) => i.key === 'case:c9' || i.key === 'task:t9'));
  const k = commandKpis(input, agenda, NOW);
  assert.equal(k.processes, 2);
  assert.equal(k.processesNew, 1);
  assert.equal(buildAlerts(input, NOW).find((x) => x.kind === 'stale_cases')!.count, 1, 'c9 está parado pero su representación terminó');
});

test('huecos de datos: se anotan solo con error, sin repetir, y cada pantalla ve los suyos', () => {
  const list: DataGap[] = [];
  noteGap(list, 'procesos', null);
  assert.deepEqual(list, [], 'sin error no hay hueco (una lista vacía de verdad es válida)');
  noteGap(list, 'procesos', { message: 'x' });
  noteGap(list, 'procesos', { message: 'y' });
  noteGap(list, 'equipo', new Error('z'));
  assert.deepEqual(list, ['procesos', 'equipo']);
  assert.deepEqual(gapsFor(list, ['equipo', 'contactos']), ['equipo']);
  assert.deepEqual(gapsFor(undefined, ['procesos']), []);
});
