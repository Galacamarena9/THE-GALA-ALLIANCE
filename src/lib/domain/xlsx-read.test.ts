import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSharedStrings, parseSheet, readXlsx, xmlText, XlsxError } from './xlsx-read.ts';

/** ZIP mínimo (cabeceras locales + directorio central) para construir .xlsx de prueba sin dependencias. */
async function zip(files: Record<string, string>, deflate: boolean): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = enc.encode(content);
    const data = deflate
      ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
      : raw;
    const n = enc.encode(name);
    const local = new Uint8Array(30 + n.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(8, deflate ? 8 : 0, true);
    dv.setUint32(18, data.length, true); dv.setUint32(22, raw.length, true); dv.setUint16(26, n.length, true);
    local.set(n, 30);
    const cd = new Uint8Array(46 + n.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, deflate ? 8 : 0, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, raw.length, true); cv.setUint16(28, n.length, true); cv.setUint32(42, offset, true);
    cd.set(n, 46);
    parts.push(local, data); central.push(cd);
    offset += local.length + data.length;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, central.length, true); ev.setUint16(10, central.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
  let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

const WORKBOOK = '<workbook xmlns:r="x"><sheets><sheet name="Atletas" sheetId="1" r:id="rId7"/></sheets></workbook>';
const RELS = '<Relationships><Relationship Id="rId7" Type="ws" Target="worksheets/cartera.xml"/></Relationships>';
const SHARED = '<sst><si><t>Nombre</t></si><si><t>Email</t></si><si><r><t>Lucía </t></r><r><t>Marín</t></r></si><si><t xml:space="preserve">Pau &amp; Co</t></si></sst>';
const SHEET = `<worksheet><sheetData>
<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>Promoción</t></is></c></row>
<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="str"><v>lucia@x.com</v></c><c r="D2"><v>2027</v></c></row>
<row r="3"/>
<row r="4"><c r="A4" t="s"><v>3</v></c><c r="C4" t="b"><v>1</v></c></row>
</sheetData></worksheet>`;

for (const deflate of [false, true]) {
  test(`lee la primera hoja de un .xlsx (${deflate ? 'comprimido' : 'sin comprimir'})`, async () => {
    const file = await zip({ 'xl/workbook.xml': WORKBOOK, 'xl/_rels/workbook.xml.rels': RELS, 'xl/sharedStrings.xml': SHARED, 'xl/worksheets/cartera.xml': SHEET }, deflate);
    assert.deepEqual(await readXlsx(file), [
      ['Nombre', 'Email', '', 'Promoción'],
      ['Lucía Marín', 'lucia@x.com', '', '2027'],
      ['Pau & Co', '', 'TRUE'],
    ]);
  });
}

test('sin workbook usa sheet1.xml', async () => {
  const file = await zip({ 'xl/worksheets/sheet1.xml': '<sheetData><row><c t="inlineStr"><is><t>Nombre</t></is></c></row></sheetData>' }, false);
  assert.deepEqual(await readXlsx(file), [['Nombre']]);
});

test('un archivo que no es ZIP da un error controlado', async () => {
  await assert.rejects(readXlsx(new TextEncoder().encode('Nombre;Email\nAna;a@b.c')), XlsxError);
});

test('entidades XML y texto con fonética', () => {
  assert.equal(xmlText('A &lt;b&gt; &#233; &#xE9; &quot;'), 'A <b> é é "');
  assert.deepEqual(parseSharedStrings('<sst><si><t>Kenji</t><rPh><t>けんじ</t></rPh></si><si/></sst>'), ['Kenji', '']);
});

test('limita el número de filas', () => {
  const rows = Array.from({ length: 5 }, (_, i) => `<row><c t="inlineStr"><is><t>F${i}</t></is></c></row>`).join('');
  assert.throws(() => parseSheet(`<sheetData>${rows}</sheetData>`, [], 3), XlsxError);
});
