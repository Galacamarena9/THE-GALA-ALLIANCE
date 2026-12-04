/**
 * Variables de entorno públicas. Se validan en tiempo de ejecución para que un
 * despliegue mal configurado falle con un mensaje claro, no con un error opaco.
 */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copia .env.example a .env.local y rellénalas.',
    );
  }
  return { url, publishableKey };
}

export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
}

const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i;
const ORIGIN = /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/;

/**
 * URL pública del sitio, sin barra final.
 * 1) NEXT_PUBLIC_SITE_URL (se incrusta al compilar) o SITE_URL (variable en tiempo de ejecución, p. ej. Cloudflare).
 * 2) Si falta, o apunta a localhost pero la visita llega desde otra dirección (web publicada mal configurada),
 *    se usa el origen de la petición. Así los enlaces de los correos nunca mandan a «localhost» en producción.
 * Supabase solo acepta redirecciones de su lista (Redirect URLs), así que un Host falso no sirve para desviar enlaces.
 */
export function resolveSiteUrl(env: { NEXT_PUBLIC_SITE_URL?: string; SITE_URL?: string }, requestOrigin?: string | null): string {
  const configured = (env.NEXT_PUBLIC_SITE_URL || env.SITE_URL || '').trim().replace(/\/+$/, '');
  const origin = requestOrigin && ORIGIN.test(requestOrigin) ? requestOrigin.replace(/\/+$/, '') : null;
  if (configured && ORIGIN.test(configured) && !(LOCAL.test(configured) && origin && !LOCAL.test(origin))) return configured;
  return origin ?? (configured || 'http://localhost:3000');
}

/** Versión síncrona (metadatos, sitemap, enlaces para compartir). En flujos de auth y pagos usa requestSiteUrl(). */
export function siteUrl() {
  return resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL, SITE_URL: process.env.SITE_URL });
}
