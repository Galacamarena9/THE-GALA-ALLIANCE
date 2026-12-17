import type { Metadata } from 'next';
import './globals.css';
import { CookieBanner } from '@/components/CookieBanner';
import { BRAND } from '@/content/brand';
import { siteUrl } from '@/lib/env';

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

// <html lang> se ajusta en el navegador antes de pintar (cookie del selector o idioma del navegador, la misma regla que
// pickLocale). No se lee en el servidor para que las páginas estáticas sigan siéndolo (CPU del plan gratis de Workers).
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Aplica el tema elegido antes de pintar (evita parpadeo). Preferencia de interfaz, sin datos personales. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js');try{var m=document.cookie.match(/(?:^|; )tga_lang=(es|en)(?:;|$)/),l=m?m[1]:((navigator.languages||[navigator.language||'']).map(function(x){return String(x).slice(0,2).toLowerCase()}).filter(function(x){return x==='es'||x==='en'})[0]||'es');document.documentElement.lang=l}catch(e){}try{var t=localStorage.getItem('tga_theme_v4');if(t==='dark'||t==='contrast')document.documentElement.dataset.theme=t}catch(e){}" }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
