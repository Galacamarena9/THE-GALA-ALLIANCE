import type { Metadata } from 'next';
import { GuideIndex } from '@/components/GuideView';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { I18nProvider } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server-t';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return {
    title: tx('Guía: becas deportivas en EE. UU.'),
    description: tx('Divisiones, requisitos académicos, documentos, visado, coste real y lo que te vas a encontrar. Con fuentes oficiales.'),
  };
}

export default async function PublicGuide() {
  const tx = await getT();
  return (
    <I18nProvider locale={tx.locale}>
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <p className="text-[13px] font-semibold text-brass">{tx('Centro de información · gratis')}</p>
        <h1 className="mt-3 max-w-3xl text-5xl text-paper">{tx('Todo lo que una familia necesita saber, sin letra pequeña')}</h1>
        <p className="mb-10 mt-4 max-w-2xl text-muted">{tx('Cada capítulo enlaza a su fuente oficial (NCAA, NAIA, Departamento de Estado de EE. UU.) y se revisa cada temporada.')}</p>
        <GuideIndex base="/guia" locale={tx.locale} />
      </main>
      <PublicFooter locale={tx.locale} />
    </div>
    </I18nProvider>
  );
}
