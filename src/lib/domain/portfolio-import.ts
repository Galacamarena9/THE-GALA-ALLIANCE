/** Importar la cartera de la agencia desde Excel (.xlsx) o CSV. Lógica pura, sin dependencias. */
import { parseCsv } from './csv-import.ts';

export const PORTFOLIO_IMPORT_MAX = 200;

export interface PortfolioImportRow { full_name: string; email: string | null; sport: string | null; graduation_year: number | null }
export interface PortfolioImportResult { rows: PortfolioImportRow[]; errors: { line: number; message: string }[]; fatal?: string; lines?: number[] }

export type ImportField = keyof PortfolioImportRow;
/** Índice de columna de cada campo; -1 = no se importa. */
export type ColumnMap = Record<ImportField, number>;
export const IMPORT_FIELDS: { key: ImportField; label: string; required: boolean }[] = [
  { key: 'full_name', label: 'Nombre', required: true },
  { key: 'email', label: 'Email', required: false },
  { key: 'sport', label: 'Deporte', required: false },
  { key: 'graduation_year', label: 'Promoción', required: false },
];

export const normText = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
const ALIASES: Record<ImportField, string[]> = {
  full_name: ['nombre', 'name', 'atleta', 'athlete', 'jugador', 'jugadora', 'player', 'nombrecompleto', 'fullname', 'nombreyapellidos'],
  email: ['email', 'correo', 'mail', 'correoelectronico', 'emailaddress'],
  sport: ['deporte', 'sport'],
  graduation_year: ['promocion', 'graduacion', 'graduationyear', 'classof', 'ano', 'anograduacion', 'year', 'clase'],
};
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Columnas detectadas por el título (español o inglés). */
export function detectColumns(header: string[]): ColumnMap {
  const h = header.map(normText);
  const map = {} as ColumnMap;
  for (const f of IMPORT_FIELDS) map[f.key] = h.findIndex((x) => ALIASES[f.key].includes(x));
  return map;
}

/**
 * Valida una tabla (primera fila = títulos). `map` permite elegir a mano qué columna es cada campo;
 * lo que no se indique se detecta por el título. `lines` da la línea del archivo de cada fila válida.
 */
export function parsePortfolioTable(table: string[][], map: Partial<ColumnMap> = {}, thisYear = new Date().getFullYear()): PortfolioImportResult {
  if (table.length < 2) return { rows: [], errors: [], fatal: 'El archivo está vacío o solo tiene la fila de títulos.' };
  const col: ColumnMap = { ...detectColumns(table[0]), ...Object.fromEntries(Object.entries(map).filter(([, v]) => typeof v === 'number' && v >= -1)) };
  if (col.full_name < 0) return { rows: [], errors: [], fatal: 'Falta la columna «Nombre»: elige cuál es en el paso de columnas.' };
  const pick = (r: string[], k: ImportField) => (col[k] >= 0 ? (r[col[k]] ?? '').trim() : '') || null;
  const rows: PortfolioImportRow[] = [];
  const lines: number[] = [];
  const errors: PortfolioImportResult['errors'] = [];
  const seen = new Set<string>();
  let fatal: string | undefined;
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    if (rows.length >= PORTFOLIO_IMPORT_MAX) { fatal = `Solo se importan ${PORTFOLIO_IMPORT_MAX} atletas por archivo; divide el resto en otro.`; return; }
    const name = pick(r, 'full_name');
    if (!name || name.length < 2) return void errors.push({ line, message: 'Falta el nombre.' });
    const email = pick(r, 'email')?.toLowerCase() ?? null;
    if (email && !EMAIL_RE.test(email)) return void errors.push({ line, message: `El email «${email}» no es válido.` });
    const rawYear = pick(r, 'graduation_year');
    const year = rawYear ? Number(rawYear.replace(/\.0+$/, '').replace(/\D/g, '')) : null;
    if (rawYear && (!year || year < thisYear - 2 || year > thisYear + 8)) return void errors.push({ line, message: `La promoción «${rawYear}» no parece un año válido.` });
    const key = `${normText(name)}|${email ?? ''}`;
    if (seen.has(key)) return void errors.push({ line, message: `«${name}» está repetido en el archivo.` });
    seen.add(key);
    rows.push({ full_name: name.slice(0, 120), email, sport: pick(r, 'sport')?.slice(0, 60) ?? null, graduation_year: year });
    lines.push(line);
  });
  return { rows, errors, fatal, lines };
}

