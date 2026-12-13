import { test, expect, type Page } from '@playwright/test';

/**
 * i18n completo: con el idioma en inglés (cookie tga_lang, la que pone el selector), las páginas públicas y las
 * pantallas de coach no muestran castellano. Se permiten nombres propios y datos de ejemplo (nombres de atletas).
 */
const SPANISH = /\b(el|los|las|del|que|para|con|una|tus|sin|más|qué|cómo|está|también|aquí|todas?|años|puedes|tienes|crear|cuenta|becas?|universidad(es)?|oportunidad(es)?|atletas?|familias?|coste|gratis|guía|plazo|ayuda)\b|[ñ¿¡]|ción\b/i;
const ALLOW = [/The Gala Alliance/, /Opportunity Passport/, /Castellano/, /Español/, /Lucía|Marín|Inés|Marta|Ferrer|Sanz|Costa/];

async function spanishLines(page: Page) {
  const lines = await page.evaluate(() => [
    ...document.body.innerText.split('\n'),
    ...[...document.querySelectorAll('[aria-label],[placeholder]')].map((e) => `${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('placeholder') ?? ''}`),
  ]);
  return [...new Set(lines.map((l) => l.trim()).filter((l) => l && SPANISH.test(l) && !ALLOW.some((a) => a.test(l))))];
}

test.describe('i18n completo · inglés sin mezclas', () => {
  test.use({ locale: 'en-US' });
  test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([{ name: 'tga_lang', value: 'en', url: baseURL! }]);
  });

  test('herramientas: cabecera, tarjetas y pie en inglés', async ({ page }) => {
    await page.goto('/herramientas');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Answers before you sign up/i);
    await expect(page.getByText('Real cost calculator', { exact: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
    expect(await spanishLines(page)).toEqual([]);
  });

  test('guía (capítulo de visado) en inglés', async ({ page }) => {
    await page.goto('/guia/visado');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Student visa (F-1)');
    await expect(page.getByText('Official sources', { exact: true })).toBeVisible();
    expect(await spanishLines(page)).toEqual([]);
  });

  test('inicio del coach (probador): saludo, pasos y tarjetas con altura en pies', async ({ page }) => {
    await page.goto('/preview/coach-home');
    await expect(page.getByText('2 steps to complete')).toBeVisible();
    await expect(page.getByText('Browse the athlete showcase')).toBeVisible();
    await expect(page.getByText('5′10″').first()).toBeVisible();
    expect(await spanishLines(page)).toEqual([]);
  });

  test('oportunidad pública (probador): requisitos, dólares y sello en inglés', async ({ page }) => {
    await page.goto('/preview/opportunity');
    await expect(page.getByText('Family net / year')).toBeVisible();
    await expect(page.getByText('$14,000')).toBeVisible();
    await expect(page.getByText('Trust seal', { exact: true })).toBeVisible();
    expect(await spanishLines(page)).toEqual([]);
  });

  test('portal de recruiting y trial del club (probador) en inglés', async ({ page }) => {
    await page.goto('/preview/recruit-shell');
    expect(await spanishLines(page)).toEqual([]);
    await page.goto('/preview/club-trials');
    await expect(page.getByText('Confirmed').first()).toBeVisible();
    expect(await spanishLines(page)).toEqual([]);
  });
});

test('en castellano las mismas páginas no cambian', async ({ page }) => {
  await page.goto('/herramientas');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Respuestas antes de registrarte/i);
  await page.goto('/preview/coach-home');
  await expect(page.getByText('2 pasos por completar')).toBeVisible();
  await expect(page.getByText('1,78 m').first()).toBeVisible();
});
