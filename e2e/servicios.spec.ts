import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Servicios y conexiones: cabeceras de seguridad, CSP sin violaciones, /api/health sin secretos,
 * callback de auth con enlaces caducados, protección de rutas y tarjeta «Estado de servicios» (preview).
 * Sin llamadas reales a Stripe, Resend, Anthropic ni College Scorecard: en CI no hay claves.
 */
async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /rechazar opcionales/i });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}
const axeSerious = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id);

test.describe('Servicios y conexiones', () => {
  test('cabeceras de seguridad y CSP endurecida en la portada', async ({ request }) => {
    const res = await request.get('/');
    const h = res.headers();
    const csp = h['content-security-policy'] ?? '';
    for (const d of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "script-src-attr 'none'", 'form-action \'self\' https://checkout.stripe.com https://billing.stripe.com']) {
      expect(csp, d).toContain(d);
    }
    expect(h['strict-transport-security']).toContain('max-age=');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-powered-by']).toBeUndefined();
    expect(h['x-request-id']).toMatch(/^[A-Za-z0-9-]{8,64}$/);
  });

  test('sin violaciones de CSP en las páginas de acceso, precios y portada', async ({ page }) => {
    const violations: string[] = [];
    page.on('console', (m) => { if (/Content Security Policy|Refused to (execute|load|apply)/i.test(m.text())) violations.push(m.text()); });
    for (const path of ['/', '/login', '/signup', '/forgot-password', '/precios', '/preview/servicios-estado']) await open(page, path);
    expect(violations).toEqual([]);
  });

  test('/api/health responde sin secretos ni detalle de integraciones para quien no es admin', async ({ request }) => {
    for (const path of ['/api/health', '/api/health?detalle=1']) {
      const res = await request.get(path);
      expect([200, 503]).toContain(res.status());
      expect(res.headers()['cache-control']).toContain('no-store');
      const body = await res.json();
      expect(['ok', 'degraded']).toContain(body.status);
      expect(body.integrations).toBeUndefined();
      expect(JSON.stringify(body)).not.toMatch(/sk_|whsec_|re_[A-Za-z0-9]{6}|sb_secret|ci-placeholder/);
    }
  });

  test('enlace del correo sin código, caducado o abierto en otro navegador → explicación en la entrada', async ({ page }) => {
    await page.goto('/auth/callback');
    await expect(page).toHaveURL(/\/login\?error=link$/);
    await expect(page.getByTestId('login-notice')).toContainText('no es válido o ya se usó');

    await page.goto('/auth/callback?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    await expect(page).toHaveURL(/\/login\?error=link_expired$/);
    await expect(page.getByTestId('login-notice')).toContainText('ha caducado');

    await page.goto('/login?error=other_device');
    await expect(page.getByTestId('login-notice')).toContainText('mismo navegador');
    await page.goto('/login?error=<script>');
    await expect(page.getByTestId('login-notice')).toHaveCount(0);
  });

  test('el callback no permite redirecciones a otros dominios', async ({ request }) => {
    const res = await request.get('/auth/callback?next=//evil.example', { maxRedirects: 0 });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.headers()['location'] ?? '').not.toContain('evil.example');
  });

  test('rutas privadas sin sesión → entrar, conservando a dónde iba', async ({ page }) => {
    await page.goto('/app/pipeline?vista=tabla');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fpipeline%3Fvista%3Dtabla$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/onboarding');
    await expect(page).toHaveURL(/\/login\?next=%2Fonboarding$/);
  });

  test('APIs sin sesión o sin configuración fallan con elegancia (nunca 500)', async ({ request }) => {
    const ai = await request.post('/api/gala-ia', { data: { messages: [{ role: 'user', content: 'hola' }] } });
    expect(ai.status()).toBe(401);
    // Sin STRIPE_WEBHOOK_SECRET (CI): 503 para que Stripe reintente cuando se configure.
    const wh = await request.post('/api/stripe/webhook', { data: '{}', headers: { 'stripe-signature': 't=1,v1=00' } });
    expect([400, 503]).toContain(wh.status());
  });

  test('vuelta del pago con error o cancelado: aviso claro en precios', async ({ page }) => {
    await open(page, '/precios?pago=error');
    await expect(page.getByTestId('payment-notice')).toContainText('No se ha cobrado nada');
    await open(page, '/precios?pago=cancelado');
    await expect(page.getByTestId('payment-notice')).toContainText('Has cancelado el pago');
    await open(page, '/precios?pago=otro');
    await expect(page.getByTestId('payment-notice')).toHaveCount(0);
  });

  test('Operaciones Gala · «Estado de servicios»: qué falta, sin valores, accesible', async ({ page }) => {
    await open(page, '/preview/servicios-estado');
    const card = page.getByTestId('service-status');
    await expect(card.getByRole('heading', { name: 'Estado de servicios' })).toBeVisible();
    await expect(card).toContainText('sin configurar');
    await expect(page.getByTestId('service-stripe')).toContainText('Falta');
    await expect(page.getByTestId('service-stripe')).toContainText('STRIPE_SECRET_KEY');
    await expect(page.getByTestId('service-email')).toContainText('RESEND_API_KEY');
    await expect(page.getByTestId('service-email')).toContainText('solo entrega a la dueña');
    await expect(page.getByTestId('service-supabase')).toContainText('Configurado');
    await expect(page.getByTestId('service-captcha')).toContainText('Opcional');
    // Nunca valores: ni siquiera los ficticios del probador.
    await expect(card).not.toContainText('ejemplo.supabase.co');
    expect(await axeSerious(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

    await open(page, '/preview/servicios-estado-completo');
    await expect(page.getByTestId('service-status')).toContainText('Todo conectado');
    await expect(page.getByTestId('service-stripe')).toContainText('Modo de prueba');
    expect(await axeSerious(page)).toEqual([]);
  });
});
