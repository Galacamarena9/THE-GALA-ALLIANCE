import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { integrationFlags, integrationStatus } from './integrations.ts';
import { resolveSiteUrl } from './env.ts';

const FULL = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_xxxxxxxxxxxx',
  NEXT_PUBLIC_SITE_URL: 'https://the-gala-alliance.gala-camarena.workers.dev', SUPABASE_SECRET_KEY: 'sb_secret_abcdefghijkl',
  STRIPE_SECRET_KEY: 'sk_test_abcdefghijkl', STRIPE_WEBHOOK_SECRET: 'whsec_abcdefghijkl', RESEND_API_KEY: 're_abcdefghijkl',
  EMAIL_FROM: 'The Gala Alliance <hola@galaalliance.com>', ANTHROPIC_API_KEY: 'sk-ant-abcdefghijkl', COLLEGE_SCORECARD_API_KEY: 'abc',
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAA',
};

test('servicios · con todo configurado, todas las integraciones en verde', () => {
  const flags = integrationFlags(FULL);
  assert.deepEqual(Object.values(flags).every(Boolean), true, JSON.stringify(flags));
});

test('servicios · el estado nunca contiene valores de las claves (solo nombres de variables)', () => {
  const dump = JSON.stringify([integrationStatus(FULL), integrationStatus({}), integrationFlags(FULL)]);
  for (const v of Object.values(FULL)) if (v.length > 6) assert.ok(!dump.includes(v), `fuga de valor: ${v.slice(0, 6)}…`);
});

test('servicios · staging de hoy: faltan secretos y lo dice con el nombre de la variable', () => {
  const s = integrationStatus({ NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'k', EMAIL_FROM: 'The Gala Alliance <onboarding@resend.dev>' });
  const by = Object.fromEntries(s.map((i) => [i.key, i]));
  assert.equal(by.supabase.configured, true);
  for (const k of ['supabaseAdmin', 'stripe', 'stripeWebhook', 'email', 'ai', 'scorecard']) assert.equal(by[k].configured, false, k);
  assert.deepEqual(by.stripeWebhook.missing, ['STRIPE_WEBHOOK_SECRET', 'SUPABASE_SECRET_KEY']);
  assert.deepEqual(by.email.missing, ['RESEND_API_KEY']);
  assert.match(by.email.note ?? '', /solo entrega a la dueña/);
  assert.deepEqual(by.siteUrl.missing, ['NEXT_PUBLIC_SITE_URL']);
});

test('servicios · Stripe informa del modo y una URL localhost se marca', () => {
  const test1 = integrationStatus({ ...FULL, STRIPE_MODE: 'test' }).find((i) => i.key === 'stripe')!;
  assert.match(test1.note ?? '', /prueba/);
  const live = integrationStatus({ ...FULL, STRIPE_MODE: 'live' }).find((i) => i.key === 'stripe')!;
  assert.match(live.note ?? '', /real/);
  const local = integrationStatus({ ...FULL, NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }).find((i) => i.key === 'siteUrl')!;
  assert.equal(local.configured, false);
  assert.match(local.note ?? '', /localhost/);
});

test('URL pública: la configurada manda; si falta o es localhost en la web publicada, la de la visita', () => {
  const prod = 'https://the-gala-alliance.gala-camarena.workers.dev';
  assert.equal(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: `${prod}/` }, 'https://otra.example'), prod);
  assert.equal(resolveSiteUrl({}, prod), prod);
  assert.equal(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }, prod), prod);
  assert.equal(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }, 'http://localhost:3144'), 'http://localhost:3000');
  assert.equal(resolveSiteUrl({ SITE_URL: prod }), prod);
  assert.equal(resolveSiteUrl({}), 'http://localhost:3000');
  // Un origen raro (con ruta, credenciales o protocolo extraño) se ignora.
  assert.equal(resolveSiteUrl({}, 'javascript:alert(1)'), 'http://localhost:3000');
  assert.equal(resolveSiteUrl({}, 'https://evil.example/path'), 'http://localhost:3000');
});

