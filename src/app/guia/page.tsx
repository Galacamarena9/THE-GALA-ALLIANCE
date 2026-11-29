import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { GuideIndex } from '@/components/GuideView';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { I18nProvider } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server-t';
import { publicMeta } from '@/lib/seo/page-meta';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({ title: tx('Guía: becas deportivas en EE. UU.'), description: tx('Divisiones, requisitos académicos, documentos, visado, coste real y lo que te vas a encontrar. Con fuentes oficiales.'), path: '/guia', locale: tx.locale });
}

export default async function PublicGuide() {
  const tx = await getT();
  return (
    <I18nProvider locale={tx.locale}>
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <PageHeader kicker={tx('Centro de información · gratis')} title={<>{tx('Todo lo que una familia necesita saber,')} <em>{tx('sin letra pequeña')}</em></>} photo="/media/university-campus-sm.webp"
          description={tx('Cada capítulo enlaza a su fuente oficial (NCAA, NAIA, Departamento de Estado de EE. UU.) y se revisa cada temporada.')} />
        <GuideIndex base="/guia" locale={tx.locale} />
      </main>
      <PublicFooter locale={tx.locale} />
    </div>
    </I18nProvider>
  );
}
