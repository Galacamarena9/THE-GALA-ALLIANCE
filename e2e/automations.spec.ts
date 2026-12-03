import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const axeClean = async (page: import('@playwright/test').Page) => {
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
};

test.describe('avisos automáticos (Addendum §5)', () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    test(`ajustes de la agencia: admin puede cambiar, accesible (${vp.width}px)`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/preview/agency-automations');
      const s = page.getByTestId('automation-settings');
      await expect(s).toContainText('Agencia de ejemplo');
      await expect(s).toContainText('Puedes cambiarlo');
      await expect(page.getByRole('checkbox', { name: /Plazos a 7 y 2 días/ })).toBeChecked();
      await expect(page.getByRole('checkbox', { name: /Oferta registrada/ })).not.toBeChecked();
      await expect(s).toContainText('Ejemplo con datos ficticios');
      await expect(s).toContainText('Último cambio');
      await axeClean(page);
    });
  }

  test('miembro sin rol de admin: solo lectura, sin botón de guardar', async ({ page }) => {
    await page.goto('/preview/agency-automations-viewer');
    await expect(page.getByTestId('automation-settings')).toContainText('Solo lectura');
    await expect(page.getByRole('checkbox', { name: /Plazos a 7 y 2 días/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Guardar' })).toHaveCount(0);
    await axeClean(page);
  });

  test('estados vacío y error', async ({ page }) => {
    await page.goto('/preview/agency-automations-empty');
    await expect(page.getByText('Aún no perteneces a ninguna agencia')).toBeVisible();
    await axeClean(page);
    await page.goto('/preview/agency-automations-error');
    await expect(page.getByRole('alert').filter({ hasText: 'No hemos podido cargar los ajustes' })).toBeVisible();
    await axeClean(page);
  });

  test('registro de ejecuciones para admins: totales, error visible y vacío', async ({ page }) => {
    await page.goto('/preview/admin-automations');
    const c = page.getByTestId('automation-runs');
    await expect(c).toContainText('1 con error');
    await expect(c).toContainText('7 avisos · 1 tareas · 1 documentos marcados');
    await expect(c.getByRole('table')).toContainText('Ejemplo de error');
    await axeClean(page);
    await page.goto('/preview/admin-automations-empty');
    await expect(page.getByTestId('automation-runs')).toContainText('Todavía no hay ejecuciones');
    await axeClean(page);
  });
});
