import type { Metadata } from 'next';
import { publicMeta } from '@/lib/seo/page-meta';
import { notFound } from 'next/navigation';
import { GUIDE, guideChapter } from '@/content/guide';
import { GuideArticle } from '@/components/GuideView';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { ButtonLink } from '@/components/ui';
import { localizeChapter } from '@/content/guide-en';
import { I18nProvider } from '@/lib/i18n/client';
import { getT } from '@/lib/i18n/server-t';

export function generateStaticParams() {
  return GUIDE.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tx = await getT();
  const found = guideChapter(slug);
  if (!found) return { title: tx('Guía'), robots: { index: false, follow: true } };
  const c = localizeChapter(found, tx.locale);
  return publicMeta({ title: c.title, description: c.summary, path: `/guia/${c.slug}`, locale: tx.locale });
}

export default async function PublicGuideChapter({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const chapter = guideChapter(slug);
  if (!chapter) notFound();
  const tx = await getT();
  return (
    <I18nProvider locale={tx.locale}>
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <GuideArticle chapter={chapter} base="/guia" locale={tx.locale} />
        <div className="mt-12 max-w-3xl rounded-[var(--radius-card)] border border-brass/40 bg-surface p-6">
          <p className="font-display text-xl text-paper">{tx('¿Y en tu caso?')}</p>
          <p className="mt-2 text-sm text-muted">{tx('Crea tu Passport gratis y Gala IA te dirá qué te falta, con tu roadmap según tu año de graduación.')}</p>
          <ButtonLink href="/signup?role=athlete" className="mt-4">{tx('Empezar gratis')}</ButtonLink>
        </div>
      </main>
      <PublicFooter locale={tx.locale} />
    </div>
    </I18nProvider>
  );
}