export function parsePortfolioCsv(text: string, thisYear = new Date().getFullYear()): PortfolioImportResult {
  return parsePortfolioTable(parseCsv(text), {}, thisYear);
}

/** Atleta que la agencia ya tiene (en cartera o con invitación abierta). */
export interface ExistingAthlete { full_name: string; email: string | null; graduation_year: number | null }
/**
 * Tipo de duplicado:
 * - `email`: mismo email → seguro, nunca se importa.
 * - `name_year`: mismo nombre y misma promoción → seguro, nunca se importa.
 * - `name`: mismo nombre y a una de las dos filas le falta la promoción → posible; la agencia decide.
 */
export type DuplicateKind = 'email' | 'name_year' | 'name';
export interface Duplicate { kind: DuplicateKind; match: string }

export function findDuplicates(rows: PortfolioImportRow[], existing: ExistingAthlete[]): (Duplicate | null)[] {
  const byEmail = new Map<string, string>();
  const byName = new Map<string, ExistingAthlete[]>();
  for (const e of existing) {
    if (e.email) byEmail.set(e.email.toLowerCase(), e.full_name);
    const k = normText(e.full_name);
    if (k) byName.set(k, [...(byName.get(k) ?? []), e]);
  }
  return rows.map((r) => {
    if (r.email && byEmail.has(r.email)) return { kind: 'email', match: byEmail.get(r.email)! };
    const same = byName.get(normText(r.full_name)) ?? [];
    if (same.some((e) => e.graduation_year != null && e.graduation_year === r.graduation_year)) return { kind: 'name_year', match: same[0].full_name };
    const loose = same.find((e) => e.graduation_year == null || r.graduation_year == null);
    return loose ? { kind: 'name', match: loose.full_name } : null;
  });
}

export const DUPLICATE_LABEL: Record<DuplicateKind, string> = {
  email: 'Ya tienes a alguien con este email',
  name_year: 'Ya tienes a alguien con este nombre y promoción',
  name: 'Posible duplicado: mismo nombre',
};

/** Qué filas se importan: los duplicados seguros nunca; los posibles solo si la agencia lo confirma. */
export function importable(dups: (Duplicate | null)[], includePossible: boolean): boolean[] {
  return dups.map((d) => !d || (d.kind === 'name' && includePossible));
}

export type ReportStatus = 'imported' | 'duplicate' | 'invalid' | 'skipped';
export interface ReportLine { line: number; name: string; status: ReportStatus; detail: string }
const STATUS_LABEL: Record<ReportStatus, string> = { imported: 'Importado', duplicate: 'Duplicado', invalid: 'Con errores', skipped: 'Sin importar' };

const csvCell = (s: string) => (/[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
/** Informe de importación descargable (CSV con ; para que Excel en español lo abra bien). */
export function importReportCsv(lines: ReportLine[]): string {
  const body = [...lines].sort((a, b) => a.line - b.line).map((l) => [String(l.line), l.name, STATUS_LABEL[l.status], l.detail].map(csvCell).join(';'));
  return '﻿' + ['Línea;Atleta;Resultado;Detalle', ...body].join('\r\n');
}

/** Tabla a CSV (para enviar al servidor lo leído de un .xlsx sin perder celdas). */
export function tableToCsv(table: string[][]): string {
  return table.map((r) => r.map((c) => (/[",\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n');
}

/** Mensaje listo para WhatsApp o email (español), neutro respecto a la NCAA: «acompañar», nunca «representar». */
export function inviteMessage(p: { athleteFirstName: string; agencyName: string; link: string }): string {
  return `Hola ${p.athleteFirstName}, soy de ${p.agencyName}. Para organizar tu proceso hacia EE. UU. usamos The Gala Alliance: tu perfil es tuyo, gratis, y tú decides qué compartes. Créalo o entra aquí: ${p.link}`;
}
