/**
 * Exportaciones (auditoría Spec v3, H4) · reglas puras.
 * Un dato de un bloque del Passport solo sale en un archivo si el atleta lo permite (passport_field_policies.allow_export;
 * sin preferencia guardada = no). La base de datos decide los permisos; aquí solo se aplica la máscara.
 */
export type ExportFlags = { allow_physical: boolean; allow_videos: boolean; allow_stats: boolean };
export const NO_EXPORT: ExportFlags = { allow_physical: false, allow_videos: false, allow_stats: false };
/** Lo que se escribe en la celda cuando el atleta no ha permitido exportar ese dato (nunca una celda vacía muda). */
export const NOT_EXPORTABLE = 'Sin permiso del atleta';

type Masked<T> = Omit<T, 'height_cm' | 'has_video'> & {
  height_cm: number | null | typeof NOT_EXPORTABLE;
  has_video: boolean | null | typeof NOT_EXPORTABLE;
};

/** Sustituye lo que el atleta no permite exportar. Sin flags (atleta no visible o error) = nada. */
export function maskForExport<T extends { height_cm: number | null; has_video: boolean | null }>(row: T, flags: ExportFlags | undefined): Masked<T> {
  const f = flags ?? NO_EXPORT;
  return { ...row, height_cm: f.allow_physical ? row.height_cm : NOT_EXPORTABLE, has_video: f.allow_videos ? row.has_video : NOT_EXPORTABLE };
}

/** Texto de la columna «Vídeo» de un CSV: sí / no / sin permiso. */
export function videoCell(v: boolean | null | typeof NOT_EXPORTABLE, yes = 'sí', no = 'no'): string {
  return v === NOT_EXPORTABLE ? NOT_EXPORTABLE : v ? yes : no;
}

export const EXPORT_KINDS = ['agency_cases', 'agency_portfolio', 'recruit_shortlist', 'saved_list', 'personal_data', 'waitlist'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

/** Filas de un export JSON de datos personales: suma de registros de cada sección (las secciones con error cuentan 0). */
export function countExportRecords(sections: Record<string, unknown>): number {
  return Object.values(sections).reduce<number>((n, v) => n + (Array.isArray(v) ? v.length : 0), 0);
}
