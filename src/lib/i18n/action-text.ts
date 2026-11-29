import 'server-only';
import { getT } from './server-t';

/**
 * Resultado de una Server Action en el idioma de quien actúa. Las acciones escriben sus avisos en castellano (la clave
 * del diccionario); en inglés se traducen `error`, `message` y los errores de campo. En castellano no cambia nada.
 */
export async function localized<const R>(result: R): Promise<R> {
  if (!result || typeof result !== 'object') return result;
  const tx = await getT();
  if (tx.locale === 'es') return result;
  const o = result as Record<string, unknown>;
  const copy: Record<string, unknown> = { ...o };
  if (typeof o.error === 'string') copy.error = tx(o.error);
  if (typeof o.message === 'string') copy.message = tx(o.message);
  if (o.fieldErrors && typeof o.fieldErrors === 'object') {
    copy.fieldErrors = Object.fromEntries(Object.entries(o.fieldErrors as Record<string, unknown>).map(([k, v]) => [k, typeof v === 'string' ? tx(v) : v]));
  }
  return copy as R;
}
