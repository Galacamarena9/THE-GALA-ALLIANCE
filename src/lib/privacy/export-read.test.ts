import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXPORT_MAX_PAGED_ROWS, EXPORT_SECTION_ERROR, EXPORT_SECTION_TOO_LARGE, readAllRows } from './export-read.ts';
import { EXPORT_SOURCES } from './export-tables.ts';

/** Tabla de ejemplo con 7 filas ordenadas y una API que devuelve como mucho 3 por consulta (como el tope de Supabase). */
const rows = [1, 2, 3, 4, 5, 6, 7];
const CAP = 3;
const first = async () => ({ data: rows.slice(0, CAP), error: null, count: rows.length });
const page = async (from: number, to: number) => ({ data: rows.slice(from, Math.min(to + 1, from + CAP)), error: null });
const opts = (left = 100) => ({ keyOf: (n: number) => String(n), budget: { left } });
const err = { error: EXPORT_SECTION_ERROR };

test('descarga RGPD: una sección larga sale entera, no cortada en el tope de la API', async () => {
  assert.deepEqual(await readAllRows(first, page, opts()), rows);
  // Lo que cabe en una consulta no se vuelve a pedir ni gasta el tope.
  let calls = 0;
  const o = opts(5);
  const short = await readAllRows(async () => ({ data: [1, 2], error: null, count: 2 }), async () => { calls++; return { data: [], error: null }; }, o);
  assert.deepEqual(short, [1, 2]);
  assert.equal(calls, 0);
  assert.equal(o.budget.left, 5);
  // Sin total (count null), se toma lo recibido.
  assert.deepEqual(await readAllRows(async () => ({ data: [1], error: null, count: null }), page, opts()), [1]);
});

test('descarga RGPD: si no se puede leer entera, la sección lo dice (nunca incompleta como si estuviera completa)', async () => {
  assert.deepEqual(await readAllRows(async () => ({ data: null, error: { message: 'x' } }), page, opts()), err, 'falla la primera consulta');
  assert.deepEqual(await readAllRows(first, async (from) => (from === 3 ? { data: null, error: { message: 'x' } } : page(from, from + 2)), opts()), err, 'falla una página');
  assert.deepEqual(await readAllRows(first, async (from, to) => ({ data: rows.slice(from, Math.min(to + 1, 5)), error: null }), opts()), err, 'faltan filas');
});

test('descarga RGPD: si la tabla cambia mientras se lee, ni filas repetidas ni huecos silenciosos', async () => {
  // Llega una fila que se ordena delante: la página siguiente repite la última leída. Se quita por la clave.
  let live = [...rows];
  let n = 0;
  const shifting = async (from: number, to: number) => {
    const r = { data: live.slice(from, Math.min(to + 1, from + CAP)), error: null };
    if (++n === 1) live = [0, ...live];
    return r;
  };
  assert.deepEqual(await readAllRows(first, shifting, opts()), rows, 'sin la fila repetida y sin perder ninguna');
  // Se borra una fila ya leída: la siguiente página salta otra. Faltan filas respecto al total: la sección falla.
  live = [...rows];
  n = 0;
  const deleting = async (from: number, to: number) => {
    const r = { data: live.slice(from, Math.min(to + 1, from + CAP)), error: null };
    if (++n === 1) live = live.slice(1);
    return r;
  };
  assert.deepEqual(await readAllRows(first, deleting, opts()), err);
  // Una tabla que no para de crecer no deja la descarga leyendo para siempre.
  let k = 100;
  const endless = async () => ({ data: [k++, k++, k++], error: null });
  assert.deepEqual(await readAllRows(first, endless, opts()), err);
});

test('descarga RGPD: el tope de filas se reparte entre todas las secciones largas de la descarga', async () => {
  const o = opts(10);
  assert.deepEqual(await readAllRows(first, page, o), rows);
  assert.equal(o.budget.left, 3, 'la sección gasta su total');
  assert.deepEqual(await readAllRows(first, page, o), { error: EXPORT_SECTION_TOO_LARGE }, 'la siguiente ya no cabe y se pide aparte');
  assert.ok(EXPORT_MAX_PAGED_ROWS <= 20_000, 'el Worker tiene 128 MB');
});

test('descarga RGPD: «quién te invitó» por función, consentimientos como tutor y lectura por páginas en la ruta', () => {
  const referred = EXPORT_SOURCES.find((s) => s.key === 'referred_by');
  assert.equal(referred?.rpc, 'my_referral_attribution', 'referrals solo la lee la administración: sin función sale vacía');
  assert.deepEqual(EXPORT_SOURCES.find((s) => s.key === 'consents')?.either, ['user_id', 'guardian_id']);
  for (const s of EXPORT_SOURCES) assert.ok(s.order === undefined || (Array.isArray(s.order) && s.order.length > 0), s.key);
  const route = readFileSync(join(process.cwd(), 'src', 'app', 'app', 'settings', 'export', 'route.ts'), 'utf8');
  assert.match(route, /readAllRows/);
  assert.match(route, /count: 'exact'/);
  assert.match(route, /s\.order \?\? \['id'\]/);
  assert.match(route, /EXPORT_MAX_PAGED_ROWS/);
  assert.match(readFileSync(join(process.cwd(), 'supabase', 'migrations', '20270106000200_export_referred_by.sql'), 'utf8'), /revoke execute on function public\.my_referral_attribution\(\) from public, anon/);
});
