import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { OptionsQuiz } from '@/components/landing/OptionsQuiz';
import { I18nProvider } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server-t';
import { publicMeta } from '@/lib/seo/page-meta';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({ title: tx('Test de opciones: ¿tengo opciones de beca en EE. UU.?'), description: tx('Cuatro preguntas para ver dónde encajarías (NCAA, NAIA, JUCO), qué te haría subir de nivel y tu roadmap. Gratis y sin registro.'), path: '/test-opciones', locale: tx.locale });
}

/** Test de opciones (herramienta gratuita sin registro). Antes el enlace apuntaba a `/#test`, que no existía. */
export default async function OptionsTestPage() {
  const tx = await getT();
  return (
    <I18nProvider locale={tx.locale}>
    <div className="relative" lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
        <p className="text-sm font-semibold text-brass"><Link href="/herramientas" className="hover:underline">{tx('Herramientas')}</Link> · {tx('Test de opciones')}</p>
        <h1 className="mt-3 text-4xl text-paper sm:text-5xl">{tx('¿Tengo opciones de beca en EE. UU.?')}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{tx('Cuatro preguntas. Te decimos dónde encajarías, qué te haría subir de nivel y por dónde empezar. No guardamos tus respuestas.')}</p>
        <div className="mt-10"><OptionsQuiz /></div>
      </main>
      <PublicFooter locale={tx.locale} />
    </div>
    </I18nProvider>
  );
}
