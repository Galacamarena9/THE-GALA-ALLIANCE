import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Addendum §1/§3 · Panel global de la fundadora (preview con datos ficticios, escritorio y móvil). */
async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /rechazar opcionales/i });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}
const axeSerious = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id);
const noHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

test.describe('Panel global (Super Admin)', () => {
  test('plataforma: totales, roles, organizaciones, oportunidades, denuncias y filtros', async ({ page }) => {
    await open(page, '/preview/admin-global');
    await expect(page.getByRole('heading', { name: 'Panel global', level: 1 })).toBeVisible();
    await expect(page.getByText('Datos de ejemplo (probador)')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Plataforma' })).toHaveAttribute('aria-current', 'page');
    const summary = page.getByLabel('Resumen de la plataforma');
    for (const t of ['Usuarios', 'Activos en el periodo', 'Mensajes', 'Denuncias abiertas', 'Oportunidades activas', 'Oportunidades caducadas', 'Procesos abiertos']) {
      await expect(summary.getByText(t, { exact: true })).toBeVisible();
    }
    await expect(summary).toContainText('1 de seguridad infantil');
    await expect(page.getByRole('table', { name: 'Organizaciones por tipo y estado de verificación' })).toContainText('Agencias');
    await expect(page.getByRole('table', { name: 'Atletas y oportunidades activas por deporte' })).toContainText('<5');
    await expect(page.getByText('3 países ocultos por tener menos de 5 personas.')).toBeVisible();
    // Filtros: fechas, país, deporte y rol (formulario GET, sin JavaScript).
    const filters = page.getByRole('form', { name: 'Filtros' });
    for (const l of ['Desde', 'Hasta', 'País (código de 2 letras)', 'Deporte', 'Rol']) await expect(filters.getByLabel(l)).toBeVisible();
    await expect(filters.getByLabel('Rol').locator('option')).toHaveText(['Todos', 'Atletas', 'Familias', 'Coaches', 'Universidades', 'Agentes', 'Marcas']);
    expect(await axeSerious(page)).toEqual([]);
  });

  test('segmento pequeño: los recuentos de personas se ocultan como «<5»', async ({ page }) => {
    await open(page, '/preview/admin-global-segment');
    await expect(page.getByText(/se muestra como «<5»/)).toBeVisible();
    await expect(page.getByLabel('Resumen de la plataforma').getByText('<5').first()).toBeVisible();
    await expect(page.getByText('Ningún país llega a 5 personas en este segmento.')).toBeVisible();
    expect(await axeSerious(page)).toEqual([]);
  });

  test('ingresos: «medido» (Stripe) separado de «estimado» (catálogo)', async ({ page }) => {
    await open(page, '/preview/admin-global-revenue');
    await expect(page.getByRole('link', { name: 'Ingresos' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('Webhooks de Stripe')).toBeVisible();
    const measured = page.locator('[data-kind="medido"]');
    const estimated = page.locator('[data-kind="estimado"]');
    await expect(measured.getByText('Medido', { exact: true })).toBeVisible();
    await expect(estimated.getByText('Estimado', { exact: true })).toBeVisible();
    await expect(measured).toContainText('Conversión prueba → pago');
    await expect(measured).toContainText('40 %');
    await expect(measured).toContainText('Pagos fallidos');
    // MRR estimado = 15 × 99 € + 9 × 39 € = 1.836 €.
    await expect(estimated).toContainText('MRR (EUR)');
    await expect(estimated).toContainText('1836');
    await expect(estimated).toContainText('ARR (EUR)');
    await expect(estimated).toContainText('Ingreso medio por agencia');
    await expect(estimated).toContainText('Abandono (aprox.)');
    await expect(page.getByText('Aún no hay suscripciones de pago')).toHaveCount(0);
    expect(await axeSerious(page)).toEqual([]);
  });

  test('ingresos sin pagos: estado vacío honesto y sin cifras estimadas', async ({ page }) => {
    await open(page, '/preview/admin-global-revenue-empty');
    await expect(page.getByText('Aún no hay suscripciones de pago')).toBeVisible();
    await expect(page.locator('[data-kind="estimado"]')).toContainText('el MRR es 0');
    await expect(page.locator('[data-kind="estimado"]').getByText('MRR (EUR)')).toHaveCount(0);
    expect(await axeSerious(page)).toEqual([]);
  });

  test('usuarios: estado de verificación y consentimiento; suspender exige motivo y confirmación', async ({ page }) => {
    await open(page, '/preview/admin-global-users');
    await expect(page.getByRole('search')).toBeVisible();
    const rows = page.getByRole('list', { name: 'Resultados' }).locator(':scope > li');
    await expect(rows).toHaveCount(3);
    const minor = rows.filter({ hasText: 'Atleta Ficticio' });
    await expect(minor).toContainText('Menor');
    await expect(minor).toContainText('Menor sin consentimiento familiar');
    await expect(minor).toContainText('Sin verificar');
    const suspended = page.locator('[data-user-row="suspended"]');
    await expect(suspended).toContainText('Suspendida');
    await expect(suspended.getByText('Reactivar cuenta')).toBeVisible();
    const first = rows.first();
    await first.getByText('Suspender cuenta').click();
    const form = first.locator('[data-suspend-form]');
    await expect(form.locator('textarea[name="reason"]')).toHaveAttribute('required', '');
    await expect(form.locator('textarea[name="reason"]')).toHaveAttribute('minlength', '10');
    await expect(form.locator('input[name="confirm"]')).toHaveAttribute('required', '');
    await expect(form.getByRole('button', { name: 'Suspender' })).toBeDisabled();
    expect(await axeSerious(page)).toEqual([]);
  });

  test('soporte sin Trust & Safety: ve el estado pero no puede suspender', async ({ page }) => {
    await open(page, '/preview/admin-global-users-support');
    await expect(page.locator('[data-suspend-form]')).toHaveCount(0);
    await expect(page.getByText('Suspender o reactivar requiere el rol de Trust & Safety.').first()).toBeVisible();
  });

  test('sin el rol interno: «Sin acceso», nunca datos', async ({ page }) => {
    await open(page, '/preview/admin-global-forbidden');
    await expect(page.getByText('Sin acceso')).toBeVisible();
    await expect(page.getByLabel('Resumen de la plataforma')).toHaveCount(0);
  });

  test('la ruta real exige sesión de admin (sin sesión no hay datos)', async ({ page }) => {
    const res = await page.goto('/app/admin/global', { waitUntil: 'domcontentloaded' });
    expect(page.url()).not.toContain('/app/admin/global');
    expect(res?.status()).toBeLessThan(500);
  });

  for (const path of ['/preview/admin-global', '/preview/admin-global-revenue', '/preview/admin-global-users']) {
    test(`sin desbordar la página: ${path}`, async ({ page }) => {
      await open(page, path);
      await noHorizontalScroll(page);
    });
  }
});
