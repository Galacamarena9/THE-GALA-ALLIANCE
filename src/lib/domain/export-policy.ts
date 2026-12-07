/**
 * Exportaciones (auditoría Spec v3, H4) · reglas puras.
 * Un dato de un bloque del Passport solo sale en un archivo si el atleta lo permite (passport_field_policies.allow_export;
 * sin preferencia guardada = no). La base de datos decide los permisos; aquí solo se aplica la máscara.
 */
export type ExportFlags = { allow_sport: boolean; allow_physical: boolean; allow_videos: boolean };
export type ShortlistExportFields = { height_cm: number | null; has_video: boolean | null };

export const NO_EXPORT: ExportFlags = { allow_sport: false, allow_physical: false, allow_videos: false };

/** Quita del archivo lo que el atleta no permite exportar. Sin flags (atleta fuera de la lista o error) = nada. */
export function maskForExport<T extends ShortlistExportFields>(row: T, flags: ExportFlags | undefined): T {
  const f = flags ?? NO_EXPORT;
  return { ...row, height_cm: f.allow_physical ? row.height_cm : null, has_video: f.allow_videos ? row.has_video : null };
}

export const EXPORT_KINDS = ['agency_cases', 'agency_portfolio', 'recruit_shortlist', 'saved_list', 'personal_data', 'waitlist'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

/** Filas de un export JSON de datos personales: suma de registros de cada sección (las secciones con error cuentan 0). */
export function countExportRecords(sections: Record<string, unknown>): number {
  return Object.values(sections).reduce<number>((n, v) => n + (Array.isArray(v) ? v.length : 0), 0);
}
