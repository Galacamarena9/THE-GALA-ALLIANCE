import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** .xlsx mínimo sin comprimir (ZIP con XML) para probar la subida real de un Excel. */
function xlsx(rows: string[][]): Buffer {
  const cell = (v: string, c: number, r: number) => `<c r="${String.fromCharCode(65 + c)}${r}" t="inlineStr"><is><t>${v}</t></is></c>`;
  const sheet = `<worksheet><sheetData>${rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, c, r + 1)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const files: [string, Buffer][] = [['xl/worksheets/sheet1.xml', Buffer.from(sheet)]];
  const parts: Buffer[] = []; const central: Buffer[] = []; let offset = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(n.length, 28); cd.writeUInt32LE(offset, 42);
    parts.push(local, n, data); central.push(cd, n); offset += 30 + n.length + data.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cdBuf, end]);
}

test.describe('Importar cartera e invitar a reclamarla', () => {
  test('Excel: columnas elegidas a mano, duplicados con la cartera y errores antes de importar', async ({ page }) => {
    await page.goto('/preview/portfolio', { waitUntil: 'networkidle' });
    const panel = page.getByTestId('portfolio-import');
    await panel.getByTestId('import-file').setInputFiles({
      name: 'cartera.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: xlsx([
        ['Jugador', 'Contacto', 'Año'],
        ['Marcos Jiménez', '', '2027'],
        ['Otra Persona', 'lucia@ejemplo.com', '2027'],
        ['Nueva Atleta', 'nueva@ejemplo.com', '2027'],
        ['Pablo Ruiz', '', ''],
        ['Email Malo', 'no-es-email', '2027'],
      ]),
    });
    const preview = panel.getByTestId('import-preview');
    await expect(preview).toBeVisible();
    // «Contacto» no se reconoce solo: la agencia lo elige como Email.
    await preview.getByTestId('map-email').selectOption({ label: 'Contacto' });
    const counts = preview.getByTestId('import-counts');
    await expect(counts).toContainText('1Se importarán');
    await expect(counts).toContainText('2Ya los tienes');
    await expect(counts).toContainText('1Posibles duplicados');
    await expect(counts).toContainText('1Con errores');
    await expect(preview).toContainText('Ya tienes a alguien con este email');
    await expect(preview).toContainText('Ya tienes a alguien con este nombre y promoción');
    await expect(preview.getByRole('button', { name: 'Importar 1 atleta' })).toBeEnabled();
    await preview.getByRole('checkbox', { name: /posibles duplicados/ }).check();
    await expect(preview.getByRole('button', { name: 'Importar 2 atletas' })).toBeEnabled();
    const a11y = await new AxeBuilder({ page }).include('[data-testid="portfolio-import"]').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(a11y.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
  });

  test('un archivo que no es Excel válido se explica sin romper nada', async ({ page }) => {
    await page.goto('/preview/portfolio', { waitUntil: 'networkidle' });
    const panel = page.getByTestId('portfolio-import');
    await panel.getByTestId('import-file').setInputFiles({ name: 'roto.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('no soy un zip') });
    await expect(panel.getByText(/No hemos podido leer el Excel/)).toBeVisible();
    await panel.getByTestId('import-file').setInputFiles({ name: 'viejo.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from('x') });
    await expect(panel.getByText(/formato antiguo de Excel/)).toBeVisible();
  });

  test('la agencia ve el importador y el estado de cada invitación', async ({ page }) => {
    await page.goto('/preview/portfolio');
    const panel = page.getByTestId('portfolio-import');
    await expect(panel.getByRole('heading', { name: /Trae a tus atletas/ })).toBeVisible();
    await expect(panel.getByText('Elegir Excel o CSV')).toBeVisible();
    await expect(panel.locator('[data-invite-status="claimed"]')).toContainText('Ya está dentro');
    await expect(panel.locator('[data-invite-status="opened"]')).toContainText('La ha abierto');
    await expect(panel).toContainText('de 3 ya están dentro');
    const a11y = await new AxeBuilder({ page }).include('[data-testid="portfolio-import"]').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(a11y.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
  });

  test('un enlace mal formado o caducado se explica sin datos de nadie', async ({ page }) => {
    await page.goto('/invite/agencia/no-es-un-token');
    await expect(page.getByText(/Este enlace ya no es válido/)).toBeVisible();
    await page.goto(`/invite/agencia/${'a'.repeat(64)}`);
    await expect(page.getByText(/Este enlace ya no es válido/)).toBeVisible();
  });
});
