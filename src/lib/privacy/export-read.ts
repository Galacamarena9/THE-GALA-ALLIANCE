/**
 * Lectura completa de una sección de la descarga RGPD. La API devuelve como mucho un número fijo de filas por
 * consulta (1.000 por defecto en Supabase): sin esto, una sección larga (eventos, notificaciones, mensajes) salía
 * cortada sin avisar. Nunca se entrega una sección incompleta como si estuviera completa.
 */
export const EXPORT_SECTION_ERROR = 'No se pudo leer esta sección; vuelve a intentarlo o escríbenos a contact@thegalaalliance.com.';
export const EXPORT_SECTION_TOO_LARGE = 'Esta sección es demasiado grande para la descarga directa; pídela en contact@thegalaalliance.com.';

export type ExportPage<T> = { data: T[] | null; error: unknown; count?: number | null };
export type ExportSection<T> = T[] | { error: string };

/**
 * Tope de filas leídas por páginas en toda la descarga (se reparte entre las secciones largas). El Worker tiene
 * 128 MB: con 20.000 filas el pico medido (objetos más JSON con sangría) queda entre 30 y 80 MB según el tamaño de
 * cada fila; con 50.000 filas de texto mediano pasaba de 130 MB.
 */
export const EXPORT_MAX_PAGED_ROWS = 20_000;

export type ReadAllOptions<T> = {
  /** Clave única de la fila (las columnas de orden): quita las filas repetidas si la tabla cambia mientras se lee. */
  keyOf: (row: T) => string;
  /** Filas que aún pueden leerse por páginas en esta descarga; se descuenta el total de cada sección larga. */
  budget: { left: number };
};

/**
 * `first` pide la sección con el total (`count: 'exact'`). Si el total cabe en lo recibido, ya está: una sola
 * consulta es una foto coherente. Si no, se lee todo de nuevo por páginas del mismo tamaño ordenadas por una clave
 * única (`page(from, to)` debe ordenar) hasta una página incompleta. Si la tabla cambia mientras se lee, una fila
 * nueva puede repetir la última de la página anterior (se quita por la clave) y una borrada puede hacer saltar otra:
 * entonces faltan filas respecto al total y la sección dice que falló, en vez de salir incompleta.
 */
export async function readAllRows<T>(
  first: () => PromiseLike<ExportPage<T>>,
  page: (from: number, to: number) => PromiseLike<ExportPage<T>>,
  { keyOf, budget }: ReadAllOptions<T>,
): Promise<ExportSection<T>> {
  const r = await first();
  if (r.error) return { error: EXPORT_SECTION_ERROR };
  const rows = r.data ?? [];
  const total = r.count ?? rows.length;
  if (total <= rows.length) return rows;
  if (rows.length === 0) return { error: EXPORT_SECTION_ERROR };
  if (total > budget.left) return { error: EXPORT_SECTION_TOO_LARGE };
  budget.left -= total;
  const size = rows.length;
  const seen = new Set<string>();
  const all: T[] = [];
  for (let from = 0; ; from += size) {
    // Si la tabla no para de crecer mientras se lee, se corta: nunca más del doble del total inicial.
    if (from > 2 * total) return { error: EXPORT_SECTION_ERROR };
    const p = await page(from, from + size - 1);
    if (p.error) return { error: EXPORT_SECTION_ERROR };
    const chunk = p.data ?? [];
    for (const row of chunk) {
      const k = keyOf(row);
      if (!seen.has(k)) {
        seen.add(k);
        all.push(row);
      }
    }
    if (chunk.length < size) break;
  }
  return all.length >= total ? all : { error: EXPORT_SECTION_ERROR };
}
