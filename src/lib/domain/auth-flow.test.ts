import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MSG, RateLimiter, authErrorMessage, callbackErrorKind, clientIp, loginNotice, postLoginPath } from './auth-flow.ts';

test('auth · límites de Supabase (429) y captcha dan un mensaje claro', () => {
  for (const a of ['signin', 'signup', 'reset', 'resend'] as const) {
    assert.equal(authErrorMessage(a, { status: 429 }), MSG.tooMany);
    assert.equal(authErrorMessage(a, { code: 'over_email_send_rate_limit', status: 429 }), MSG.tooMany);
    assert.equal(authErrorMessage(a, { code: 'captcha_failed', status: 400 }), MSG.captcha);
  }
});

test('auth · si el correo de confirmación no sale (SMTP de Supabase o Resend en pruebas) se dice, sin culpar a la persona', () => {
  assert.equal(authErrorMessage('signup', { status: 500, message: 'Error sending confirmation email' }), MSG.emailSend);
  assert.equal(authErrorMessage('signup', { code: 'email_address_not_authorized', status: 400 }), MSG.emailSend);
  assert.equal(authErrorMessage('reset', { status: 500, message: 'Error sending recovery email' }), MSG.emailSend);
  assert.equal(authErrorMessage('resend', { status: 500 }), MSG.emailSend);
});

test('auth · sin enumeración: cuenta existente o contraseña mala → mensaje genérico; reset/resend → como si fuera bien', () => {
  assert.equal(authErrorMessage('signup', { code: 'user_already_exists', status: 422 }), MSG.signupGeneric);
  assert.equal(authErrorMessage('signin', { code: 'invalid_credentials', status: 400 }), MSG.badCredentials);
  assert.equal(authErrorMessage('signin', { code: 'user_not_found', status: 400 }), MSG.badCredentials);
  assert.equal(authErrorMessage('reset', { code: 'user_not_found', status: 400 }), null);
  assert.equal(authErrorMessage('resend', { code: 'validation_failed', status: 400 }), null);
  // «Sin confirmar» solo lo dice Supabase con la contraseña correcta: se puede explicar.
  assert.equal(authErrorMessage('signin', { code: 'email_not_confirmed', status: 400 }), MSG.notConfirmed);
  assert.equal(authErrorMessage('signin', { status: 503 }), MSG.unavailable);
  assert.equal(authErrorMessage('signup', { code: 'signup_disabled', status: 422 }), MSG.signupClosed);
});

test('auth · destino tras entrar: next interno o portada por rol (admin → panel)', () => {
  assert.equal(postLoginPath(undefined, ['admin', 'agent']), '/app/admin');
  assert.equal(postLoginPath(undefined, ['athlete']), '/app');
  assert.equal(postLoginPath(null, []), '/app');
  assert.equal(postLoginPath('/app/pipeline?x=1', ['admin']), '/app/pipeline?x=1');
  assert.equal(postLoginPath('//evil.com', ['athlete']), '/app');
  assert.equal(postLoginPath('https://evil.com', ['admin']), '/app/admin');
});

test('auth · enlaces del correo: caducado, otro navegador o inválido', () => {
  assert.equal(callbackErrorKind('otp_expired', 'Email link is invalid or has expired'), 'link_expired');
  assert.equal(callbackErrorKind(null, 'invalid request: both auth code and code verifier should be non-empty'), 'other_device');
  assert.equal(callbackErrorKind('bad_code_verifier', null), 'other_device');
  assert.equal(callbackErrorKind('access_denied', null), 'link');
  for (const k of ['link', 'link_expired', 'other_device', 'session']) assert.ok(loginNotice(k));
  assert.equal(loginNotice('<script>'), null);
  assert.equal(loginNotice(undefined), null);
});

test('auth · límite de intentos con ventana deslizante', () => {
  const rl = new RateLimiter(3, 1000);
  assert.ok(rl.hit('a', 0)); assert.ok(rl.hit('a', 10)); assert.ok(rl.hit('a', 20));
  assert.equal(rl.hit('a', 30), false);
  assert.ok(rl.hit('b', 30), 'otra clave no se ve afectada');
  assert.ok(rl.hit('a', 1015), 'pasada la ventana vuelve a dejar');
  const small = new RateLimiter(1, 1000, 3);
  for (let i = 0; i < 10; i++) small.hit(`k${i}`, i);
  assert.ok(small.hit('nueva', 20), 'la memoria no crece sin límite');
});

test('auth · IP del cliente tras Cloudflare', () => {
  const h = (m: Record<string, string>) => (n: string) => m[n] ?? null;
  assert.equal(clientIp(h({ 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' })), '1.2.3.4');
  assert.equal(clientIp(h({ 'x-forwarded-for': '5.6.7.8, 10.0.0.1' })), '5.6.7.8');
  assert.equal(clientIp(h({})), 'unknown');
});
