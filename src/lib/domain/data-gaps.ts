/**
 * Partes de la cartera o de los procesos que no se han podido leer (la consulta devolvió error; no es lo mismo que «no hay filas»).
 * Los cargadores las devuelven en `failed` y cada pantalla lo dice en vez de dar por buena una lista vacía o un 0.
 */
export type DataGap = 'representaciones' | 'notas' | 'fichas' | 'procesos' | 'contactos' | 'equipo';

/** Texto para «No hemos podido cargar …». */
export const DATA_GAP_LABEL: Record<DataGap, string> = {
  representaciones: 'las representaciones',
  notas: 'las notas y seguimientos',
  fichas: 'las fichas de los atletas',
  procesos: 'los procesos',
  contactos: 'los contactos',
  equipo: 'el equipo de la agencia',
};

/** Añade `gap` a la lista si la consulta devolvió error (sin repetir). */
export function noteGap(list: DataGap[], gap: DataGap, error: unknown): void {
  if (error && !list.includes(gap)) list.push(gap);
}

/** Solo los huecos que afectan a una pantalla, en el orden en que se detectaron. */
export function gapsFor(failed: readonly DataGap[] | undefined, relevant: readonly DataGap[]): DataGap[] {
  return (failed ?? []).filter((g) => relevant.includes(g));
}
