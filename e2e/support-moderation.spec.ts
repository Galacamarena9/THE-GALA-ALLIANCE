import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** §9 Soporte y §1 cola de moderación única (preview con datos ficticios), escritorio y móvil. */
async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /rechazar opcionales/i });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}
const axeSerious = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id);
const noHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

test.describe('Ayuda (persona usuaria)', () => {
  test('ruta clara a soporte humano, nuevo ticket con tema y prioridad, estado e historial', async ({ page }) => {
    await open(page, '/preview/soporte');
    await expect(page.getByRole('heading', { name: '¿En qué te ayudamos?', level: 1 })).toBeVisible();
    await expect(page.getByText('Te responde una persona')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Cómo protegemos a los menores' })).toHaveAttribute('href', '/seguridad');
    const topic = page.getByLabel('Tema');
    for (const t of ['Mi cuenta', 'Pagos y facturas', 'Verificación', 'Uso de la plataforma', 'Ayuda para empezar (agencias)', 'Otro']) {
      await expect(topic.locator('option', { hasText: t })).toHaveCount(1);
    }
    await expect(page.getByLabel('Prioridad').locator('option')).toHaveText(['Baja', 'Normal', 'Alta']);
    const tickets = page.getByRole('list', { name: 'Tus tickets' }).locator(':scope > li');
    await expect(tickets).toHaveCount(3);
    const waiting = page.locator('li[data-ticket="waiting_user"]');
    await expect(waiting).toContainText('Te hemos respondido');
    await expect(waiting).toContainText('Equipo de Gala');
    await expect(waiting.getByRole('button', { name: 'Responder' })).toBeVisible();
    // Un ticket cerrado no admite respuesta; se ven los mensajes de ambos lados.
    const closed = page.locator('li[data-ticket="closed"]');
    await expect(closed).toContainText('Tú');
    await expect(closed.getByRole('button', { name: 'Responder' })).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Nota interna');
    await noHorizontalScroll(page);
    expect(await axeSerious(page)).toEqual([]);
  });

  test('estados vacío y de error', async ({ page }) => {
    await open(page, '/preview/soporte-vacio');
    await expect(page.getByText('Aún no tienes tickets')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await open(page, '/preview/soporte-error');
    await expect(page.getByText('No hemos podido cargar tus tickets')).toBeVisible();
  });

  test.describe('en inglés', () => {
    test.use({ locale: 'en-US' });
    test('la ayuda se lee en inglés', async ({ page }) => {
      await open(page, '/preview/soporte');
      await expect(page.getByRole('heading', { name: 'How can we help?', level: 1 })).toBeVisible();
      await expect(page.getByLabel('Topic').locator('option', { hasText: 'Help getting started (agencies)' })).toHaveCount(1);
    });
  });
});

test.describe('Cola de soporte (equipo)', () => {
  test('filtros, orden por escalado/prioridad, notas internas marcadas y acciones', async ({ page }) => {
    await open(page, '/preview/admin-soporte');
    await expect(page.getByRole('heading', { name: 'Soporte', level: 1 })).toBeVisible();
    for (const f of ['Estado', 'Tema', 'Prioridad']) await expect(page.getByRole('form', { name: 'Filtrar tickets' }).getByLabel(f)).toBeVisible();
    const items = page.getByRole('list', { name: 'Tickets' }).locator(':scope > li');
    await expect(items).toHaveCount(4);
    // Primero lo escalado, luego urgente, …; lo que espera a la persona, al final.
    await expect(items.nth(0)).toHaveAttribute('data-escalated', '1');
    await expect(items.nth(1)).toHaveAttribute('data-priority', 'urgent');
    await expect(items.nth(3)).toHaveAttribute('data-status', 'waiting_user');
    await expect(items.nth(0)).toContainText('Nota interna (no la ve la persona)');
    await expect(items.nth(1).getByRole('radio', { name: 'Respuesta a la persona' })).toBeVisible();
    await expect(items.nth(1).getByRole('radio', { name: 'Nota interna' })).toBeChecked();
    await expect(items.nth(1).getByText('Escalar')).toBeVisible();
    await expect(items.nth(0).getByText('Escalar', { exact: true })).toHaveCount(0);
    await noHorizontalScroll(page);
    expect(await axeSerious(page)).toEqual([]);
  });

  test('vacío', async ({ page }) => {
    await open(page, '/preview/admin-soporte-vacio');
    await expect(page.getByText('No hay tickets con estos filtros')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
  });
});

test.describe('Cola de moderación única', () => {
  test('menores primero, gravedad, evidencia, decisión e historial', async ({ page }) => {
    await open(page, '/preview/admin-moderacion');
    await expect(page.getByRole('heading', { name: 'Moderación', level: 1 })).toBeVisible();
    const items = page.getByRole('list', { name: 'Denuncias' }).locator(':scope > li');
    await expect(items).toHaveCount(5);  // pendientes por defecto
    await expect(items.nth(0)).toHaveAttribute('data-minor', '1');
    await expect(items.nth(0)).toContainText('Menor');
    await expect(items.nth(0)).toHaveAttribute('data-severity', 'critical');
    for (let i = 1; i < 5; i++) await expect(items.nth(i)).toHaveAttribute('data-minor', '0');
    await expect(items.nth(1)).toHaveAttribute('data-severity', 'high');
    // Tipos del addendum y evidencia visible.
    await expect(page.getByRole('list', { name: 'Denuncias' })).toContainText('Cifras de beca engañosas');
    await expect(page.getByRole('list', { name: 'Denuncias' })).toContainText('Organización fraudulenta');
    await expect(page.getByRole('list', { name: 'Denuncias' })).toContainText('Perfil falso');
    const scholarship = items.filter({ hasText: 'Cifras de beca engañosas' });
    await expect(scholarship).toContainText('3 denuncias sobre lo mismo');
    await expect(scholarship).toContainText('Captura de la web oficial');
    await scholarship.getByText(/Historial/).click();
    await expect(scholarship).toContainText('En revisión');
    // Decidir exige motivo.
    await expect(items.nth(0).getByLabel(/Motivo de la decisión/)).toHaveAttribute('minlength', '10');
    await expect(items.nth(0).getByRole('button', { name: 'Desestimar' })).toBeVisible();
    await noHorizontalScroll(page);
    expect(await axeSerious(page)).toEqual([]);
  });

  test('vacío y error', async ({ page }) => {
    await open(page, '/preview/admin-moderacion-vacio');
    await expect(page.getByText('Nada pendiente')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
    await open(page, '/preview/admin-moderacion-error');
    await expect(page.getByText('No hemos podido cargar la cola')).toBeVisible();
  });
});