test('pagos · solo se ofrece pagar con la clave de Stripe Y el webhook que activa el plan', async () => {
  const { paymentsReady } = await import('./integrations.ts');
  assert.equal(paymentsReady(FULL), true);
  // Con solo la clave se cobraría sin activar el plan: no se ofrece el pago.
  assert.equal(paymentsReady({ ...FULL, STRIPE_WEBHOOK_SECRET: undefined }), false);
  // El webhook escribe con la clave secreta de Supabase: sin ella responde 503 y tampoco activaría nada.
  assert.equal(paymentsReady({ ...FULL, SUPABASE_SECRET_KEY: '' }), false);
  assert.equal(paymentsReady({ ...FULL, STRIPE_SECRET_KEY: '  ' }), false);
  assert.equal(paymentsReady({}), false);
});

test('pagos · STRIPE_MODE debe coincidir con el tipo de clave (el webhook ignora los eventos de otro modo)', async () => {
  const { paymentsReady, stripeModeMatchesKey, integrationStatus: status } = await import('./integrations.ts');
  // Clave de prueba: sin STRIPE_MODE o con «test», bien; con «live», el webhook ignoraría los pagos.
  assert.equal(paymentsReady({ ...FULL }), true);
  assert.equal(paymentsReady({ ...FULL, STRIPE_MODE: 'test' }), true);
  assert.equal(paymentsReady({ ...FULL, STRIPE_MODE: 'live' }), false);
  // Clave live: solo con STRIPE_MODE=live (sin él, el cobro sería real y el plan no se activaría).
  // NODE_ENV=production porque, desde P2, una clave live fuera de producción nunca permite pagar (prueba siguiente).
  const live = { ...FULL, STRIPE_SECRET_KEY: 'sk_live_abcdefghijkl', NODE_ENV: 'production' };
  assert.equal(paymentsReady(live), false);
  assert.equal(paymentsReady({ ...live, STRIPE_MODE: 'test' }), false);
  assert.equal(paymentsReady({ ...live, STRIPE_MODE: 'live' }), true);
  assert.equal(stripeModeMatchesKey({ STRIPE_SECRET_KEY: 'rk_live_abc', STRIPE_MODE: 'live' }), true);
  // La tarjeta de servicios lo explica sin mostrar valores.
  const note = status({ ...live }).find((i) => i.key === 'stripe')!.note ?? '';
  assert.match(note, /no coincide/);
  assert.ok(!note.includes('sk_live_'), 'nunca el valor de la clave');
  assert.match(status({ ...FULL, STRIPE_WEBHOOK_SECRET: '' }).find((i) => i.key === 'stripe')!.note ?? '', /webhook/);
});

