import test from 'node:test';
import assert from 'node:assert/strict';
import { countExportRecords, maskForExport, NO_EXPORT } from './export-policy.ts';

const row = { name: 'A', height_cm: 190, has_video: true };

test('exportación: sin preferencia del atleta no salen altura ni vídeo', () => {
  assert.deepEqual(maskForExport(row, undefined), { name: 'A', height_cm: null, has_video: null });
  assert.deepEqual(maskForExport(row, NO_EXPORT), { name: 'A', height_cm: null, has_video: null });
});
test('exportación: cada bloque sale solo si el atleta lo permite', () => {
  assert.deepEqual(maskForExport(row, { allow_sport: true, allow_physical: true, allow_videos: false }), { name: 'A', height_cm: 190, has_video: null });
  assert.deepEqual(maskForExport(row, { allow_sport: false, allow_physical: false, allow_videos: true }), { name: 'A', height_cm: null, has_video: true });
});
test('exportación de datos personales: cuenta registros, no secciones', () => {
  assert.equal(countExportRecords({ a: [1, 2], b: [], c: { error: 'x' }, d: [3] }), 3);
});
