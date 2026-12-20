import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeTransport, pickTransport, sendEmail } from './transport.ts';
import { escapeHtml, verificationEmail } from './templates.ts';

const MSG = { to: 'persona@ejemplo.com', subject: 'Hola', html: '<p>Hola</p>', text: 'Hola', tag: 'test' };
const never = (() => { throw new Error('no debería llamar a Resend'); }) as unknown as typeof fetch;
const quiet = async <T,>(fn: () => Promise<T>) => {
  const w = console.warn, i = console.info, l = console.log;
  console.warn = console.info = console.log = () => {};
  try { return await fn(); } finally { console.warn = w; console.info = i; console.log = l; }
};

test('transporte · EMAIL_TRANSPORT manda', () => {
  assert.equal(pickTransport({ EMAIL_TRANSPORT: 'fake', NODE_ENV: 'production', RESEND_API_KEY: 're_x' }).name, 'fake');
  assert.equal(pickTransport({ EMAIL_TRANSPORT: 'resend', NODE_ENV: 'development', RESEND_API_KEY: 're_x' }).name, 'resend');
});

test('transporte · sin EMAIL_TRANSPORT: producción usa Resend', () => {
  assert.equal(pickTransport({ NODE_ENV: 'production', RESEND_API_KEY: 're_x' }).name, 'resend');
  assert.equal(pickTransport({ NODE_ENV: 'production' }).name, 'resend');
});

test('transporte · fuera de producción con clave real: el falso, para no enviar por accidente', () => {
  assert.equal(pickTransport({ NODE_ENV: 'development', RESEND_API_KEY: 're_x', EMAIL_FROM: 'a@b.com' }).name, 'fake');
  assert.equal(pickTransport({ RESEND_API_KEY: 're_x' }).name, 'fake');
});

test('transporte · fuera de producción sin clave: Resend, que responde not_configured como antes y no finge', async () => {
  assert.equal(pickTransport({ NODE_ENV: 'development' }).name, 'resend');
  assert.equal(await quiet(() => sendEmail(MSG, { NODE_ENV: 'development' }, never)), 'not_configured');
});

test('transporte · un valor desconocido es un error, no un envío por defecto', () => {
  assert.throws(() => pickTransport({ EMAIL_TRANSPORT: 'smtp' }), /not valid/);
});

test('transporte · en desarrollo con clave, sendEmail no toca la red', async () => {
  const r = await quiet(() => sendEmail(MSG, { NODE_ENV: 'development', RESEND_API_KEY: 're_x', EMAIL_FROM: 'a@b.com' }, never));
  assert.equal(r, 'sent');
});

test('transporte · producción usa el adaptador de Resend existente', async () => {
  let called = '';
  const f = (async (u: string) => { called = u; return new Response('{"id":"1"}'); }) as unknown as typeof fetch;
  assert.equal(await sendEmail(MSG, { NODE_ENV: 'production', RESEND_API_KEY: 're_x', EMAIL_FROM: 'a <a@b.com>' }, f), 'sent');
  assert.equal(called, 'https://api.resend.com/emails');
});

test('transporte falso · guarda copias en orden', async () => {
  const t = fakeTransport();
  const m = { ...MSG };
  await quiet(() => t.send(m));
  await quiet(() => t.send({ ...MSG, subject: 'Segundo' }));
  m.subject = 'cambiado después';
  assert.deepEqual(t.outbox.map((e) => e.subject), ['Hola', 'Segundo']);
});

test('plantillas · escapeHtml escapa los cinco caracteres', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
});

test('plantillas · verificación: mismo texto, enlace escapado en el href y entero en el texto', () => {
  const link = 'https://thegalaalliance.test/app/verify/email?id=00000000-0000-4000-8000-000000000001&t=abc123';
  const c = verificationEmail({ link });
  assert.equal(c.subject, 'Confirma tu correo institucional · The Gala Alliance');
  assert.ok(c.html.includes(`href="${link.replace('&', '&amp;')}"`));
  assert.ok(c.text.includes(link));
  assert.ok(c.text.includes('caduca en 30 minutos'));
  assert.ok(!verificationEmail({ link: 'https://x/"><script>alert(1)</script>' }).html.includes('<script>'));
});
