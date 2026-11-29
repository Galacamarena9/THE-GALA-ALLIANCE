import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { WaitlistForm } from '@/components/waitlist/WaitlistForm';
import { getT } from '@/lib/i18n/server-t';
import { publicMeta } from '@/lib/seo/page-meta';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({
    title: tx('Lista de espera para agencias'),
    description: tx('Apunta a tu agencia al piloto de The Gala Alliance (baloncesto, fútbol y tenis, de Europa a la NCAA) y recibe la guía para agencias en 5 fases.'),
    path: '/lista-de-espera', locale: tx.locale,
  });
}

/** Lista de espera de agencias: el cliente que paga es la agencia deportiva (Europa → NCAA). */
export default async function WaitlistPage() {
  const tx = await getT();
  return (
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <PageHeader
          kicker={tx('Piloto para agencias')}
          title={tx('Lista de espera para agencias')}
          description={tx('Apunta a tu agencia al piloto de The Gala Alliance (baloncesto, fútbol y tenis, de Europa a la NCAA) y recibe la guía para agencias en 5 fases.')}
          photo="/media/agent-workspace-sm.webp"
        />
        <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-4 text-paper">
            <h2 className="font-display text-2xl">{tx('Qué recibes')}</h2>
            <ul className="list-disc space-y-2 pl-5 text-muted">
              <li>{tx('La guía «Guía para agencias: llevar talento europeo a la NCAA en 5 fases», imprimible en PDF, en cuanto confirmes tu email.')}</li>
              <li>{tx('Aviso cuando abramos el piloto y tu plaza, por orden de llegada.')}</li>
              <li>{tx('Nada más: no hay boletines ni cesión de datos.')}</li>
            </ul>
          </div>
          <section aria-labelledby="wl-title" className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
            <h2 id="wl-title" className="mb-4 font-display text-2xl text-paper">{tx('Apunta a tu agencia')}</h2>
            <WaitlistForm locale={tx.locale} idPrefix="wl-page" />
          </section>
        </div>
      </main>
      <PublicFooter locale={tx.locale} audience="agent" />
    </div>
  );
}
