import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inviteMessage, parsePortfolioCsv } from './portfolio-import.ts';

test('lee nombres, emails, deporte y promoción con títulos en español y separador ;', () => {
  const r = parsePortfolioCsv('Nombre;Email;Deporte;Promoción\nLucía Marín;LUCIA@x.com;Baloncesto;2027\nPablo Ruiz;;Fútbol;\n', 2026);
  assert.equal(r.fatal, undefined);
  assert.deepEqual(r.rows, [
    { full_name: 'Lucía Marín', email: 'lucia@x.com', sport: 'Baloncesto', graduation_year: 2027 },
    { full_name: 'Pablo Ruiz', email: null, sport: 'Fútbol', graduation_year: null },
  ]);
});

test('errores por línea: sin nombre, email malo, año raro y repetidos', () => {
  const r = parsePortfolioCsv('name,email,class of\n,a@b.com,2027\nAna,no-es-email,2027\nEva,,1999\nIris,i@x.com,2028\nIris,i@x.com,2028\n', 2026);
  assert.deepEqual(r.errors.map((e) => e.line), [2, 3, 4, 6]);
  assert.equal(r.rows.length, 1);
});

test('sin columna de nombre es un error claro', () => {
  assert.match(parsePortfolioCsv('email\na@b.com').fatal ?? '', /Nombre/);
});

test('el mensaje de invitación no habla de representar', () => {
  const m = inviteMessage({ athleteFirstName: 'Lucía', agencyName: 'Norte', link: 'https://x/y' });
  assert.match(m, /https:\/\/x\/y/);
  assert.doesNotMatch(m, /represent/i);
});

import { detectColumns, findDuplicates, importable, importReportCsv, parsePortfolioTable, tableToCsv } from './portfolio-import.ts';

test('columnas elegidas a mano mandan sobre la detección', () => {
  const t = [['Jugador', 'Contacto', 'Año salida'], ['Ana Gil', 'ana@x.com', '2027.0']];
  assert.deepEqual(detectColumns(t[0]), { full_name: 0, email: -1, sport: -1, graduation_year: -1 });
  const r = parsePortfolioTable(t, { email: 1, graduation_year: 2 }, 2026);
  assert.deepEqual(r.rows, [{ full_name: 'Ana Gil', email: 'ana@x.com', sport: null, graduation_year: 2027 }]);
  assert.deepEqual(r.lines, [2]);
  assert.match(parsePortfolioTable(t, { full_name: -1 }).fatal ?? '', /Nombre/);
});

test('duplicados con lo que la agencia ya tiene: seguros y posibles', () => {
  const rows = [
    { full_name: 'Lucía Marín', email: 'LUCIA@x.com'.toLowerCase(), sport: null, graduation_year: 2028 },
    { full_name: 'Marcos  Jiménez', email: null, sport: null, graduation_year: 2027 },
    { full_name: 'Sofía Martín', email: null, sport: null, graduation_year: null },
    { full_name: 'Nueva Persona', email: null, sport: null, graduation_year: 2027 },
    { full_name: 'Sofia Martin', email: null, sport: null, graduation_year: 2026 },
  ];
  const existing = [
    { full_name: 'Otra', email: 'lucia@x.com', graduation_year: null },
    { full_name: 'marcos jimenez', email: null, graduation_year: 2027 },
    { full_name: 'Sofía Martín', email: null, graduation_year: 2026 },
  ];
  const d = findDuplicates(rows, existing);
  assert.deepEqual(d.map((x) => x?.kind ?? null), ['email', 'name_year', 'name', null, 'name_year']);
  assert.deepEqual(importable(d, false), [false, false, false, true, false]);
  assert.deepEqual(importable(d, true), [false, false, true, true, false]);
});

test('informe descargable ordenado por línea y sin romper el CSV', () => {
  const csv = importReportCsv([
    { line: 3, name: 'B; "x"', status: 'duplicate', detail: 'Ya tienes a alguien' },
    { line: 2, name: 'A', status: 'imported', detail: '' },
  ]);
  assert.equal(csv, '﻿Línea;Atleta;Resultado;Detalle\r\n2;A;Importado;\r\n3;"B; ""x""";Duplicado;Ya tienes a alguien');
});

test('tabla a CSV y vuelta sin perder comas ni comillas', () => {
  const t = [['Nombre', 'Notas'], ['Ana, "la base"', 'x']];
  assert.deepEqual(parsePortfolioTable(t).rows[0].full_name, 'Ana, "la base"');
  assert.match(tableToCsv(t), /"Ana, ""la base"""/);
});
