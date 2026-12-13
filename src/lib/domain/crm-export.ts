/**
 * TGA A.3 · Exportar «Mis atletas» a CSV para Excel en español: separador «;», BOM UTF-8 y fin de línea CRLF.
 * Lógica pura. Exporta exactamente lo que ve el agente con sus filtros (vista, búsqueda, deporte, promoción,
 * país, representación y orden), todas las páginas. Solo columnas de CrmRow: nunca notas, mensajes,
 * emails, teléfonos ni identificadores internos.
 */
import { applyCrm, CRM_VIEWS, filterBase, sortCrm, type CrmFilters, type CrmRow } from './athletes-crm.ts';
import type { RepStatus } from './portfolio.ts';
import { NOT_EXPORTABLE, NO_EXPORT, type ExportFlags } from './export-policy.ts';

export const CSV_SEPARATOR = ';';
export const CSV_BOM = '﻿';
/** Tope de filas por exportación (la cartera de una agencia está muy por debajo). */
export const CRM_EXPORT_MAX = 5000;

const REP_TEXT: Record<RepStatus, string> = { active: 'Representado', requested: 'Propuesta pendiente', declined: 'Rechazada', ended: 'Finalizada' };

/**
 * H4 · Celda «Verificación» del CSV. Dice si hay vídeo solo si el atleta permite exportar sus vídeos
 * (allow_export); si no, «vídeo: Sin permiso del atleta», haya vídeo o no. Las stats validadas no son un bloque
 * con permiso de exportación propio y se mantienen.
 */
export function exportVerification(r: CrmRow, flags: ExportFlags = NO_EXPORT): string {
  const v = r.verificationFacts;
  if (!v || flags.allow_videos) return r.verification;
  return `${v.verifiedStats ? 'Stats validadas' : 'Datos declarados'} · vídeo: ${NOT_EXPORTABLE}`;
}

/** Columnas en el orden de la tabla. `get` decide qué sale de cada fila: nada fuera de esta lista se exporta. */
export const CRM_EXPORT_COLUMNS: { header: string; get: (r: CrmRow, flags: ExportFlags) => string | number | null }[] = [
  { header: 'Atleta', get: (r) => r.name },
  { header: 'Deporte', get: (r) => r.sport },
  { header: 'Posición', get: (r) => r.position },
  { header: 'País', get: (r) => r.country },
  { header: 'Promoción', get: (r) => r.intake },
  { header: 'Representación', get: (r) => REP_TEXT[r.rep] ?? r.rep },
  { header: 'Verificación', get: (r, flags) => exportVerification(r, flags) },
  { header: 'Recorrido', get: (r) => r.journey },
  { header: 'Siguiente acción', get: (r) => r.nextAction },
  { header: 'Plazo', get: (r) => r.nextDue },
  { header: 'Procesos abiertos', get: (r) => r.processes },
  { header: 'Ofertas vivas', get: (r) => r.offers },
  { header: 'Necesita atención', get: (r) => (r.attention > 0 ? 'Sí' : 'No') },
  { header: 'Última actividad', get: (r) => r.lastActivityAt?.slice(0, 10) ?? null },
  { header: 'Qué pasó', get: (r) => r.lastActivity },
];

/**
 * Celda segura para «;»: neutraliza fórmulas de Excel (=, +, -, @, tabulador, retorno) y entrecomilla si hay
 * separador, comillas, saltos de línea o espacios en los extremos.
 */
export function csvCellSemicolon(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'number' ? String(v) : v;
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Filas que exporta la vista actual: mismo filtro y orden que la pantalla, sin paginar. */
export function crmExportRows(rows: CrmRow[], f: CrmFilters): CrmRow[] {
  return sortCrm(filterBase(rows, f).filter((r) => r.segments.includes(f.view)), f.sort, f.dir).slice(0, CRM_EXPORT_MAX);
}

/** `flagsBy`: lo que cada atleta permite exportar (por id). Sin entrada para un atleta = no permite nada. */
export function crmToCsv(rows: CrmRow[], flagsBy: ReadonlyMap<string, ExportFlags> = new Map()): string {
  const lines = [
    CRM_EXPORT_COLUMNS.map((c) => csvCellSemicolon(c.header)),
    ...rows.map((r) => CRM_EXPORT_COLUMNS.map((c) => csvCellSemicolon(c.get(r, flagsBy.get(r.id) ?? NO_EXPORT)))),
  ];
  return CSV_BOM + lines.map((l) => l.join(CSV_SEPARATOR)).join('\r\n') + '\r\n';
}

/** Nombre del archivo: mis-atletas[-vista]-AAAA-MM-DD.csv (solo ASCII). */
export function crmExportFilename(f: CrmFilters, today: string): string {
  const view = f.view === 'all' ? '' : `-${(CRM_VIEWS.find((v) => v.id === f.view)?.label ?? f.view).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  return `mis-atletas${view}-${today}.csv`;
}

/** Comprobación: la exportación y la tabla cuentan lo mismo (total de la vista, sin paginar). */
export const crmVisibleTotal = (rows: CrmRow[], f: CrmFilters) => applyCrm(rows, f).total;
