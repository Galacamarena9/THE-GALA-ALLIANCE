import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cheapestComplete, computeNetCost, firstYearSplit, offerChecks, parseStoredOffers, projectYears, safeHttpUrl, sourceCoverage, type Offer } from './netCost.ts';
import { fromUsd, isFxRates, parseEcbDaily } from './fx.ts';

const base = (patch: Partial<Offer> = {}): Offer => ({
  id: 'o1', name: 'Uni A', years: 4, annualIncreasePct: 3,
  costs: { tuition: 30000, fees: 2000, housing: 8000, meals: 5000, insurance: 2000, books: 1000, travel: 2000, visa: null, other: null },
  aid: { athleticConfirmed: 20000, academicConfirmed: 5000, otherConfirmed: null, estimated: 4000 },
  ...patch,
});

test('simulador: proyección año a año coherente con los totales y los escenarios', () => {
  const o = base();
  const r = computeNetCost(o);
  assert.equal(r.gross, 50000);
  assert.equal(r.rows.length, 4);
  assert.deepEqual(r.rows[0], { year: 1, gross: 50000, conservative: 30000, expected: 23000, optimistic: 21000 });
  // Los costes suben un 3 % anual; las ayudas se mantienen.
  assert.equal(r.rows[1].gross, 51500);
  assert.equal(r.rows[1].expected, 24500);
  assert.equal(r.expected.total, r.rows.reduce((s, x) => s + x.expected, 0));
  assert.ok(r.optimistic.total <= r.expected.total && r.expected.total <= r.conservative.total);
  assert.equal(r.familyFirstYear, 23000);
  assert.equal(r.perSemester, 11500);
  assert.deepEqual(r.unknownCosts, ['visa', 'other']);
  // Los años se limitan a 1–5.
  assert.equal(projectYears(base({ years: 9 })).length, 5);
});

test('simulador: quién paga el primer año suma el coste bruto y las ayudas no pasan del coste', () => {
  const s = firstYearSplit(base());
  assert.deepEqual(s, { gross: 50000, family: 23000, confirmed: 25000, estimated: 2000 });
  const over = firstYearSplit(base({ aid: { athleticConfirmed: 60000, academicConfirmed: null, otherConfirmed: null, estimated: 10000 } }));
  assert.deepEqual(over, { gross: 50000, family: 0, confirmed: 50000, estimated: 0 });
});

test('simulador: separa el coste publicado, el de la oferta y la estimación propia', () => {
  const o = base({ sources: { tuition: 'published', fees: 'published', housing: 'offer', meals: 'estimate', travel: 'estimate' } });
  const c = sourceCoverage(o);
  assert.equal(c.published, 32000);
  assert.equal(c.offer, 8000);
  assert.equal(c.estimate, 7000);
  assert.equal(c.unlabeled, 3000);
  assert.equal(c.documentedShare, 80);
});

test('simulador: avisos por tipo de universidad y por ayudas solo estimadas', () => {
  const keys = (o: Offer) => offerChecks(o).map((c) => c.key);
  assert.ok(keys(base({ division: 'ncaa_d3' })).includes('d3Athletic'));
  assert.ok(!keys(base({ division: 'ncaa_d1' })).includes('d3Athletic'));
  assert.ok(keys(base({ division: 'njcaa', years: 4 })).includes('njcaaYears'));
  assert.ok(!keys(base({ division: 'njcaa', years: 2 })).includes('njcaaYears'));
  assert.ok(keys(base({ aid: { athleticConfirmed: null, academicConfirmed: null, otherConfirmed: null, estimated: 9000 } })).includes('onlyEstimated'));
  assert.ok(keys(base({ aid: { athleticConfirmed: 45000, academicConfirmed: null, otherConfirmed: null, estimated: 9000 } })).includes('aidOverCost'));
  assert.ok(keys(base({ sources: { tuition: 'estimate' } })).includes('mostlyEstimate'));
});

