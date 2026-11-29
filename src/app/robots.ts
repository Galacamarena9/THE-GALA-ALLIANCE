import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/env';

/** Páginas públicas indexables; nada privado (app, enlaces con token, perfiles de atletas) entra en buscadores. */
export default function robots(): MetadataRoute.Robots {
  // Launch Suite G9: fuera de producción (staging, piloto, workers.dev) nada se indexa.
  const prod = process.env.NEXT_PUBLIC_SITE_ENV === 'production';
  return {
    rules: { userAgent: '*', ...(prod ? { allow: '/' } : {}), disallow: [...(prod ? [] : ['/']), '/app/', '/api/', '/athletes/', '/r/', '/print/', '/invite/', '/difusion/', '/lista-de-espera/confirmar', '/baja', '/guia-agencias', '/join/', '/roster/', '/preview/', '/auth/', '/onboarding', '/mfa', '/reset-password'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
