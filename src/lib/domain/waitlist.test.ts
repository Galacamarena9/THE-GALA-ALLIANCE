import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ATHLETE_BAND_LABEL, EMAIL_STATUS_LABEL, WAITLIST_EMAIL_COPY, WAITLIST_SPORT_LABEL, WAITLIST_STATUS_LABEL,
  analyticsAllowed, confirmedLeadsCsv, isWaitlistToken, parseWaitlistForm, waitlistConfirmationEmail, waitlistCounts,
  type WaitlistLeadRow,
} from './waitlist.ts';
import { AGENCY_GUIDE_PHASES, NCAA_WINDOW_RULES, agencyGuideStrings } from '../../content/agency-guide.ts';
import { CASE_PHASES } from './agency-cases.ts';
import { EN } from '../i18n/en.ts';

const form = (o: Record<string, string | string[]>) => ({
  get: (k: string) => (Array.isArray(o[k]) ? (o[k] as string[])[0] : o[k]) ?? null,
  getAll: (k: string) => (Array.isArray(o[k]) ? o[k] : o[k] != null ? [o[k]] : []) as unknown[],
});
const ok = { full_name: 'Ana Pérez', email: ' Ana@Agencia.EU ', agency: 'Agencia Ejemplo', country: 'ES', athletes: '6-15', sports: ['basketball', 'tennis', 'tennis'], consent: 'yes' };

test('token: 64 hex en minúscula; nada más vale', () => {
  assert.equal(isWaitlistToken('a'.repeat(64)), true);
  for (const t of ['A'.repeat(64), 'a'.repeat(63), `${'a'.repeat(63)}g`, '', null, undefined, 42, `${'a'.repeat(64)} `]) assert.equal(isWaitlistToken(t), false, String(t));
});

test('validación: normaliza el email, deduplica deportes y exige todos los campos', () => {
  const r = parseWaitlistForm(form(ok));
  assert.equal(r.bot, false);
  assert.ok(r.data);
  assert.equal(r.data!.email, 'ana@agencia.eu');
  assert.deepEqual(r.data!.sports, ['basketball', 'tennis']);
  const bad = parseWaitlistForm(form({ ...ok, email: 'no-es-email', country: 'España', athletes: '1000', sports: ['golf'] }));
  assert.deepEqual(Object.keys(bad.fieldErrors ?? {}).sort(), ['athletes', 'country', 'email', 'sports']);
  assert.ok(parseWaitlistForm(form({ ...ok, sports: [] })).fieldErrors?.sports);
});

test('consentimiento obligatorio: sin la casilla marcada no hay alta', () => {
  const { consent: _c, ...noConsent } = ok;
  assert.ok(parseWaitlistForm(form(noConsent)).fieldErrors?.consent);
  assert.ok(parseWaitlistForm(form({ ...ok, consent: 'on' })).fieldErrors?.consent, 'solo el valor explícito');
});

test('honeypot relleno = bot (se descarta sin guardar)', () => {
  assert.deepEqual(parseWaitlistForm(form({ ...ok, website: 'http://spam.test' })), { bot: true });
  assert.equal(parseWaitlistForm(form({ ...ok, website: '' })).bot, false);
});

