import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRM_EXPORT_COLUMNS, CSV_BOM, crmExportFilename, crmExportRows, crmToCsv, crmVisibleTotal, csvCellSemicolon, exportVerification } from './crm-export.ts';
import { NOT_EXPORTABLE } from './export-policy.ts';
import { DEFAULT_CRM, PAGE_SIZE, type CrmRow } from './athletes-crm.ts';

const row = (i: number, x: Partial<CrmRow> = {}): CrmRow => ({
  id: `id-${i}`, name: `Atleta ${String(i).padStart(3, '0')}`, avatarUrl: 'https://cdn.example/a.png', sportId: 'basketball', sport: 'Baloncesto', position: 'Base',
  country: 'ES', intake: 2027, rep: 'active', verification: 'Stats validadas', verificationFacts: null, journey: 'Introducción', nextAction: 'Enviar vídeo', nextDue: '2026-12-10',
  processes: 1, offers: 0, attention: 0, lastActivityAt: '2026-12-01T10:00:00Z', lastActivity: 'Nota de la agencia', segments: ['all'], ...x,
});
const parse = (csv: string) => csv.replace(CSV_BOM, '').trimEnd().split('\r\n').map((l) => l.split(';'));

test('CSV para Excel en español: BOM, separador «;», CRLF y cabecera con las columnas visibles', () => {
  const csv = crmToCsv([row(1)]);
  assert.ok(csv.startsWith(CSV_BOM));
  assert.ok(csv.endsWith('\r\n'));
  const [head, first] = parse(csv);
  assert.deepEqual(head, CRM_EXPORT_COLUMNS.map((c) => c.header));
  assert.deepEqual(head.slice(0, 3), ['Atleta', 'Deporte', 'Posición']);
  assert.equal(first[0], 'Atleta 001');
  assert.equal(first[head.indexOf('Representación')], 'Representado');
  assert.equal(first[head.indexOf('Necesita atención')], 'No');
  assert.equal(first[head.indexOf('Última actividad')], '2026-12-01');
});

