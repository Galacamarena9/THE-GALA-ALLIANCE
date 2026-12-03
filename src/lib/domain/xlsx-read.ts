/**
 * Lector mínimo de Excel (.xlsx) sin dependencias: un .xlsx es un ZIP con XML dentro.
 * Lee la primera hoja como tabla de texto (string[][]), igual que parseCsv, para reutilizar la misma importación.
 * Funciona en el navegador y en Node 22 (DecompressionStream). No ejecuta fórmulas ni macros: solo lee valores.
 */

export const XLSX_MAX_BYTES = 10 * 1024 * 1024; // archivo subido
const MAX_UNZIPPED = 40 * 1024 * 1024; // defensa ante ZIP bombs
export const XLSX_MAX_ROWS = 2000;

export class XlsxError extends Error {}

interface ZipEntry { name: string; method: number; compSize: number; size: number; offset: number }

function u16(b: Uint8Array, i: number) { return b[i] | (b[i + 1] << 8); }
function u32(b: Uint8Array, i: number) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0; }

function listZip(b: Uint8Array): ZipEntry[] {
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) {
    if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new XlsxError('not_zip');
  const count = u16(b, eocd + 10);
  let p = u32(b, eocd + 16);
  const out: ZipEntry[] = [];
  for (let k = 0; k < count; k++) {
    if (p + 46 > b.length || u32(b, p) !== 0x02014b50) throw new XlsxError('bad_zip');
    const method = u16(b, p + 10);
    const compSize = u32(b, p + 20);
    const size = u32(b, p + 24);
    const nLen = u16(b, p + 28); const eLen = u16(b, p + 30); const cLen = u16(b, p + 32);
    const offset = u32(b, p + 42);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nLen));
    out.push({ name, method, compSize, size, offset });
    p += 46 + nLen + eLen + cLen;
  }
  return out;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readEntry(b: Uint8Array, e: ZipEntry): Promise<string> {
  if (e.size > MAX_UNZIPPED) throw new XlsxError('too_big');
  if (u32(b, e.offset) !== 0x04034b50) throw new XlsxError('bad_zip');
  const start = e.offset + 30 + u16(b, e.offset + 26) + u16(b, e.offset + 28);
  const raw = b.subarray(start, start + e.compSize);
  let bytes: Uint8Array;
  if (e.method === 0) bytes = raw;
  else if (e.method === 8) bytes = await inflateRaw(raw);
  else throw new XlsxError('unsupported');
  if (bytes.length > MAX_UNZIPPED) throw new XlsxError('too_big');
  return new TextDecoder().decode(bytes);
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export function xmlText(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : ''; }
    return ENT[e.toLowerCase()] ?? '';
  });
}

/** Texto de un <si> o <is>: concatena todos los <t>, ignorando la fonética (<rPh>). */
function richText(xml: string): string {
  const clean = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
  let out = '';
  for (const m of clean.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g)) out += xmlText(m[1] ?? '');
  return out;
}

export function parseSharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\b[^>]*\/>/g)].map((m) => richText(m[1] ?? ''));
}

function colIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? '';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Convierte el XML de una hoja en tabla. Las filas vacías se descartan, como en parseCsv. */
export function parseSheet(xml: string, shared: string[], maxRows = XLSX_MAX_ROWS): string[][] {
  const rows: string[][] = [];
  for (const rm of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row: string[] = [];
    let next = 0;
    for (const cm of (rm[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1];
      const ref = attrs.match(/\br="([A-Z]+\d+)"/i)?.[1];
      const idx = ref ? colIndex(ref) : next;
      next = idx + 1;
      if (idx < 0 || idx > 200) continue;
      const type = attrs.match(/\bt="(\w+)"/)?.[1] ?? 'n';
      const body = cm[2] ?? '';
      const v = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1];
      let val = '';
      if (type === 's') val = v != null ? shared[Number(v)] ?? '' : '';
      else if (type === 'inlineStr') val = richText(body.match(/<is\b[^>]*>([\s\S]*?)<\/is>/)?.[1] ?? '');
      else if (type === 'b') val = v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : '';
      else val = v != null ? xmlText(v) : '';
      while (row.length < idx) row.push('');
      row[idx] = val;
    }
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    if (rows.length > maxRows) throw new XlsxError('too_many_rows');
  }
  return rows;
}

/** Ruta de la primera hoja según workbook.xml y sus relaciones; si falta algo, sheet1.xml. */
function firstSheetPath(workbook: string | null, rels: string | null): string {
  const rid = workbook?.match(/<sheet\b[^>]*\br:id="([^"]+)"/)?.[1] ?? workbook?.match(/<sheet\b[^>]*\bid="([^"]+)"/)?.[1];
  if (rid && rels) {
    for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
      if (m[1].match(/\bId="([^"]+)"/)?.[1] === rid) {
        const target = m[1].match(/\bTarget="([^"]+)"/)?.[1];
        if (target) return target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
      }
    }
  }
  return 'xl/worksheets/sheet1.xml';
}

/** Lee la primera hoja de un .xlsx. Lanza XlsxError con un código si el archivo no es válido. */
export async function readXlsx(input: ArrayBuffer | Uint8Array): Promise<string[][]> {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (b.length > XLSX_MAX_BYTES) throw new XlsxError('too_big');
  const entries = listZip(b);
  const total = entries.reduce((s, e) => s + e.size, 0);
  if (total > MAX_UNZIPPED * 2) throw new XlsxError('too_big');
  const byName = new Map(entries.map((e) => [e.name, e]));
  const get = async (name: string) => { const e = byName.get(name); return e ? readEntry(b, e) : null; };
  const path = firstSheetPath(await get('xl/workbook.xml'), await get('xl/_rels/workbook.xml.rels'));
  const sheet = await get(path);
  if (sheet == null) throw new XlsxError('no_sheet');
  const sharedXml = await get('xl/sharedStrings.xml');
  return parseSheet(sheet, sharedXml ? parseSharedStrings(sharedXml) : []);
}

/** Mensaje en castellano para cada código de error. */
export function xlsxErrorMessage(code: string): string {
  switch (code) {
    case 'too_big': return 'El archivo es demasiado grande (máximo 10 MB).';
    case 'too_many_rows': return `El archivo tiene más de ${XLSX_MAX_ROWS} filas: divídelo en varios.`;
    case 'no_sheet': return 'No encontramos ninguna hoja con datos en el Excel.';
    default: return 'No hemos podido leer el Excel. Ábrelo y guárdalo de nuevo como .xlsx o como CSV.';
  }
}