test('pagos · P2: una clave live solo vale en producción (NODE_ENV=production y APP_ENV sin poner o «production»)', async () => {
  const { paymentsReady, stripeKeyAllowed, isLiveStripeKey } = await import('./integrations.ts');
  const live = { ...FULL, STRIPE_SECRET_KEY: 'sk_live_abcdefghijkl', STRIPE_MODE: 'live' };
  // Producción tal como está hoy: sin APP_ENV. No cambia nada.
  assert.equal(paymentsReady({ ...live, NODE_ENV: 'production' }), true);
  assert.equal(paymentsReady({ ...live, NODE_ENV: 'production', APP_ENV: 'production' }), true);
  assert.equal(paymentsReady({ ...live, NODE_ENV: 'production', APP_ENV: ' Production ' }), true);
  // next dev, pruebas o sin NODE_ENV: nunca con la clave live.
  for (const NODE_ENV of ['development', 'test', undefined, '']) assert.equal(paymentsReady({ ...live, NODE_ENV }), false, `NODE_ENV=${NODE_ENV}`);
  // Un entorno que se declara no-producción, aunque corra con NODE_ENV=production (staging, vista previa…).
  for (const APP_ENV of ['staging', 'preview', 'development', 'test', 'STAGING', ' staging ']) {
    assert.equal(paymentsReady({ ...live, NODE_ENV: 'production', APP_ENV }), false, `APP_ENV=${APP_ENV}`);
  }
  // La clave restringida live cuenta igual.
  assert.equal(stripeKeyAllowed({ STRIPE_SECRET_KEY: 'rk_live_abc', NODE_ENV: 'production', APP_ENV: 'staging' }), false);
  assert.equal(stripeKeyAllowed({ STRIPE_SECRET_KEY: '  rk_live_abc  ', NODE_ENV: 'development' }), false);
  // Las claves de prueba valen en cualquier entorno; sin clave no hay nada que bloquear.
  for (const STRIPE_SECRET_KEY of ['sk_test_abc', 'rk_test_abc', '', undefined]) {
    assert.equal(stripeKeyAllowed({ STRIPE_SECRET_KEY, NODE_ENV: 'development', APP_ENV: 'staging' }), true, String(STRIPE_SECRET_KEY));
  }
  assert.equal(paymentsReady({ ...FULL, NODE_ENV: 'development', APP_ENV: 'staging' }), true);
  assert.equal(isLiveStripeKey('sk_live_x'), true);
  assert.equal(isLiveStripeKey('pk_live_x'), false); // la publicable no es la secreta
});

test('pagos · P2: stripeSecretKey no devuelve la clave live fuera de producción y avisa sin el valor', async () => {
  const { stripeSecretKey, integrationStatus: status } = await import('./integrations.ts');
  const lines: string[] = [];
  const orig = { warn: console.warn, log: console.log, error: console.error };
  console.warn = (...a: unknown[]) => { lines.push(a.join(' ')); };
  console.log = console.warn; console.error = console.warn;
  try {
    assert.equal(stripeSecretKey('prueba.p2', { STRIPE_SECRET_KEY: 'sk_live_secreto123', NODE_ENV: 'production', APP_ENV: 'staging' }), undefined);
    assert.equal(stripeSecretKey('prueba.p2', { STRIPE_SECRET_KEY: ' sk_live_secreto123 ', NODE_ENV: 'production' }), 'sk_live_secreto123');
    assert.equal(stripeSecretKey('prueba.p2', { STRIPE_SECRET_KEY: 'sk_test_abc', NODE_ENV: 'development' }), 'sk_test_abc');
    assert.equal(stripeSecretKey('prueba.p2', { STRIPE_SECRET_KEY: '  ' }), undefined);
  } finally {
    Object.assign(console, orig);
  }
  assert.ok(lines.some((l) => l.includes('stripeLiveOutsideProduction')), JSON.stringify(lines));
  assert.ok(lines.every((l) => !l.includes('secreto123')), 'nunca el valor de la clave');
  // La tarjeta de servicios lo explica, también sin el valor.
  const note = status({ ...FULL, STRIPE_SECRET_KEY: 'sk_live_secreto123', STRIPE_MODE: 'live', NODE_ENV: 'production', APP_ENV: 'staging' })
    .find((i) => i.key === 'stripe')!.note ?? '';
  assert.match(note, /fuera de producción/);
  assert.ok(!note.includes('secreto123'));
});

test('P2: nadie lee la clave de Stripe sin pasar por la guarda', () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
  const guarded = 'const key = paymentsReady() ? process.env.STRIPE_SECRET_KEY : undefined;';
  const uses: string[] = [];
  for (const f of files('src')) {
    if (f.endsWith('integrations.ts')) continue;
    const src = readFileSync(f, 'utf8');
    for (const l of src.split('\n')) if (/env(\.|\[['"])STRIPE_SECRET_KEY/.test(l)) { assert.equal(l.trim(), guarded, f); uses.push(f); }
    uses.push(...(src.match(/= stripeSecretKey\(/g) ?? []).map(() => f));
  }
  assert.equal(uses.length, 4, `usos de la clave: ${uses.join(', ')}. Si añades uno, pásalo por la guarda y súbelo aquí`);
});
