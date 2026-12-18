import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** TGA A.7 «Hoy» por secciones y A.3 exportar «Mis atletas» (preview con datos ficticios y la lógica real). */
async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /rechazar opcionales/i });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}
async function noSeriousA11y(page: Page) {
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
}

test.describe('Hoy por secciones (desktop y móvil)', () => {
  test('seis secciones en orden, con contadores, y cada fila con todos sus datos y una sola acción', async ({ page }) => {
    await open(page, '/preview/agent-home');
    const chips = page.getByRole('navigation', { name: 'Secciones de hoy' }).locator('[data-chip]');
    await expect(chips).toHaveText([/^Urgente\d+$/, /^Vencido\d+$/, /^Para hoy\d+$/, /^Próximo\d+$/, /^Esperando a otros\d+$/, /^Completado recientemente\d+$/]);
    for (const id of ['urgent', 'overdue', 'today', 'upcoming', 'waiting']) {
      await expect(page.locator(`#hoy section[data-section="${id}"]`)).toBeVisible();
    }
    const rows = page.locator('#hoy li[data-kind]');
    const n = await rows.count();
    expect(n).toBeGreaterThan(8);
    for (let i = 0; i < n; i++) {
      const r = rows.nth(i);
      await expect(r.locator('a, button')).toHaveCount(1);
      await expect(r.locator('[data-what]')).not.toBeEmpty();
      await expect(r.locator('[data-athlete]')).not.toBeEmpty();
      await expect(r.locator('[data-owner]')).toContainText('Responsable:');
      await expect(r.locator('[data-due]')).not.toBeEmpty();
      if ((await r.getAttribute('data-section')) !== 'done') await expect(r.locator('[data-priority]')).toHaveCount(1);
    }
    // «Esperando a otros» dice a quién le toca.
    const waiting = page.locator('#hoy li[data-section="waiting"]');
    expect(await waiting.count()).toBeGreaterThan(0);
    await expect(waiting.first().locator('[data-waiting]')).toContainText('Le toca a:');
    // Urgente va primero y empieza por la oferta que caduca.
    await expect(page.locator('#hoy li[data-kind]').first()).toHaveAttribute('data-section', 'urgent');
    // Completado recientemente: plegado, se abre con un clic.
    const done = page.locator('#hoy-done');
    await done.locator('summary').click();
    await expect(done.locator('li[data-section="done"]').first()).toBeVisible();
  });

  test('sin desbordar y sin errores graves de accesibilidad', async ({ page }) => {
    await open(page, '/preview/agent-home');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);
    await noSeriousA11y(page);
  });

  test('estados vacío, parcial y error siguen funcionando', async ({ page }) => {
    await open(page, '/preview/agent-home-empty');
    await expect(page.getByText('Tu cartera está vacía')).toBeVisible();
    await open(page, '/preview/agent-home-partial');
    await expect(page.locator('#hoy')).toBeVisible();
    await open(page, '/preview/agent-home-error');
    await expect(page.getByRole('alert').filter({ hasText: 'No hemos podido cargar tu inicio' })).toBeVisible();
  });
});

test.describe('Exportar Mis atletas (desktop y móvil)', () => {
  test('botón «Exportar» con los filtros actuales, generado en el servidor', async ({ page }) => {
    await open(page, '/preview/portfolio');
    const btn = page.getByTestId('crm-export');
    await expect(btn).toBeVisible();
    await expect(btn).toHaveText(/Exportar/);
    expect(await btn.getAttribute('href')).toBe('/api/agency/portfolio/export');
    await page.getByRole('button', { name: /Necesitan atención/ }).click();
    await page.getByRole('searchbox', { name: 'Buscar atleta' }).fill('Marcos');
    await expect.poll(async () => btn.getAttribute('href')).toBe('/api/agency/portfolio/export?view=attention&q=Marcos');
    await noSeriousA11y(page);
  });

  test('la exportación exige sesión de agente (nada sale sin autenticar)', async ({ request }) => {
    const res = await request.get('/api/agency/portfolio/export', { maxRedirects: 0 });
    expect(res.status()).toBe(401);
    expect(res.headers()['content-type'] ?? '').not.toContain('text/csv');
  });

  test('cartera vacía: sin botón de exportar y sin errores de accesibilidad', async ({ page }) => {
    await open(page, '/preview/portfolio-empty');
    await expect(page.getByTestId('crm-export')).toHaveCount(0);
    await noSeriousA11y(page);
  });
});
