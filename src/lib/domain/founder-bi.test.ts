import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  accountWarnings, activeShare, churnRate, conversionRate, countLabel, filtersQuery, monthlyCents, parseGlobalFilters, parseGlobalTab,
  summarizeRevenue, suppressSmall, type RevenueRaw, type SubscriptionGroup,
} from './founder-bi.ts';

test('supresión de grupos pequeños: 1-4 ocultos, 0 y ≥5 visibles (misma regla que la BD)', () => {
  assert.equal(suppressSmall(0), 0);
  for (const n of [1, 2, 3, 4]) assert.equal(suppressSmall(n), null, String(n));
  assert.equal(suppressSmall(5), 5);
  assert.equal(suppressSmall(120), 120);
  assert.equal(suppressSmall(null), null);
  assert.equal(suppressSmall(Number.NaN), null);
  assert.equal(countLabel(null), '<5');
  assert.equal(countLabel(0), '0');
  assert.equal(activeShare({ total: 200, new: 10, active: 50 }), 25);
  assert.equal(activeShare({ total: null, new: null, active: 3 }), null, 'con total oculto no hay porcentaje');
  assert.equal(activeShare({ total: 0, new: 0, active: 0 }), null);
});

test('MRR por línea: mensual × cantidad, anual / 12, pago único y gratis no son recurrentes, «a medida» no se estima', () => {
  assert.equal(monthlyCents(9900, 'month'), 9900);
  assert.equal(monthlyCents(3900, 'month', 3), 11700);
  assert.equal(monthlyCents(120000, 'year'), 10000);
  assert.equal(monthlyCents(99900, 'year'), 8325);
  assert.equal(monthlyCents(24700, 'one_time'), 0);
  assert.equal(monthlyCents(0, 'free'), 0);
  assert.equal(monthlyCents(null, 'month'), null);
  assert.equal(monthlyCents(9900, 'month', 0), 9900, 'cantidad mínima 1');
});

test('conversión de prueba a pago y abandono', () => {
  assert.equal(conversionRate(0, 0), null, 'sin pruebas terminadas no hay porcentaje');
  assert.equal(conversionRate(8, 2), 25);
  assert.equal(conversionRate(3, 1), 33.3);
  assert.equal(conversionRate(2, 5), 100, 'nunca más del 100 %');
  assert.equal(churnRate(0, 0), null);
  assert.equal(churnRate(1, 9), 10);
  assert.equal(churnRate(2, 0), 100);
});

const g = (o: Partial<SubscriptionGroup>): SubscriptionGroup => ({
  plan: 'agent_team', name: 'Agencia', audience: 'agent', interval: 'month', price_cents: 9900, currency: 'EUR', status: 'active',
  agency: true, count: 1, quantity: 1, ...o,
});
const raw = (o: Partial<RevenueRaw> = {}): RevenueRaw => ({
  range: { from: '2026-11-01', to: '2026-11-30' },
  source: { events_total: 0, events_in_range: 0, unprocessed: 0, last_event_at: null },
  subscriptions: [], paying_agencies: 0, trials: { ended: 0, converted: 0 }, trialing_now: 0, canceled_in_range: 0,
  past_due_now: 0, payment_failed_in_range: 0, ledger: {}, ...o,
});

test('sin suscripciones de pago: estado vacío honesto (nada inventado)', () => {
  const s = summarizeRevenue(raw());
  assert.equal(s.hasPaid, false);
  assert.deepEqual(s.estimated, []);
  assert.equal(s.arpaAgency, null);
  assert.equal(s.conversion, null);
  assert.equal(s.churn, null);
  // Las pruebas gratuitas no son ingreso.
  const t = summarizeRevenue(raw({ subscriptions: [g({ status: 'trialing', count: 4, quantity: 4 })], trialing_now: 4 }));
  assert.equal(t.hasPaid, false);
  assert.equal(t.trialingNow, 4);
});

