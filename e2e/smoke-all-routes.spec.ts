import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * QA total · recorrido de TODAS las rutas públicas y TODAS las pantallas del probador (/preview/*)
 * en escritorio (1440 px) y móvil (390 px). Falla ante 404/500, errores de consola o de JavaScript,
 * scroll horizontal, enlaces «#» muertos o anclas sin destino. Las pantallas del probador se leen del
 * array SCREENS, así que una pantalla nueva entra sola en el recorrido.
 */
const root = path.join(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');
const slugs = (f: string) => [...read(f).matchAll(/slug: '([^']+)'/g)].map((m) => m[1]);
const SCREENS: string[] = JSON.parse(read('src/app/preview/[screen]/page.tsx').match(/const SCREENS = (\[[^\]]+\])/)![1].replace(/'/g, '"'));

const PUBLIC = [
  '/', '/oportunidades', '/oportunidades?v=college', '/oportunidades?v=brands', '/seguridad', '/herramientas', '/precios', '/precios?pago=cancelado',
  '/inversores', '/calculadora', '/guia', ...slugs('src/content/guide.ts').map((s) => `/guia/${s}`), '/guia-agencias', '/test-opciones', '/demo/agente',
  '/lista-de-espera', '/lista-de-espera/confirmar', '/baja', '/login', '/signup', '/forgot-password', '/reset-password', '/mfa',
  ...slugs('src/content/legal.ts').map((s) => `/legal/${s}`), ...slugs('src/content/audiences.ts').map((s) => `/para/${s}`),
  // Enlaces con token caducado o falso: pantalla «enlace no válido» con salida, nunca un error.
  '/invite/token-falso', '/invite/agencia/token-falso', '/join/token-falso', '/r/token-falso', '/roster/token-falso', '/difusion/token-falso',
];
const PREVIEW = [...SCREENS.map((s) => `/preview/${s}`), '/preview/embudo/guia', '/preview/embudo/admin', '/preview/embudo/admin-vacio'];

/**
 * Ruido conocido SOLO del entorno local: la CSP de producción lleva `upgrade-insecure-requests`, así que la
 * precarga de enlaces /app/* (que redirige a /login) se reintenta por https://localhost y falla. En producción es https.
 */
const IGNORED = [/ERR_SSL_PROTOCOL_ERROR/];

async function visit(page: Page, url: string, mobile: boolean) {
  await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORED.some((r) => r.test(m.text()))) errors.push(`console: ${m.text()}`); });
  const res = await page.goto(url, { waitUntil: 'networkidle' });
  expect(res?.status(), `${url} responde sin 4xx/5xx`).toBeLessThan(400);
  const consent = page.getByRole('button', { name: /rechazar opcionales|reject optional/i });
  if (await consent.isVisible().catch(() => false)) await consent.click();
  const audit = await page.evaluate(() => {
    const live = (el: Element) => !el.closest('[inert]');
    const dead = [...document.querySelectorAll('a[href]')].filter(live).map((a) => a.getAttribute('href')!)
      .filter((h) => h === '#' || h.startsWith('javascript:') || (h.startsWith('#') && h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1)))));
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, dead };
  });
  expect(audit.overflow, `${url} sin scroll horizontal`).toBeLessThanOrEqual(2);
  expect(audit.dead, `${url} sin enlaces «#» ni anclas sin destino`).toEqual([]);
  expect(errors, `${url} sin errores de consola ni de JavaScript`).toEqual([]);
}

for (const url of [...PUBLIC, ...PREVIEW]) {
  test(`recorre ${url}`, async ({ page }, info) => {
    await visit(page, url, info.project.name === 'mobile');
  });
}

test('enlaces internos de la web pública: ninguno da 404/500', async ({ request }, info) => {
  test.skip(info.project.name !== 'desktop', 'una vez basta');
  test.setTimeout(180_000);
  const links = new Map<string, string>();
  for (const url of PUBLIC) {
    const html = await (await request.get(url)).text();
    for (const m of html.matchAll(/href="(\/[^"#]*)"/g)) {
      const href = m[1].replace(/&amp;/g, '&');
      if (href.startsWith('/_next') || /\.(png|jpe?g|webp|svg|ico|xml|txt|webmanifest|css|js|woff2?)(\?|$)/.test(href)) continue;
      if (!links.has(href)) links.set(href, url);
    }
  }
  const broken: string[] = [];
  const queue = [...links.keys()];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let href = queue.pop(); href; href = queue.pop()) {
      const r = await request.get(href, { maxRedirects: 5 });
      // /app/* sin sesión redirige a /login (200). Las fichas que dependen de la BD (sin BD en CI) dan 404 controlado.
      if (r.status() >= 500 || (r.status() === 404 && !/^\/(oportunidades|organizaciones|athletes?|deportes)\//.test(href))) broken.push(`${href} (${r.status()}) desde ${links.get(href)}`);
    }
  }));
  expect(broken).toEqual([]);
});
