import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendViaResend } from './resend.ts';

const MSG = { to: 'persona@ejemplo.com', subject: 'Hola', html: '<p>Hola</p>', text: 'Hola', tag: 'test' };
const capture = async <T,>(fn: () => Promise<T>) => {
  let out = ''; const w = console.warn; console.warn = (s: string) => { out += s; };
  try { return { r: await fn(), out }; } finally { console.warn = w; }
};
const never = (() => { throw new Error('no debería llamar a Resend'); }) as unknown as typeof fetch;

test('correo · sin clave o sin remitente: not_configured, sin llamar al proveedor', async () => {
  assert.equal((await capture(() => sendViaResend(MSG, {}, never))).r, 'not_configured');
  assert.equal((await capture(() => sendViaResend(MSG, { RESEND_API_KEY: 're_x' }, never))).r, 'not_configured');
});

test('correo · remitente de pruebas (resend.dev) a otra persona: failed y log claro, sin destinatario', async () => {
  const env = { RESEND_API_KEY: 're_abcdefghijklmnop', EMAIL_FROM: 'The Gala Alliance <onboarding@resend.dev>' };
  const { r, out } = await capture(() => sendViaResend(MSG, env, (async () => new Response('{"name":"validation_error"}', { status: 403 })) as unknown as typeof fetch));
  assert.equal(r, 'failed');
  assert.match(out, /resend_sandbox_only_owner/);
  assert.doesNotMatch(out, /persona@ejemplo|re_abcdef/);
});

test('correo · envío correcto y red caída', async () => {
  const env = { RESEND_API_KEY: 're_x', EMAIL_FROM: 'a <a@b.com>' };
  let body = '';
  const ok = await sendViaResend(MSG, env, (async (_u: string, init: RequestInit) => { body = String(init.body); return new Response('{"id":"1"}'); }) as unknown as typeof fetch);
  assert.equal(ok, 'sent');
  assert.deepEqual(JSON.parse(body).to, ['persona@ejemplo.com']);
  const { r } = await capture(() => sendViaResend(MSG, env, (async () => { throw new Error('offline'); }) as unknown as typeof fetch));
  assert.equal(r, 'failed');
});
