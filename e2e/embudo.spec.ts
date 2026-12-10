import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Embudo de lanzamiento: lista de espera de agencias con doble opt-in, guía y baja de un clic (sin cuentas reales). */
async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /rechazar opcionales/i });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}
const axeSerious = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id);
const TOKEN = 'a'.repeat(64);

test.describe('Lista de espera de agencias', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'escritorio'));

  test('formulario: campos del piloto, casilla NO premarcada con enlace a privacidad, uso del email y honeypot oculto', async ({ page }) => {
    await open(page, '/lista-de-espera');
    await expect(page.getByRole('heading', { name: 'Lista de espera para agencias', level: 1 })).toBeVisible();
    const form = page.getByTestId('waitlist-form');
    for (const l of ['Nombre y apellidos', 'Email profesional', 'Agencia', 'País', 'Atletas que lleváis (aproximado)']) await expect(form.getByLabel(l, { exact: true })).toBeVisible();
    for (const s of ['Baloncesto', 'Fútbol', 'Tenis']) await expect(form.getByLabel(s)).toBeVisible();
    const consent = page.getByTestId('waitlist-consent');
    await expect(consent).not.toBeChecked();
    await expect(consent).toHaveAttribute('required', '');
    await expect(form.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute('href', '/legal/privacidad');
    await expect(form).toContainText('Para qué usamos tu email');
    await expect(form).toContainText('art. 6.1.a RGPD');
    // Honeypot: existe pero no se ve ni se alcanza con el tabulador.
    const trap = form.locator('input[name="website"]');
    await expect(trap).toHaveCount(1);
    await expect(trap).not.toBeInViewport();
    await expect(trap).toHaveAttribute('tabindex', '-1');
    expect(await axeSerious(page)).toEqual([]);
  });

  test('consentimiento obligatorio: sin la casilla el formulario no se envía', async ({ page }) => {
    await open(page, '/lista-de-espera');
    const form = page.getByTestId('waitlist-form');
    await form.getByLabel('Nombre y apellidos', { exact: true }).fill('Ana Prueba');
    await form.getByLabel('Email profesional').fill('ana@agencia.test');
    await form.getByLabel('Agencia', { exact: true }).fill('Agencia de prueba');
    await form.getByLabel('País').selectOption('ES');
    await form.getByLabel('Atletas que lleváis (aproximado)').selectOption('6-15');
    await form.getByLabel('Baloncesto').check();
    await form.getByRole('button', { name: 'Apuntar a mi agencia' }).click();
    expect(await page.getByTestId('waitlist-consent').evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
    await expect(page.getByTestId('waitlist-done')).toHaveCount(0);
    await expect(form).toBeVisible();
  });

  // En CI el backend es un marcador que no responde: el guardado falla siempre, que es justo lo que se prueba aquí.
  async function fillWaitlist(page: Page) {
    const form = page.getByTestId('waitlist-form');
    await form.getByLabel('Nombre y apellidos', { exact: true }).fill('Ana Prueba');
    await form.getByLabel('Email profesional').fill('ana@example.com');
    await form.getByLabel('Agencia', { exact: true }).fill('Agencia de prueba');
    await form.getByLabel('País').selectOption('ES');
    await form.getByLabel('Atletas que lleváis (aproximado)').selectOption('6-15');
    await form.getByLabel('Baloncesto').check();
    await page.getByTestId('waitlist-consent').check();
    return form;
  }

  test('si no se puede guardar, avisa y conserva lo escrito para reintentar', async ({ page }) => {
    await open(page, '/lista-de-espera');
    const form = await fillWaitlist(page);
    await form.getByRole('button', { name: 'Apuntar a mi agencia' }).click();
    await expect(form.getByText('No se ha podido guardar ahora')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('waitlist-done')).toHaveCount(0);
    await expect(form.getByLabel('Nombre y apellidos', { exact: true })).toHaveValue('Ana Prueba');
    await expect(form.getByLabel('Email profesional')).toHaveValue('ana@example.com');
    await expect(form.getByLabel('Agencia', { exact: true })).toHaveValue('Agencia de prueba');
    await expect(form.getByLabel('País')).toHaveValue('ES');
    await expect(form.getByLabel('Atletas que lleváis (aproximado)')).toHaveValue('6-15');
    await expect(form.getByLabel('Baloncesto')).toBeChecked();
    await expect(page.getByTestId('waitlist-consent')).toBeChecked();
  });

  test('mientras se envía, el botón dice «Enviando…» y no deja enviar dos veces', async ({ page }) => {
    await open(page, '/lista-de-espera');
    const form = await fillWaitlist(page);
    // Retrasa la respuesta del servidor para poder ver el estado de envío.
    await page.route('**/lista-de-espera', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await new Promise((r) => setTimeout(r, 2_000));
      await route.continue();
    });
    await form.getByRole('button', { name: 'Apuntar a mi agencia' }).click();
    const sending = form.getByRole('button', { name: 'Enviando…' });
    await expect(sending).toBeVisible();
    await expect(sending).toBeDisabled();
    await expect(form.getByText('No se ha podido guardar ahora')).toBeVisible({ timeout: 20_000 });
    await expect(form.getByRole('button', { name: 'Apuntar a mi agencia' })).toBeEnabled();
  });

  test('/para/agentes incluye la sección de lista de espera', async ({ page }) => {
    await open(page, '/para/agentes');
    const s = page.getByTestId('agents-waitlist');
    await expect(s).toBeVisible();
    await expect(s.getByTestId('waitlist-form')).toBeVisible();
    await expect(s.getByTestId('waitlist-consent')).not.toBeChecked();
  });

  test('confirmar con token inválido: explica y no confirma; abrir el enlace nunca confirma solo', async ({ page }) => {
    for (const q of ['', '?token=no-es-un-token', `?token=${TOKEN}`]) {
      await open(page, `/lista-de-espera/confirmar${q}`);
      await expect(page.getByTestId('waitlist-confirm')).toHaveAttribute('data-state', 'invalid');
      await expect(page.getByText('Este enlace no es válido')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Confirmar mi email' })).toHaveCount(0);
    }
    await open(page, '/lista-de-espera/confirmar?estado=expired');
    await expect(page.getByText('Este enlace ha caducado (dura 48 horas)')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
  });

  test('baja de un clic sin sesión: botón por POST, enlace inválido explicado y List-Unsubscribe por POST', async ({ page, request }) => {
    await open(page, '/baja');
    await expect(page.getByTestId('unsubscribe')).toHaveAttribute('data-state', 'invalid');
    await open(page, `/baja?token=${TOKEN}`);
    await expect(page.getByRole('button', { name: 'Darme de baja' })).toBeVisible();
    await expect(page.locator('form input[name="token"]')).toHaveValue(TOKEN);
    expect(await axeSerious(page)).toEqual([]);
    await open(page, '/baja?estado=unsubscribed');
    await expect(page.getByRole('status')).toContainText('Hemos borrado tus datos');
    expect((await request.post('/api/lista-de-espera/baja?token=x')).status()).toBe(400);
    const r = await request.get(`/api/lista-de-espera/baja?token=${TOKEN}`, { maxRedirects: 0 });
    expect(r.status()).toBe(303);
    expect(r.headers().location).toContain(`/baja?token=${TOKEN}`);
  });

  test('la guía solo se abre con acceso confirmado; enlaces con token fuera de buscadores', async ({ page, request }) => {
    await open(page, '/guia-agencias');
    await expect(page.getByTestId('agency-guide-locked')).toBeVisible();
    await expect(page.getByTestId('agency-guide')).toHaveCount(0);
    await open(page, `/guia-agencias?token=${TOKEN}`);
    await expect(page.getByTestId('agency-guide-locked')).toBeVisible();
    const robots = await (await request.get('/robots.txt')).text();
    for (const p of ['/baja', '/guia-agencias', '/lista-de-espera/confirmar']) expect(robots).toContain(p);
  });

  test('guía (preview): 5 fases, ventana NCAA marcada para revisar, checklist, imprimible y accesible', async ({ page }) => {
    await open(page, '/preview/embudo/guia');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('5 fases');
    await expect(page.locator('[data-phase]')).toHaveCount(5);
    await expect(page.getByTestId('ncaa-window')).toContainText('15 de junio');
    await expect(page.getByTestId('ncaa-window')).toContainText('Pendiente de revisar');
    await expect(page.getByRole('button', { name: 'Imprimir o guardar en PDF' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Checklist de documentos' })).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
  });

  test('panel (preview): contadores por estado, exportar confirmados y reenviar solo a pendientes', async ({ page }) => {
    await open(page, '/preview/embudo/admin');
    await expect(page.getByLabel('Resumen de la lista de espera')).toContainText('Confirmados1');
    await expect(page.getByText('El envío de correo no está configurado')).toBeVisible();
    await expect(page.locator('tr[data-lead="pending"]').getByRole('button', { name: 'Reenviar confirmación' })).toBeVisible();
    await expect(page.locator('tr[data-lead="confirmed"] button')).toHaveCount(0);
    await expect(page.locator('tr[data-lead="unsubscribed"]')).toContainText('(borrado tras la baja)');
    expect(await axeSerious(page)).toEqual([]);
  });
});

test.describe('Lista de espera en inglés', () => {
  test.use({ locale: 'en-US' });
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'escritorio'));
  test('formulario y guía bloqueada en inglés', async ({ page }) => {
    await page.goto('/lista-de-espera', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Waitlist for agencies', level: 1 })).toBeVisible();
    await expect(page.getByTestId('waitlist-form')).toContainText('What we use your email for');
    await expect(page.getByRole('button', { name: 'Sign up my agency' })).toBeVisible();
    await page.goto('/guia-agencias', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('agency-guide-locked')).toContainText('This guide is for agencies on the waitlist');
  });
});
