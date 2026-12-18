import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { consentIpSalt } from './consent-salt.ts';
import { healthHttpStatus } from './observability/health.ts';

/** Servicios sin configurar (revisión funcional de diciembre de 2026): fallan a la vista y sin gastar ni exponer nada. */
const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), 'utf8');

test('sal de la IP: la propia, o derivada de la clave secreta; nunca una sal pública', () => {
  assert.equal(consentIpSalt({ CONSENT_IP_SALT: ' propia ' }), 'propia');
  const derived = consentIpSalt({ SUPABASE_SECRET_KEY: 'sb_secret_de_prueba' });
  assert.match(derived ?? '', /^[0-9a-f]{64}$/);
  assert.equal(derived, consentIpSalt({ SUPABASE_SECRET_KEY: 'sb_secret_de_prueba' }), 'estable entre llamadas');
  assert.notEqual(derived, consentIpSalt({ SUPABASE_SECRET_KEY: 'otra' }));
  assert.ok(!derived!.includes('sb_secret'), 'no contiene la clave');
  assert.equal(consentIpSalt({}), null);
  assert.equal(consentIpSalt({ CONSENT_IP_SALT: '  ' }), null);
  const waitlist = read('src', 'app', 'actions', 'waitlist.ts');
  // Workers prohíbe generar aleatorios al cargar el módulo; y una sal de proceso debilita el límite, así que avisa.
  assert.doesNotMatch(waitlist, /^(const|let|var)\s+\w+\s*=\s*randomBytes/m, 'aleatorio al cargar el módulo');
  assert.match(waitlist, /warnNotConfigured\('consent_ip_salt'/, 'la sal de proceso no deja aviso');
  for (const f of ['src/app/actions/consent.ts', 'src/app/actions/waitlist.ts']) {
    assert.doesNotMatch(read(f), /CONSENT_IP_SALT\s*\?\?/, `${f} vuelve a usar una sal por defecto`);
  }
});

test('/api/health: sin base de datos configurada no dice «ok»', () => {
  assert.equal(healthHttpStatus('ok'), 200);
  assert.equal(healthHttpStatus('down'), 503);
  assert.equal(healthHttpStatus('not_configured'), 503);
  assert.match(read('src', 'app', 'api', 'health', 'route.ts'), /healthHttpStatus\(db\)/);
});

test('Gala IA: la búsqueda sin clave de Anthropic avisa antes de gastar la cuota del usuario', () => {
  const src = read('src', 'app', 'api', 'gala-ia', 'route.ts');
  const keyCheck = src.indexOf("parsed.data.mode === 'search' && !process.env.ANTHROPIC_API_KEY");
  assert.ok(keyCheck > 0, 'no se encuentra la comprobación de la clave');
  assert.ok(keyCheck < src.indexOf("rpc('consume_ai_request')"), 'la cuota se gasta antes de comprobar la clave');
});
