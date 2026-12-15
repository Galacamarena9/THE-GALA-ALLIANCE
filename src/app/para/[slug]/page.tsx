import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { AUDIENCES, audienceBySlug } from '@/content/audiences';
import { BRAND } from '@/content/brand';
import { getT } from '@/lib/i18n/server-t';
import { publicMeta } from '@/lib/seo/page-meta';
import { WaitlistForm } from '@/components/waitlist/WaitlistForm';
import { AgentConsole } from '@/components/landing/bridge/AgentConsole';
import { Faq, Kicker, ProofStrip, SectionHead, TodayPreview, TrustList } from '@/components/marketing/Marketing';

/** Foto de estadio por público (solo fotos propias de /public/media). */
const PARA_PHOTO: Record<string, [string, string]> = {
  atletas: ['/media/hero-athletes-sm.webp', '/media/hero-athletes.webp'],
  familias: ['/media/founder-entrance-sm.webp', '/media/founder-entrance.webp'],
  universidades: ['/media/university-campus-sm.webp', '/media/university-campus.webp'],
  coaches: ['/media/club-training-sm.webp', '/media/club-training.webp'],
  clubes: ['/media/club-training-sm.webp', '/media/club-training.webp'],
  agentes: ['/media/agent-workspace-sm.webp', '/media/agent-workspace.webp'],
  marcas: ['/media/arena-bg-sm.webp', '/media/arena-bg.webp'],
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

/**
 * Una página por público (dic-2026): qué ganas, cómo funciona en 3 pasos, qué incluye, cuánto cuesta y UN camino claro
 * (alta con su rol). En agencias, además, la app con datos de ejemplo y la demo sin registro.
 */
export default async function ForAudiencePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = audienceBySlug(slug);
  if (!a) notFound();
  const tx = await getT();
  const locale = tx.locale;
  const isAgent = slug === 'agentes';
  const [photoSm, photo] = PARA_PHOTO[slug] ?? PARA_PHOTO.atletas;
  return (
    <div lang={locale} className="overflow-x-clip">
      <PublicHeader locale={locale} />
      <main id="main-content">
        {/* Hero «Estadio» con foto, propuesta y alta */}
        <section aria-labelledby="para-title" className="mx-auto max-w-7xl px-3 pt-3 sm:px-6 sm:pt-5">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-night">
            <img src={photo} srcSet={`${photoSm} 720w, ${photo} 1280w`} sizes="(min-width: 1280px) 1280px, 100vw" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" fetchPriority="high" />
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(11_61_46/0.96)_0%,rgb(11_61_46/0.86)_50%,rgb(11_61_46/0.4)_100%)] max-lg:bg-[linear-gradient(180deg,rgb(11_61_46/0.82)_0%,rgb(11_61_46/0.96)_60%)]" aria-hidden />
            <div className={`grid items-center gap-10 px-6 pb-8 pt-9 sm:px-12 sm:pt-14 ${isAgent ? 'lg:grid-cols-[1.15fr_1fr]' : ''}`}>
              <div className="night-scope min-w-0 max-w-3xl text-white">
                <p className="stadium-tag">{tx(a.kicker)}</p>
                <h1 id="para-title" className="mt-5 text-[clamp(1.6rem,6.6vw,3.6rem)] leading-[0.95] lg:text-[clamp(2rem,4vw,3.6rem)] text-white">{tx(a.title)}</h1>
                <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#dcebe3]">{tx(a.lead)}</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href={a.primary.href} data-testid="audience-primary" className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-lime px-6 text-[15px] font-extrabold text-night transition-transform hover:-translate-y-0.5">
                    {tx(a.primary.label)} <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  {a.secondary && (
                    <Link href={a.secondary.href} className="inline-flex min-h-[52px] items-center rounded-full border-[1.5px] border-white/60 px-6 text-[15px] font-bold text-white transition-colors hover:border-white">{tx(a.secondary.label)}</Link>
                  )}
                </div>
              </div>
              {isAgent && <div className="hidden min-w-0 lg:block lg:pr-2"><TodayPreview locale={locale} className="ml-auto max-w-[420px] rotate-[-1deg]" /></div>}
            </div>
            <div className="border-t border-white/15 px-6 py-5 text-white sm:px-12"><ProofStrip locale={locale} /></div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          {/* Hoy / Con The Gala Alliance */}
          <section aria-label={tx('Antes y después')} className="mt-14 grid gap-4 md:grid-cols-2">
            <div className="rounded-[20px] bg-surface p-7 ring-1 ring-line">
              <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#a3321c]">{tx('Hoy')}</p>
              <p className="mt-3 text-lg leading-relaxed text-muted">{tx(a.problem)}</p>
            </div>
            <div className="night-scope rounded-[20px] bg-night p-7 text-white">
              <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-lime">{tx('Con The Gala Alliance')}</p>
              <p className="mt-3 text-lg leading-relaxed text-white">{tx(a.answer)}</p>
            </div>
          </section>

          {/* Cómo funciona */}
          <section aria-labelledby="pasos-title" className="mt-16">
            <SectionHead id="pasos-title" kicker={tx('Cómo funciona')} title={<>{tx('En')}{' '}<em>{tx('3 pasos')}</em></>} />
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {a.steps.map(([t, d], i) => (
                <li key={t} className="rounded-[20px] bg-surface p-6 ring-1 ring-line">
                  <span className="inline-block -skew-x-[10deg] bg-lime px-2.5 py-0.5 font-display text-lg text-night" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="mt-4 text-lg font-bold text-paper">{tx(t)}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{tx(d)}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* La app (solo agencias): prueba de valor con la demo real */}
          {isAgent && (
            <section aria-labelledby="app-title" className="mt-16">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionHead id="app-title" kicker={tx('La app, con datos de ejemplo')} title={<>{tx('Cada atleta con cada universidad, en')}{' '}<em>{tx('5 fases')}</em></>} />
                <Link href="/demo/agente" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-night px-6 text-[15px] font-bold text-white hover:bg-brass-soft">{tx('Abrir la demo sin registro')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </div>
              <div className="night-scope mt-8 rounded-2xl"><AgentConsole /></div>
            </section>
          )}

          {/* Qué incluye */}
          <section aria-labelledby="incluye-title" className="mt-16">
            <h2 id="incluye-title" className="text-[clamp(1.7rem,3.4vw,2.6rem)] text-paper">{tx('Tu espacio incluye')}</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {a.services.map((s) => (
                <li key={s} className="flex gap-3 rounded-2xl bg-surface p-4 text-paper ring-1 ring-line">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-night text-lime"><Check className="h-3.5 w-3.5" aria-hidden /></span>{tx(s)}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-muted">{tx('Además: oportunidades publicadas por organizaciones verificadas, guía oficial del proceso, calculadora del coste real y mensajes seguros.')}</p>
          </section>

          {/* Precio */}
          <section aria-labelledby="precio-title" className="mt-16 flex flex-col gap-5 rounded-[20px] bg-lime p-7 text-night sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="precio-title" className="text-2xl text-night">{tx('Lo que cuesta')}</h2>
              <p className="mt-2 max-w-2xl text-[17px] font-semibold" data-testid="audience-price">{tx(a.price)}</p>
            </div>
            <Link href="/precios" className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-night px-6 text-[15px] font-bold text-white">{tx('Ver todos los planes')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </section>

          {/* Confianza */}
          <section aria-labelledby="confianza-title" className="mt-16">
            <Kicker>{tx('Seguridad y confianza')}</Kicker>
            <h2 id="confianza-title" className="mt-3 text-[clamp(1.7rem,3.4vw,2.6rem)] text-paper">{tx('Tú decides quién ve qué')}</h2>
            <div className="mt-6"><TrustList locale={locale} /></div>
          </section>

          {/* Preguntas */}
          {a.faq.length > 0 && (
            <section aria-labelledby="faq-title" className="mt-16 grid gap-6 lg:grid-cols-[1fr_1.8fr]">
              <h2 id="faq-title" className="text-[clamp(1.7rem,3.4vw,2.6rem)] text-paper">{tx('Preguntas')}{' '}<em>{tx('claras')}</em></h2>
              <Faq items={a.faq} locale={locale} />
            </section>
          )}

          {isAgent && (
            <section id="lista-de-espera" aria-labelledby="para-wl" className="mt-16 grid gap-6 rounded-[20px] bg-surface p-6 ring-1 ring-line sm:p-8 lg:grid-cols-[1fr_1.5fr]" data-testid="agents-waitlist">
              <div>
                <Kicker>{tx('Piloto para agencias')}</Kicker>
                <h2 id="para-wl" className="mt-3 text-2xl text-paper">{tx('¿Aún no quieres darte de alta?')}</h2>
                <p className="mt-3 text-muted">{tx('Apúntate a la lista de espera del piloto (baloncesto, fútbol y tenis, de Europa a la NCAA). Al confirmar tu email recibes la guía para agencias en 5 fases.')}</p>
              </div>
              <WaitlistForm locale={locale} idPrefix="wl-agents" />
            </section>
          )}

          <div className="mb-16 mt-12 flex flex-wrap items-center gap-3">
            <Link href={a.primary.href} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-night px-6 text-[15px] font-bold text-white hover:bg-brass-soft">{tx(a.primary.label)} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            <Link href="/guia" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-line-strong px-6 text-[15px] font-bold text-paper hover:border-brass">{tx('Leer la guía')}</Link>
            <p className="text-sm text-muted" lang="en">{BRAND.network} · {BRAND.claim}</p>
          </div>
        </div>
      </main>
      <PublicFooter locale={locale} audience={a.footer} />
    </div>
  );
}
