/**
 * Lectura completa de una sección de la descarga RGPD. La API devuelve como mucho un número fijo de filas por
 * consulta (1.000 por defecto en Supabase): sin esto, una sección larga (eventos, notificaciones, mensajes) salía
 * cortada sin avisar. Nunca se entrega una sección incompleta como si estuviera completa.
 */
export const EXPORT_SECTION_ERROR = 'No se pudo leer esta sección; vuelve a intentarlo o pídela a privacidad.';

export type ExportPage<T> = { data: T[] | null; error: unknown; count?: number | null };
export type ExportSection<T> = T[] | { error: string };

/** Tope de filas por sección: por encima, se pide a privacidad (evita una descarga que no termina). */
export const EXPORT_MAX_ROWS = 50_000;

/**
 * `first` pide la sección con el total (`count: 'exact'`). Si el total cabe en lo recibido, ya está. Si no, se lee
 * todo de nuevo por páginas del mismo tamaño y en orden estable (`page(from, to)` debe ordenar), hasta el total.
 */
export async function readAllRows<T>(
  first: () => PromiseLike<ExportPage<T>>,
  page: (from: number, to: number) => PromiseLike<ExportPage<T>>,
  maxRows = EXPORT_MAX_ROWS,
): Promise<ExportSection<T>> {
  const r = await first();
  if (r.error) return { error: EXPORT_SECTION_ERROR };
  const rows = r.data ?? [];
  const total = r.count ?? rows.length;
  if (total <= rows.length) return rows;
  if (rows.length === 0 || total > maxRows) return { error: EXPORT_SECTION_ERROR };
  const size = rows.length;
  const all: T[] = [];
  for (let from = 0; from < total; from += size) {
    const p = await page(from, from + size - 1);
    if (p.error) return { error: EXPORT_SECTION_ERROR };
    const chunk = p.data ?? [];
    all.push(...chunk);
    if (chunk.length < size) break;
  }
  // Si faltan filas (se borraron mientras se leía), mejor pedir que se repita que entregar algo incompleto.
  return all.length >= total ? all : { error: EXPORT_SECTION_ERROR };
}
