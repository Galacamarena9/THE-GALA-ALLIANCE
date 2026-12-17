import type { Metadata } from 'next';
import './globals.css';
import { CookieBanner } from '@/components/CookieBanner';
import { BRAND } from '@/content/brand';
import { siteUrl } from '@/lib/env';
import { getLocale } from '@/lib/i18n/server';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: BRAND.metaTitle,
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.metaDescription,
  applicationName: BRAND.name,
  robots: { index: true, follow: true },
  // Vista previa al compartir (WhatsApp, LinkedIn, X). Imagen local, sin logos de terceros.
  openGraph: {
    type: 'website',
    siteName: BRAND.name,
    locale: 'es_ES',
    title: `${BRAND.name} · ${BRAND.claim}`,
    description: BRAND.secondary,
    images: [{ url: '/media/hero-bg-poster.jpg', alt: 'Deportistas entrenando de noche en una pista urbana iluminada · The Gala Alliance' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${BRAND.name} · ${BRAND.claim}`,
    description: BRAND.secondary,
    images: ['/media/hero-bg-poster.jpg'],
  },
};

// El idioma de la visita (cookie del selector o el del navegador) va en <html lang> desde el servidor, para lectores
// de pantalla y buscadores. Leer la cookie vuelve dinámica cada página.
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {/* Aplica el tema elegido antes de pintar (evita parpadeo). Preferencia de interfaz, sin datos personales. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js');try{var t=localStorage.getItem('tga_theme_v4');if(t==='dark'||t==='contrast')document.documentElement.dataset.theme=t}catch(e){}" }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