test('MRR/ARR estimados, ingreso medio por agencia y separación medido/estimado', () => {
  const s = summarizeRevenue(raw({
    subscriptions: [
      g({ count: 2, quantity: 2 }),                                                  // 2 × 99 €
      g({ status: 'past_due', plan: 'agent_solo', price_cents: 3900 }),             // en gracia: cuenta
      g({ status: 'canceled', count: 3, quantity: 3 }),                             // no cuenta
      g({ status: 'trialing', count: 5, quantity: 5 }),                             // no cuenta
      g({ plan: 'org_recruit', price_cents: 0, agency: false }),                    // gratis: no cuenta
      g({ plan: 'brand_campaigns', price_cents: null, agency: false }),             // a medida: aparte
      g({ plan: 'agent_scale', interval: 'year', price_cents: 240000, agency: true }), // 200 €/mes
      g({ plan: 'usd_plan', currency: 'USD', price_cents: 5000, agency: false }),
    ],
    paying_agencies: 3, trials: { ended: 4, converted: 1 }, canceled_in_range: 3, past_due_now: 1, payment_failed_in_range: 2,
    ledger: { EUR: { charges: 30000, refunds: -9900, disputes: 0, net: 20100 } },
  }));
  const eur = s.estimated.find((c) => c.currency === 'EUR')!;
  assert.equal(eur.mrrCents, 9900 * 2 + 3900 + 20000);
  assert.equal(eur.arrCents, eur.mrrCents * 12);
  assert.equal(eur.agencyMrrCents, eur.mrrCents);
  assert.equal(s.estimated.find((c) => c.currency === 'USD')!.mrrCents, 5000, 'monedas separadas, sin convertir');
  assert.deepEqual(s.arpaAgency, [{ currency: 'EUR', cents: Math.round(eur.mrrCents / 3) }]);
  assert.equal(s.unpricedPaying, 1);
  assert.equal(s.payingSubscriptions, 6);
  assert.equal(s.hasPaid, true);
  assert.equal(s.conversion, 25);
  assert.equal(s.churn, Math.round((3 / 9) * 1000) / 10);
  assert.equal(s.paymentFailedInRange, 2);
  assert.deepEqual(s.measured, [{ currency: 'EUR', charges: 30000, refunds: -9900, disputes: 0, net: 20100 }]);
});

test('un cobro en el libro sin suscripción viva también es «pago» (medido)', () => {
  const s = summarizeRevenue(raw({ ledger: { EUR: { charges: 24700, refunds: 0, disputes: 0, net: 24700 } } }));
  assert.equal(s.hasPaid, true);
  assert.deepEqual(s.estimated, []);
});

test('filtros de la URL siempre válidos', () => {
  const now = new Date('2026-12-03T10:00:00Z');
  assert.deepEqual(parseGlobalFilters({}, now), { from: '2026-11-04', to: '2026-12-03', country: null, sport: null, role: null });
  const f = parseGlobalFilters({ desde: '2026-10-01', hasta: '2026-10-31', pais: 'es', deporte: 'basketball', rol: 'agent' }, now);
  assert.deepEqual(f, { from: '2026-10-01', to: '2026-10-31', country: 'ES', sport: 'basketball', role: 'agent' });
  assert.equal(parseGlobalFilters({ hasta: '2027-05-01' }, now).to, '2026-12-03', 'sin futuro');
  assert.equal(parseGlobalFilters({ desde: '2026-12-10', hasta: '2026-12-01' }, now).from, '2026-12-01', 'desde ≤ hasta');
  assert.equal(parseGlobalFilters({ desde: '2020-01-01', hasta: '2026-12-01' }, now).from, '2024-12-01', 'máx. 730 días');
  const bad = parseGlobalFilters({ desde: '1/2/2026', pais: 'España', deporte: 'DROP TABLE', rol: 'admin' }, now);
  assert.equal(bad.country, null); assert.equal(bad.sport, null); assert.equal(bad.role, null, 'admin no es segmento');
  assert.equal(bad.from, '2026-11-04');
  assert.equal(parseGlobalTab('ingresos'), 'ingresos');
  assert.equal(parseGlobalTab('x'), 'resumen');
  assert.equal(filtersQuery(f, { tab: 'ingresos' }), 'desde=2026-10-01&hasta=2026-10-31&tab=ingresos&pais=ES&deporte=basketball&rol=agent');
});

test('avisos de cuenta: menor sin consentimiento familiar primero', () => {
  assert.deepEqual(accountWarnings({ is_minor: true, consents: { terms: true }, email_confirmed: true }), ['Menor sin consentimiento familiar']);
  assert.deepEqual(accountWarnings({ is_minor: false, consents: {}, email_confirmed: false }), ['Sin aceptar condiciones', 'Email sin confirmar']);
  assert.deepEqual(accountWarnings({ is_minor: true, consents: { terms: true, guardian_consent: true }, email_confirmed: null }), []);
});
