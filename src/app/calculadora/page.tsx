import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { NetCostCalculator } from '@/components/NetCostCalculator';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { I18nProvider } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server-t';
import { publicMeta } from '@/lib/seo/page-meta';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({ title: tx('Calculadora de becas deportivas'), description: tx('Calcula el coste neto real de estudiar y competir en EE. UU. y compara hasta 5 ofertas.'), path: '/calculadora', locale: tx.locale });
}

export default async function PublicCalculator() {
  const tx = await getT();
  return (
    <I18nProvider locale={tx.locale}>
    <div lang={tx.locale}>
      <div className="no-print"><PublicHeader locale={tx.locale} /></div>
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <PageHeader kicker={tx('Calculadora · gratis, sin registro')} title={<>{tx('¿Cuánto vais a pagar')} <em>{tx('de verdad?')}</em></>} photo="/media/founder-entrance-sm.webp" />
        <NetCostCalculator />
      </main>
      <div className="no-print"><PublicFooter locale={tx.locale} /></div>
    </div>
    </I18nProvider>
  );
}
