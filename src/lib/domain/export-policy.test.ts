import test from 'node:test';
import assert from 'node:assert/strict';
import { countExportRecords, maskForExport, NO_EXPORT, NOT_EXPORTABLE, videoCell } from './export-policy.ts';

const row = { name: 'A', height_cm: 190, has_video: true };

test('exportación: sin preferencia del atleta, altura y vídeo salen como «sin permiso», nunca el dato', () => {
  assert.deepEqual(maskForExport(row, undefined), { name: 'A', height_cm: NOT_EXPORTABLE, has_video: NOT_EXPORTABLE });
  assert.deepEqual(maskForExport(row, NO_EXPORT), { name: 'A', height_cm: NOT_EXPORTABLE, has_video: NOT_EXPORTABLE });
});
test('exportación: cada bloque sale solo si el atleta lo permite', () => {
  assert.deepEqual(maskForExport(row, { allow_physical: true, allow_videos: false, allow_stats: false }), { name: 'A', height_cm: 190, has_video: NOT_EXPORTABLE });
  assert.deepEqual(maskForExport(row, { allow_physical: false, allow_videos: true, allow_stats: false }), { name: 'A', height_cm: NOT_EXPORTABLE, has_video: true });
});
test('exportación: columna de vídeo', () => {
  assert.equal(videoCell(true), 'sí');
  assert.equal(videoCell(false, 'Sí', 'No'), 'No');
  assert.equal(videoCell(NOT_EXPORTABLE), NOT_EXPORTABLE);
});
test('exportación de datos personales: cuenta registros, no secciones', () => {
  assert.equal(countExportRecords({ a: [1, 2], b: [], c: { error: 'x' }, d: [3] }), 3);
});
