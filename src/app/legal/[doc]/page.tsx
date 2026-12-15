import type { Metadata } from 'next';
import Link from 'next/link';
import { publicMeta } from '@/lib/seo/page-meta';
import { notFound } from 'next/navigation';
import { LEGAL, legalDoc } from '@/content/legal';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { PageHeader } from '@/components/ui';
import { getT } from '@/lib/i18n/server-t';

export function generateStaticParams() {
  return LEGAL.map((d) => ({ doc: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  const d = legalDoc(doc);
  if (!d) return { title: 'Legal', robots: { index: false, follow: true } };
  return publicMeta({ title: d.title, description: `${d.title} de The Gala Alliance: qué hacemos, con qué base y cómo ejercer tus derechos.`, path: `/legal/${d.slug}` });
}

const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/**
 * Textos legales (presentación dic-2026): cabecera «Estadio», índice de secciones y el resto de documentos a mano.
 * El texto de los documentos solo existe en castellano (borrador pendiente de revisión jurídica); el marco se traduce.
 */
export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const d = legalDoc(doc);
  if (!d) notFound();
  const tx = await getT();
  return (
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <PageHeader kicker={tx('Legal')} title={<span lang="es">{d.title}</span>} photo="/media/arena-bg-sm.webp"
          description={tx('Borrador pendiente de revisión jurídica. Última actualización: noviembre de 2026.')} />
        {tx.locale === 'en' && <p className="mb-6 rounded-2xl bg-surface p-4 text-sm text-muted ring-1 ring-line">{tx('Este documento solo está disponible en castellano por ahora.')}</p>}
        <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <nav aria-label={tx('En este documento')} className="rounded-2xl bg-surface p-4 ring-1 ring-line">
              <p className="kicker">{tx('En este documento')}</p>
              <ol className="mt-3 space-y-1 text-sm" lang="es">
                {d.sections.map((s) => <li key={s.heading}><a href={`#${slugify(s.heading)}`} className="block rounded-lg px-2 py-1.5 text-muted hover:bg-surface-2 hover:text-paper">{s.heading}</a></li>)}
              </ol>
            </nav>
            <nav aria-label={tx('Otros documentos')} className="mt-4 px-1">
              <p className="kicker">{tx('Otros documentos')}</p>
              <ul className="mt-3 space-y-1 text-sm" lang="es">
                {LEGAL.filter((x) => x.slug !== d.slug).map((x) => <li key={x.slug}><Link href={`/legal/${x.slug}`} className="inline-block py-1 text-muted underline-offset-4 hover:text-paper hover:underline">{x.title}</Link></li>)}
              </ul>
            </nav>
          </aside>
          <article className="max-w-3xl space-y-8 rounded-[20px] bg-surface p-6 ring-1 ring-line sm:p-10" lang="es">
            {d.sections.map((s) => (
              <section key={s.heading} id={slugify(s.heading)} className="scroll-mt-24">
                <h2 className="font-sans text-xl font-bold normal-case not-italic tracking-normal text-paper [font-stretch:100%]">{s.heading}</h2>
                {s.body.map((b) => <p key={b} className="mt-2 leading-relaxed text-muted">{b}</p>)}
              </section>
            ))}
          </article>
        </div>
      </main>
      <PublicFooter locale={tx.locale} />
    </div>
  );
}
