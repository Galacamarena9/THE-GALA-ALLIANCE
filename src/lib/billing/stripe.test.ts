import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signStripePayload, stripeRequest, verifyStripeSignature } from './stripe.ts';
import { paymentNotice } from './notices.ts';

const SECRET = 'whsec_test_secret_for_unit_tests';
const payload = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', data: { object: {} } });

test('stripe · firma válida, manipulada, caducada o con otro secreto', () => {
  const now = 1_800_000_000;
  const header = signStripePayload(payload, SECRET, now);
  assert.ok(verifyStripeSignature(payload, header, SECRET, now));
  assert.ok(verifyStripeSignature(payload, `${header},v1=deadbeef`, SECRET, now), 'acepta varias firmas v1 (rotación)');
  assert.equal(verifyStripeSignature(payload + ' ', header, SECRET, now), false, 'cuerpo alterado');
  assert.equal(verifyStripeSignature(payload, header, 'whsec_otro', now), false, 'otro secreto');
  assert.equal(verifyStripeSignature(payload, header, SECRET, now + 301), false, 'fuera de la tolerancia de 5 min');
  assert.equal(verifyStripeSignature(payload, null, SECRET, now), false);
  assert.equal(verifyStripeSignature(payload, 't=abc,v1=zz', SECRET, now), false);
  assert.equal(verifyStripeSignature(payload, header, '', now), false, 'sin secreto nunca acepta');
});

const fakeFetch = (impl: () => Promise<Response>) => (async () => impl()) as unknown as typeof fetch;
const silent = async <T,>(fn: () => Promise<T>) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };

test('stripe · las llamadas nunca lanzan: red caída, error de la API o respuesta rota', async () => {
  const net = await silent(() => stripeRequest('/checkout/sessions', 'sk_test_x', { body: new URLSearchParams(), fetchImpl: fakeFetch(() => Promise.reject(new Error('offline'))) }));
  assert.deepEqual(net, { ok: false, reason: 'network' });
  const api = await silent(() => stripeRequest('/checkout/sessions', 'sk_test_x', { fetchImpl: fakeFetch(async () => new Response(JSON.stringify({ error: { code: 'api_key_expired' } }), { status: 401 })) }));
  assert.equal(api.ok, false);
  assert.equal(!api.ok && api.code, 'api_key_expired');
  const broken = await silent(() => stripeRequest('/x', 'k', { fetchImpl: fakeFetch(async () => new Response('<html>', { status: 502 })) }));
  assert.equal(!broken.ok && broken.reason, 'bad_response');
  const ok = await stripeRequest<{ url: string }>('/x', 'k', { fetchImpl: fakeFetch(async () => new Response(JSON.stringify({ url: 'https://checkout.stripe.com/c/1' }))) });
  assert.ok(ok.ok && ok.data.url.startsWith('https://checkout.stripe.com'));
});

test('stripe · el log de un fallo no lleva la clave', async () => {
  let line = '';
  // Clave ficticia montada en tiempo de ejecución (así el escáner de secretos no la confunde con una real).
  const fakeKey = ['sk', 'live', 'supersecretvalue123'].join('_');
  const e = console.error; console.error = (s: string) => { line += s; };
  try { await stripeRequest('/customers', fakeKey, { fetchImpl: fakeFetch(async () => new Response('{"error":{"type":"invalid_request_error"}}', { status: 400 })) }); } finally { console.error = e; }
  assert.match(line, /stripe\.request_failed/);
  assert.doesNotMatch(line, /supersecret/);
});

test('precios · avisos de vuelta del pago (solo valores conocidos)', () => {
  assert.equal(paymentNotice('error')?.tone, 'danger');
  assert.equal(paymentNotice('cancelado')?.tone, 'warn');
  assert.equal(paymentNotice('toString'), null);
  assert.equal(paymentNotice(undefined), null);
});