test('correo: enlace de confirmación y de baja, List-Unsubscribe de un clic, HTML escapado y en el idioma del lead', () => {
  const m = waitlistConfirmationEmail({ siteUrl: 'https://app.test', name: '<b>Ana</b>', locale: 'es', confirmToken: 'c'.repeat(64), unsubscribeToken: 'u'.repeat(64) });
  assert.equal(m.links.confirm, `https://app.test/lista-de-espera/confirmar?token=${'c'.repeat(64)}`);
  assert.equal(m.links.unsubscribe, `https://app.test/baja?token=${'u'.repeat(64)}`);
  assert.equal(m.headers['List-Unsubscribe'], `<https://app.test/api/lista-de-espera/baja?token=${'u'.repeat(64)}>`);
  assert.equal(m.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.ok(m.html.includes(m.links.unsubscribe) && m.text.includes(m.links.unsubscribe));
  assert.ok(!m.html.includes('<b>Ana</b>') && m.html.includes('&lt;b&gt;'));
  assert.match(m.text, /48 horas/);
  const en = waitlistConfirmationEmail({ siteUrl: 'https://app.test', name: 'Ana', locale: 'en', confirmToken: 'c'.repeat(64), unsubscribeToken: 'u'.repeat(64) });
  assert.match(en.subject, /Confirm/);
  assert.deepEqual(Object.keys(WAITLIST_EMAIL_COPY.en).sort(), Object.keys(WAITLIST_EMAIL_COPY.es).sort());
});

const row = (o: Partial<WaitlistLeadRow>): WaitlistLeadRow => ({
  id: 'x', status: 'confirmed', email: 'a@b.eu', full_name: 'Ana', agency_name: 'Ag', country: 'ES', athletes_band: '1-5', sports: ['tennis'],
  locale: 'es', email_status: 'sent', consent_version: 'v1', consented_at: '2026-11-01', confirmed_at: '2026-11-02', created_at: '2026-11-01', confirmation_send_count: 1, ...o,
});

test('CSV: solo confirmados, sin inyección de fórmulas y con comillas escapadas', () => {
  const csv = confirmedLeadsCsv([row({ agency_name: '=HYPERLINK("x")' }), row({ status: 'pending', email: 'p@b.eu' }), row({ full_name: 'Pérez, "Ana"' })]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.ok(!csv.includes('p@b.eu'));
  assert.ok(lines[1].includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(lines[2].startsWith('"Pérez, ""Ana"""'));
});

test('contadores por estado; «email pendiente» = pendientes sin envío confirmado', () => {
  assert.deepEqual(waitlistCounts([row({}), row({ status: 'pending', email_status: 'not_configured' }), row({ status: 'pending', email_status: 'sent' }), row({ status: 'unsubscribed' })]),
    { pending: 2, confirmed: 1, unsubscribed: 1, emailPending: 1 });
});

test('analítica solo con consentimiento de la cookie (y de la versión vigente)', () => {
  const c = (v: object) => encodeURIComponent(JSON.stringify(v));
  assert.equal(analyticsAllowed(c({ analytics: true, version: '2026-11' }), '2026-11'), true);
  assert.equal(analyticsAllowed(c({ analytics: false, version: '2026-11' }), '2026-11'), false);
  assert.equal(analyticsAllowed(c({ analytics: true, version: 'old' }), '2026-11'), false);
  assert.equal(analyticsAllowed(undefined, '2026-11'), false);
  assert.equal(analyticsAllowed('%%%', '2026-11'), false);
});

test('guía para agencias: las 5 fases de CASE_PHASES, ventana NCAA del código y fuentes oficiales https', () => {
  assert.deepEqual(AGENCY_GUIDE_PHASES.map((p) => p.title), CASE_PHASES.map((p) => p.label));
  assert.ok(NCAA_WINDOW_RULES.some((r) => r.includes('15 de junio')));
  for (const p of AGENCY_GUIDE_PHASES) {
    assert.ok(p.doing.length && p.prepare.length, p.id);
    for (const s of p.sources) assert.match(s.url, /^https:\/\//);
  }
  // Sin cifras de mercado ni porcentajes inventados.
  assert.ok(!agencyGuideStrings().some((s) => /%|\b\d{2,}\s?(agencias|atletas|€|\$)/.test(s)));
});

test('embudo traducido: cada texto marcado, de la guía y de las etiquetas tiene inglés', () => {
  const files = [
    'src/components/waitlist/WaitlistForm.tsx', 'src/components/waitlist/AgencyGuideView.tsx', 'src/app/lista-de-espera/page.tsx',
    'src/app/lista-de-espera/confirmar/page.tsx', 'src/app/baja/page.tsx', 'src/app/guia-agencias/page.tsx', 'src/app/actions/waitlist.ts',
    'src/app/app/admin/lista-de-espera/WaitlistAdminView.tsx', 'src/app/para/[slug]/page.tsx',
  ];
  const missing: string[] = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/tx\('((?:[^'\\]|\\.)*)'\)/g)) if (!(m[1] in EN)) missing.push(`${f}: ${m[1]}`);
    // Mensajes en objetos (estado → texto) que se traducen con tx() en tiempo de ejecución.
    for (const m of src.matchAll(/(?:text|invalid|expired|used|sent|not_configured|failed|too_soon|nothing_to_send): '([^']+\.)'/g)) if (!(m[1] in EN)) missing.push(`${f}: ${m[1]}`);
  }
  for (const v of [...agencyGuideStrings(), ...Object.values(ATHLETE_BAND_LABEL), ...Object.values(WAITLIST_SPORT_LABEL), ...Object.values(WAITLIST_STATUS_LABEL), ...Object.values(EMAIL_STATUS_LABEL)]) {
    if (!(v in EN)) missing.push(v);
  }
  // Errores de validación (se traducen con tx() en la acción).
  const all = parseWaitlistForm(form({ email: 'x', country: 'x', athletes: 'x' }));
  for (const v of Object.values(all.fieldErrors ?? {})) if (!(v in EN)) missing.push(v);
  assert.deepEqual([...new Set(missing)], []);
});
