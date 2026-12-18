import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXPORT_SECTION_ERROR, readAllRows } from './export-read.ts';
import { EXPORT_SOURCES } from './export-tables.ts';

/** Tabla de ejemplo con 7 filas y una API que devuelve como mucho 3 por consulta (como el tope de Supabase). */
const rows = [1, 2, 3, 4, 5, 6, 7];
const CAP = 3;
const first = async () => ({ data: rows.slice(0, CAP), error: null, count: rows.length });
const page = async (from: number, to: number) => ({ data: rows.slice(from, Math.min(to + 1, from + CAP)), error: null });

test('descarga RGPD: una sección larga sale entera, no cortada en el tope de la API', async () => {
  assert.deepEqual(await readAllRows(first, page), rows);
  // Lo que cabe en una consulta no se vuelve a pedir.
  let calls = 0;
  const short = await readAllRows(async () => ({ data: [1, 2], error: null, count: 2 }), async () => { calls++; return { data: [], error: null }; });
  assert.deepEqual(short, [1, 2]);
  assert.equal(calls, 0);
  // Sin total (count null), se toma lo recibido.
  assert.deepEqual(await readAllRows(async () => ({ data: [1], error: null, count: null }), page), [1]);
});

test('descarga RGPD: si no se puede leer entera, la sección lo dice (nunca incompleta como si estuviera completa)', async () => {
  const err = { error: EXPORT_SECTION_ERROR };
  assert.deepEqual(await readAllRows(async () => ({ data: null, error: { message: 'x' } }), page), err, 'falla la primera consulta');
  assert.deepEqual(await readAllRows(first, async (from) => (from === 3 ? { data: null, error: { message: 'x' } } : page(from, from + 2))), err, 'falla una página');
  assert.deepEqual(await readAllRows(first, async (from, to) => ({ data: rows.slice(from, Math.min(to + 1, 5)), error: null })), err, 'faltan filas');
  assert.deepEqual(await readAllRows(first, page, 5), err, 'por encima del tope se pide a privacidad');
});

test('descarga RGPD: «quién te invitó» por función, consentimientos como tutor y lectura por páginas en la ruta', () => {
  const referred = EXPORT_SOURCES.find((s) => s.key === 'referred_by');
  assert.equal(referred?.rpc, 'my_referral_attribution', 'referrals solo la lee la administración: sin función sale vacía');
  assert.deepEqual(EXPORT_SOURCES.find((s) => s.key === 'consents')?.either, ['user_id', 'guardian_id']);
  const route = readFileSync(join(process.cwd(), 'src', 'app', 'app', 'settings', 'export', 'route.ts'), 'utf8');
  assert.match(route, /readAllRows/);
  assert.match(route, /count: 'exact'/);
  assert.match(readFileSync(join(process.cwd(), 'supabase', 'migrations', '20270106000200_export_referred_by.sql'), 'utf8'), /revoke execute on function public\.my_referral_attribution\(\) from public, anon/);
});
