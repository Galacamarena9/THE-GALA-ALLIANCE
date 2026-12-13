import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { AUDIENCES, audienceBySlug } from '@/content/audiences';
import { getT } from '@/lib/i18n/server-t';
import { publicMeta } from '@/lib/seo/page-meta';
import { WaitlistForm } from '@/components/waitlist/WaitlistForm';

/** Foto de la banda «Estadio» por público (solo fotos propias de /public/media). */
const PARA_PHOTO: Record<string, string> = {
  atletas: '/media/hero-athletes-sm.webp', familias: '/media/founder-entrance-sm.webp', universidades: '/media/university-campus-sm.webp',
  coaches: '/media/club-training-sm.webp', clubes: '/media/club-training-sm.webp', agentes: '/media/agent-workspace-sm.webp', marcas: '/media/arena-bg-sm.webp',
};

export function generateStaticParams() {
  return AUDIENCES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = audienceBySlug(slug);
  if (!a) return { title: 'The Gala Alliance', robots: { index: false, follow: false } };
  const tx = await getT();
  return publicMeta({ title: tx(a.metaTitle), description: tx(a.metaDescription), path: `/para/${a.slug}`, locale: tx.locale });
}

/** Una página por audiencia: su problema, nuestra respuesta, lo que cuesta y UN camino claro (alta con su rol). */
export default async function ForAudiencePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = audienceBySlug(slug);
  if (!a) notFound();
  const tx = await getT();
  return (
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <PageHeader
          kicker={tx(a.kicker)}
          title={tx(a.title)}
          description={tx(a.lead)}
          photo={PARA_PHOTO[slug] ?? '/media/hero-athletes-sm.webp'}
          action={
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={a.primary.href} className="px-6 py-3" data-testid="audience-primary">{tx(a.primary.label)}</ButtonLink>
              {a.secondary && <ButtonLink href={a.secondary.href} variant="secondary" className="px-6 py-3">{tx(a.secondary.label)}</ButtonLink>}
            </div>
          }
        />
        <div className="mt-12 grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2">
          <div className="bg-ink p-7"><p className="text-xs uppercase tracking-wide text-faint">{tx('Hoy')}</p><p className="mt-2 text-lg text-muted">{tx(a.problem)}</p></div>
          <div className="bg-surface p-7"><p className="text-xs uppercase tracking-wide text-brass">{tx('Con The Gala Alliance')}</p><p className="mt-2 text-lg text-paper">{tx(a.answer)}</p></div>
        </div>
        <h2 className="mt-14 text-2xl text-paper">{tx('Tu espacio incluye')}</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {a.services.map((s) => <li key={s} className="rounded-xl border border-line bg-surface p-4 text-paper">{tx(s)}</li>)}
        </ul>
        <p className="mt-8 rounded-[var(--radius-card)] border border-line bg-surface p-5 text-paper" data-testid="audience-price">
          {tx(a.price)}{' '}<a href="/precios" className="font-semibold underline underline-offset-4">{tx('Ver todos los planes')}</a>
        </p>
        <p className="mt-6 text-sm text-muted">{tx('Además: oportunidades publicadas por organizaciones verificadas, guía del proceso con fuentes oficiales, calculadora del coste real y mensajes seguros.')}</p>
        {slug === 'agentes' && (
          <section id="lista-de-espera" aria-labelledby="para-wl" className="mt-14 grid gap-6 rounded-[var(--radius-card)] border border-line bg-surface p-6 lg:grid-cols-[1fr_1.5fr] sm:p-8" data-testid="agents-waitlist">
            <div>
              <p className="kicker">{tx('¿Aún no quieres empezar la prueba?')}</p>
              <h2 id="para-wl" className="mt-2 font-display text-2xl text-paper">{tx('Recibe la guía para agencias y las novedades del piloto')}</h2>
              <p className="mt-3 text-muted">{tx('Baloncesto, fútbol y tenis, de Europa a la NCAA. Al confirmar tu email recibes la guía para agencias en 5 fases.')}</p>
            </div>
            <WaitlistForm locale={tx.locale} idPrefix="wl-agents" />
          </section>
        )}
        <div className="mt-10 flex flex-wrap gap-3">
          <ButtonLink href={a.primary.href} className="px-6 py-3">{tx(a.primary.label)}</ButtonLink>
          <ButtonLink href="/guia" variant="secondary" className="px-6 py-3">{tx('Leer la guía')}</ButtonLink>
        </div>
      </main>
      <PublicFooter locale={tx.locale} audience={a.footer} />
    </div>
  );
}
