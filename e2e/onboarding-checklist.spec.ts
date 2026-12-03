import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** «Empieza aquí»: primeros pasos de agencia y coach (preview con datos ficticios y la lógica real). Escritorio y móvil. */
async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /rechazar opcionales|reject optional/i });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}
async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
}

test.describe('Empieza aquí', () => {
  test('agencia a medias: pasos pedidos, obligatorio/opcional, hechos según datos y enlace exacto', async ({ page }) => {
    await open(page, '/preview/onboarding-agency');
    const card = page.getByTestId('start-here');
    await expect(card).toHaveAttribute('data-mode', 'list');
    await expect(card.getByRole('heading', { name: 'Tus primeros pasos' })).toBeVisible();
    const steps = card.locator('li[data-step]');
    await expect(steps).toHaveCount(7);
    expect(await steps.evaluateAll((els) => els.map((e) => e.getAttribute('data-step')))).toEqual(['profile', 'verification', 'team', 'import', 'process', 'alerts', 'plan']);
    // Perfil, verificación enviada e importación hechos; el resto pendiente.
    expect(await card.locator('li[data-done="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-step')))).toEqual(['profile', 'verification', 'import']);
    await expect(card.getByTestId('checklist-progress')).toHaveText('3/7');
    await expect(card.locator('li[data-step="verification"]')).toContainText('En revisión');
    await expect(card.locator('li[data-step="import"] a')).toHaveAttribute('href', '/app/portfolio#importar');
    await expect(card.locator('li[data-step="process"] a')).toHaveAttribute('href', '/app/pipeline#nuevo-proceso');
    await expect(card.locator('li[data-step="process"] a')).toHaveAttribute('aria-current', 'step');
    await expect(card.locator('li[data-step="process"]')).toContainText('Obligatorio');
    await expect(card.locator('li[data-step="plan"]')).toContainText('Opcional');
    await expect(card.getByTestId('checklist-hide')).toBeVisible();
    // Cada paso enlaza a una pantalla interna de la app.
    for (const href of await card.locator('li[data-step] a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))) expect(href).toMatch(/^\/app\//);
    // Sin desbordar en horizontal (móvil primero).
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await axe(page);
  });

  test('agencia completa: «Todo listo» con opción de ocultar; oculta: se puede retomar', async ({ page }) => {
    await open(page, '/preview/onboarding-agency-done');
    const done = page.getByTestId('start-here');
    await expect(done).toHaveAttribute('data-mode', 'done');
    await expect(done.getByRole('heading', { name: 'Todo listo' })).toBeVisible();
    await expect(done.getByTestId('checklist-hide')).toBeVisible();
    await axe(page);

    await open(page, '/preview/onboarding-agency-hidden');
    const hidden = page.getByTestId('start-here');
    await expect(hidden).toHaveAttribute('data-mode', 'hidden');
    await expect(hidden.getByTestId('checklist-show')).toBeVisible();
    await expect(hidden.locator('li[data-step]')).toHaveCount(0);
    await axe(page);
  });

  test('coach a medias: pasos de recruiting y siguiente paso obligatorio', async ({ page }) => {
    await open(page, '/preview/onboarding-coach');
    const card = page.getByTestId('start-here');
    expect(await card.locator('li[data-step]').evaluateAll((els) => els.map((e) => e.getAttribute('data-step'))))
      .toEqual(['organization', 'verification', 'program', 'needs', 'search', 'team', 'first_list', 'opportunity']);
    await expect(card.getByTestId('checklist-progress')).toHaveText('2/8');
    await expect(card.locator('li[data-step="verification"] a')).toHaveAttribute('aria-current', 'step');
    await expect(card.locator('li[data-step="program"] a')).toHaveAttribute('href', '/app/organization#programas');
    await expect(card.locator('li[data-step="opportunity"] a')).toHaveAttribute('href', '/app/opportunities/new');
    expect(await card.locator('li[data-required="true"]').count()).toBe(5);
    await axe(page);
  });

  test('coach completo', async ({ page }) => {
    await open(page, '/preview/onboarding-coach-done');
    await expect(page.getByTestId('start-here')).toHaveAttribute('data-mode', 'done');
    await axe(page);
  });

  test('en inglés', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'tga_lang', value: 'en', url: baseURL! }]);
    await open(page, '/preview/onboarding-coach');
    const card = page.getByTestId('start-here');
    await expect(card.getByRole('heading', { name: 'Your first steps' })).toBeVisible();
    await expect(card).toContainText('Create your sport and program');
    await expect(card).toContainText('Required');
    await axe(page);
  });
});
