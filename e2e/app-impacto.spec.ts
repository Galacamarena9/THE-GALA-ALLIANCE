import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /rechazar opcionales/i });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}

/** Diseño de la app v7 «Estadio» (probador con datos ficticios): shell, cabeceras, KPIs y accesibilidad. */
test.describe('app v7 · impacto y orden', () => {
  test('escritorio: la marca cabe en la columna lateral y no pisa la búsqueda', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'escritorio');
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, '/preview/shell-agent');
    const brand = await page.getByRole('link', { name: /THE GALA ALLIANCE/ }).first().boundingBox();
    const search = await page.getByRole('button', { name: /Buscar atleta o función/ }).boundingBox();
    expect(brand && search).toBeTruthy();
    expect(brand!.x + brand!.width).toBeLessThanOrEqual(search!.x);
    // Sin desbordamiento horizontal.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  });

  test('cabecera de pantalla compacta en pantallas internas y grande en el inicio', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'escritorio');
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, '/preview/pipeline');
    const inner = await page.locator('header.stadium').first().boundingBox();
    expect(inner!.height).toBeLessThan(200);
    await open(page, '/preview/onboarding-coach');
    const hero = await page.locator('header.stadium').first().boundingBox();
    expect(hero!.height).toBeGreaterThan(inner!.height);
  });

  test('KPIs con un solo patrón: lista de definiciones con cifra y etiqueta', async ({ page }) => {
    await open(page, '/preview/admin-global');
    const kpis = page.getByRole('definition').filter({ hasText: /^1284$/ });
    await expect(kpis).toHaveCount(1);
    await open(page, '/preview/plan-full');
    await expect(page.getByRole('progressbar', { name: /Atletas/ })).toHaveAttribute('aria-valuenow', '100');
  });

  test('móvil: barra inferior con destinos y menú completo', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'móvil');
    await open(page, '/preview/shell-agent');
    const bar = page.getByRole('navigation', { name: 'Accesos rápidos' });
    for (const l of ['Hoy', 'Atletas', 'Procesos', 'Mensajes']) await expect(bar.getByRole('link', { name: l })).toBeVisible();
    const menu = bar.getByRole('button', { name: 'Menú' });
    expect((await menu.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await menu.click();
    await expect(page.getByRole('dialog', { name: 'Todas las funciones' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  for (const screen of ['shell-agent', 'shell-athlete', 'shell-university', 'shell-operations', 'agent-home', 'agent-home-empty', 'agent-home-error', 'admin-global', 'admin-difusion', 'family-home', 'pipeline', 'plan-trial', 'command-center', 'agent-discovery-empty', 'onboarding-coach']) {
    test(`axe sin serious/critical · ${screen}`, async ({ page }) => {
      await open(page, `/preview/${screen}`);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    });
  }
});