test('celdas seguras: «;», comillas, saltos y fórmulas de Excel', () => {
  assert.equal(csvCellSemicolon('a;b'), '"a;b"');
  assert.equal(csvCellSemicolon('di "hola"'), '"di ""hola"""');
  assert.equal(csvCellSemicolon('línea\nnueva'), '"línea\nnueva"');
  assert.equal(csvCellSemicolon('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCellSemicolon('+34 600'), "'+34 600");
  assert.equal(csvCellSemicolon('@cmd'), "'@cmd");
  assert.equal(csvCellSemicolon(-5), '-5', 'los números negativos no son fórmulas');
  assert.equal(csvCellSemicolon(null), '');
  assert.equal(csvCellSemicolon(0), '0');
});

test('nunca exporta datos privados ni internos (avatar, ids, notas, contacto)', () => {
  const csv = crmToCsv([row(1, { nextAction: 'Llamar al coach' })]);
  assert.ok(!csv.includes('id-1'));
  assert.ok(!csv.includes('cdn.example'));
  for (const h of ['Email', 'Teléfono', 'Nota', 'Mensaje', 'ID']) assert.ok(!CRM_EXPORT_COLUMNS.some((c) => c.header === h), h);
});

test('exporta exactamente la vista filtrada y ordenada, todas las páginas', () => {
  const rows = Array.from({ length: PAGE_SIZE + 10 }, (_, i) => row(i, {
    sportId: i % 2 ? 'tennis' : 'basketball', sport: i % 2 ? 'Tenis' : 'Baloncesto',
    rep: i % 5 === 0 ? 'requested' : 'active', segments: i % 3 === 0 ? ['all', 'attention'] : ['all'], attention: i % 3 === 0 ? 1 : 0,
  }));
  const all = crmExportRows(rows, DEFAULT_CRM);
  assert.equal(all.length, crmVisibleTotal(rows, DEFAULT_CRM));
  assert.ok(all.length > PAGE_SIZE, 'no se limita a la página visible');
  assert.ok(all.every((r) => r.rep === 'active'), 'por defecto, solo representados');
  const f = { ...DEFAULT_CRM, view: 'attention' as const, sport: 'basketball', sort: 'name' as const, dir: 'desc' as const, page: 2 };
  const out = crmExportRows(rows, f);
  assert.equal(out.length, crmVisibleTotal(rows, f));
  assert.ok(out.every((r) => r.sportId === 'basketball' && r.segments.includes('attention') && r.rep === 'active'));
  assert.deepEqual(out.map((r) => r.name), [...out.map((r) => r.name)].sort((a, b) => b.localeCompare(a, 'es')));
  const q = crmExportRows(rows, { ...DEFAULT_CRM, q: 'atleta 004' });
  assert.deepEqual(q.map((r) => r.id), ['id-4']);
  assert.equal(parse(crmToCsv(q)).length, 2);
});

test('nombre de archivo ASCII con la vista y la fecha', () => {
  assert.equal(crmExportFilename(DEFAULT_CRM, '2026-12-03'), 'mis-atletas-2026-12-03.csv');
  assert.equal(crmExportFilename({ ...DEFAULT_CRM, view: 'attention' }, '2026-12-03'), 'mis-atletas-necesitan-atencion-2026-12-03.csv');
});

test('H4 · «Verificación» solo dice cómo son las stats y si hay vídeo cuando el atleta permite exportar cada bloque', () => {
  const withVideo = row(1, { verification: 'Stats validadas · vídeo', verificationFacts: { verifiedStats: true, video: true } });
  const noVideo = row(2, { verification: 'Stats validadas', verificationFacts: { verifiedStats: true, video: false } });
  const declared = row(3, { verification: 'Vídeo · stats declaradas', verificationFacts: { verifiedStats: false, video: true } });
  const all = { allow_physical: false, allow_videos: true, allow_stats: true };
  const none = { allow_physical: true, allow_videos: false, allow_stats: false };
  const onlyStats = { allow_physical: false, allow_videos: false, allow_stats: true };
  const onlyVideo = { allow_physical: false, allow_videos: true, allow_stats: false };
  const both = `Stats: ${NOT_EXPORTABLE} · vídeo: ${NOT_EXPORTABLE}`;
  // Con los dos permisos: el texto de la tabla, tal cual.
  assert.equal(exportVerification(withVideo, all), 'Stats validadas · vídeo');
  // Sin permisos (o sin preferencia guardada): el mismo texto para todos, no se deduce nada.
  for (const r of [withVideo, noVideo, declared]) {
    assert.equal(exportVerification(r, none), both);
    assert.equal(exportVerification(r), both);
  }
  // Cada bloque por separado.
  assert.equal(exportVerification(withVideo, onlyStats), `Stats validadas · vídeo: ${NOT_EXPORTABLE}`);
  assert.equal(exportVerification(noVideo, onlyStats), exportVerification(withVideo, onlyStats));
  assert.equal(exportVerification(declared, onlyStats), `Stats declaradas · vídeo: ${NOT_EXPORTABLE}`);
  assert.equal(exportVerification(withVideo, onlyVideo), `Stats: ${NOT_EXPORTABLE} · vídeo`);
  assert.equal(exportVerification(noVideo, onlyVideo), `Stats: ${NOT_EXPORTABLE} · sin vídeo`);
  assert.equal(exportVerification(declared, onlyVideo), exportVerification(withVideo, onlyVideo));
  // El atleta que no comparte nada sigue saliendo como «Sin datos compartidos».
  assert.equal(exportVerification(row(4, { verification: 'Sin datos compartidos', verificationFacts: null })), 'Sin datos compartidos');

  const csv = crmToCsv([withVideo, noVideo], new Map([[withVideo.id, all]]));
  const [head, a, b] = parse(csv);
  const col = head.indexOf('Verificación');
  assert.equal(a[col], 'Stats validadas · vídeo');
  assert.equal(b[col], both);
  assert.ok(!csv.includes('Stats validadas;'), 'sin permiso nunca sale «Stats validadas» a secas');
});
