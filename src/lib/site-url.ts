import 'server-only';
import { headers } from 'next/headers';
import { resolveSiteUrl } from '@/lib/env';

/** Origen de la petición actual (Cloudflare/OpenNext rellena host y x-forwarded-proto). */
export async function requestOrigin(): Promise<string | null> {
  try {
    const h = await headers();
    const host = (h.get('x-forwarded-host') ?? h.get('host') ?? '').split(',')[0].trim();
    if (!host) return null;
    const local = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i.test(host);
    const proto = (h.get('x-forwarded-proto') ?? '').split(',')[0].trim() || (local ? 'http' : 'https');
    return `${proto === 'http' ? 'http' : 'https'}://${host}`;
  } catch {
    return null;
  }
}

/** URL base para enlaces de correo y retornos de Stripe: la configurada o, si falta/es localhost, la de la visita. */
export async function requestSiteUrl(): Promise<string> {
  return resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL, SITE_URL: process.env.SITE_URL }, await requestOrigin());
}