test('simulador: los enlaces solo pueden ser http(s)', () => {
  assert.equal(safeHttpUrl('https://admissions.example.edu/cost'), 'https://admissions.example.edu/cost');
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,hi'), null);
  assert.equal(safeHttpUrl('no es un enlace'), null);
});

test('simulador: lo guardado en el navegador se valida y se limpia antes de usarlo', () => {
  assert.equal(parseStoredOffers(null), null);
  assert.equal(parseStoredOffers('{roto'), null);
  assert.equal(parseStoredOffers('[]'), null);
  const raw = JSON.stringify([
    { name: 'Uni B', years: 99, annualIncreasePct: -4, division: 'hack', sourceUrl: 'javascript:alert(1)', sources: { tuition: 'published', fees: 'mentira' },
      costs: { tuition: 20000, fees: -5, housing: 'x' }, aid: { estimated: 1000 } },
  ]);
  const [o] = parseStoredOffers(raw)!;
  assert.equal(o.name, 'Uni B');
  assert.equal(o.years, 5);
  assert.equal(o.annualIncreasePct, 3);
  assert.equal(o.division, null);
  assert.equal(o.sourceUrl, '');
  assert.deepEqual(o.sources, { tuition: 'published' });
  assert.equal(o.costs.tuition, 20000);
  assert.equal(o.costs.fees, null);
  assert.equal(o.costs.housing, null);
  assert.equal(o.aid.estimated, 1000);
  assert.equal(parseStoredOffers(JSON.stringify(Array.from({ length: 9 }, () => ({ name: 'x' }))))!.length, 5);
});

test('comparador: «la más económica» solo entre opciones completas, y con al menos dos', () => {
  const full = (tuition: number): Offer => ({ id: String(tuition), name: 'x', years: 4, annualIncreasePct: 0, aid: { athleticConfirmed: null, academicConfirmed: null, otherConfirmed: null, estimated: null },
    costs: { tuition, fees: 0, housing: 0, meals: 0, insurance: 0, books: 0, travel: 0, visa: 0, other: 0 } });
  const empty: Offer = { ...full(0), id: 'e', costs: { tuition: null, fees: null, housing: null, meals: null, insurance: null, books: null, travel: null, visa: null, other: null } };
  const partial: Offer = { ...full(1000), id: 'p', costs: { ...full(1000).costs, housing: null } };
  const r = (os: Offer[]) => cheapestComplete(os.map(computeNetCost));
  assert.deepEqual(r([full(30000), empty]), [], 'una opción vacía no gana ni impide el distintivo: aquí solo hay una completa');
  assert.deepEqual(r([full(30000), full(20000), empty]), [1]);
  assert.deepEqual(r([full(30000), full(20000), partial]), [1], 'la incompleta no gana aunque parezca más barata');
  assert.deepEqual(r([full(20000), full(20000)]), [0, 1], 'empate: las dos');
});

test('tipo de cambio del BCE: se lee del XML oficial y nunca se inventa', () => {
  const xml = `<Cube><Cube time='2026-12-18'><Cube currency='USD' rate='1.0704'/><Cube currency='JPY' rate='172.87'/><Cube currency='GBP' rate='0.83648'/></Cube></Cube>`;
  const r = parseEcbDaily(xml);
  assert.deepEqual(r, { date: '2026-12-18', usdPerEur: 1.0704, gbpPerEur: 0.83648 });
  assert.equal(fromUsd(10704, 'EUR', r), 10000);
  assert.equal(fromUsd(10704, 'GBP', r), 8365);
  assert.equal(fromUsd(500, 'USD', null), 500);
  assert.equal(fromUsd(500, 'EUR', null), null);
  assert.equal(parseEcbDaily('<Cube time="2026-12-18"><Cube currency="USD" rate="1.07"/></Cube>'), null);
  assert.ok(isFxRates(r));
  assert.ok(!isFxRates({ date: 'ayer', usdPerEur: 1, gbpPerEur: 1 }));
});
