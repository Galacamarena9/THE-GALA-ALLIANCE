import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, FileWarning, MessageCircleWarning, Users } from 'lucide-react';
import { I18nProvider } from '@/lib/i18n/client';
import { publicMeta } from '@/lib/seo/page-meta';
import { getT } from '@/lib/i18n/server-t';
import { JsonLd } from '@/components/seo/JsonLd';
import { siteUrl } from '@/lib/env';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { BRAND } from '@/content/brand';
import { AgentConsole } from '@/components/landing/bridge/AgentConsole';
import { ClosingBand, Faq, Kicker, PriceSummary, ProofStrip, SectionHead, TodayPreview, TrustList } from '@/components/marketing/Marketing';

/*
 * Portada v7 «Estadio» (4-dic-2026). En 5 segundos: qué es (The Global Sports Opportunity Network), para quién
 * (agencias pagan; atletas y familias, gratis) y qué hacer (tres llamadas). Inspirada en el artboard C: hero verde con
 * foto, CTAs, vista previa de la app y mercado abierto. Solo HTML + CSS: sin animaciones con JavaScript, así nada
 * queda oculto si el JS tarda o falla. Sin cifras de uso ni testimonios: lo único con número es la NCAA, con fuente.
 */

const PROBLEMS = [
  { Icon: MessageCircleWarning, title: 'Contactos y WhatsApp', text: 'Las oportunidades llegan a quien conoce a alguien. Perfiles en PDF, vídeos sueltos y veinte chats abiertos por atleta.' },
  { Icon: FileWarning, title: 'Información desigual', text: 'La universidad no puede comprobar los datos del atleta y la familia no ve el coste real, los plazos ni las normas NCAA.' },
  { Icon: Users, title: 'Familias perdidas', text: 'Un proceso en otro idioma, con visados, exámenes y ofertas que caducan, y nadie que lo explique con claridad.' },
];

const ANSWERS = [
  { title: 'Un perfil verificado', text: 'El Passport del atleta, con datos confirmados por su club y el origen de cada dato a la vista.' },
  { title: 'Cada proceso en 5 fases', text: 'Introducción, evaluación, visita o prueba, oferta y decisión: quién lo lleva y qué toca hoy.' },
  { title: 'La familia, en el circuito', text: 'El coste real de cada opción y nada compartido sin su permiso. Con menores, nada sin la firma del tutor.' },
];

const AGENT_POINTS = [
  { n: '01', title: 'Tu cartera en un sitio', text: 'Importa atletas y contactos desde Excel (CSV), con el consentimiento de cada atleta.' },
  { n: '02', title: 'Cada proceso, en 5 fases', text: 'Cada tarjeta dice qué toca, a quién le toca y para cuándo. Lo vencido sale primero.' },
  { n: '03', title: 'Una bandeja con contexto', text: 'Cada atleta y, si es menor, su familia en el mismo hilo, con la fase y los documentos al lado.' },
  { n: '04', title: 'Papeles sin sustos', text: 'Expediente traducido, inglés, elegibilidad y visado: qué falta y para qué proceso.' },
];

const ROLES = [
  { key: 'atletas', name: 'Atletas', kicker: 'Gratis siempre', promise: 'Un Passport verificado ante universidades, clubes y marcas, juegues en la liga que juegues.', img: '/media/hero-athletes-sm.webp' },
  { key: 'familias', name: 'Familias', kicker: 'Con vuestra firma', promise: 'El proceso, los plazos y el coste real de cada opción. Nada se comparte sin vuestro permiso.', img: '/media/founder-entrance-sm.webp' },
  { key: 'clubes', name: 'Clubes', kicker: 'Clubes y academias', promise: 'Confirma los datos de tus jugadores y organiza tus pruebas. Gratis en el piloto.', img: '/media/club-training-sm.webp' },
  { key: 'universidades', name: 'Universidades', kicker: 'Programas NCAA, NAIA y JUCO', promise: 'Talento europeo con datos comprobables y una agencia verificada al otro lado.', img: '/media/university-campus-sm.webp' },
];

const MARKET = [
  { org: 'NCAA D1', title: 'Beca de fútbol masculino', meta: 'Universidad de ejemplo · Mediocentro · 2027', value: '18.000 US$/año', tag: 'Beca', img: '/media/university-campus-sm.webp' },
  { org: 'Club verificado', title: 'Prueba de selección · Showcase', meta: 'Valencia · Baloncesto · Sub-18', value: 'Gratis', tag: '12 plazas', img: '/media/club-training-sm.webp' },
  { org: 'NCAA D2', title: 'Beca parcial de baloncesto femenino', meta: 'College de ejemplo · Base · 2027', value: '12.000 US$/año', tag: 'Beca', img: '/media/arena-bg-sm.webp' },
];

const FAQ: [string, string][] = [
  ['¿Cuánto cuesta?', 'Para atletas es gratis para siempre. Las agencias tienen planes mensuales con precio fundador y las familias pueden contratar servicios de pago único. Todos los precios están publicados.'],
  ['¿Cobráis comisión por beca?', 'No. Las agencias pagan una suscripción mensual. Nunca cobramos por beca, por atleta ni por contactar.'],
  ['¿Es solo para la NCAA?', 'La NCAA es nuestro foco, y también hay NAIA, JUCO, clubes y academias europeas. El mismo Passport sirve para todos.'],
  ['¿Pagar da más visibilidad?', 'No. Nadie compra prioridad: el orden depende del encaje con lo que busca cada organización.'],
  ['¿Usar una agencia afecta a la elegibilidad NCAA?', 'Puede, si el acuerdo está mal planteado. Por eso en The Gala Alliance cada agencia confirma que sus tarifas no dependen de conseguir una beca ni de su importe, y el atleta solo la autoriza a compartir su perfil y acompañarle. Somos software: no representamos a atletas. Ante la duda, consultad con el departamento de cumplimiento de la universidad.'],
  ['¿Garantizáis una beca o un contrato?', 'No, y desconfía de quien lo haga. Organizamos la información y el proceso; la decisión es de la organización y de la familia.'],
  ['¿Es seguro para menores?', 'Sí, por diseño: perfiles privados, contacto solo de organizaciones verificadas, la familia siempre en el circuito y sin publicidad perfilada.'],
];

/** Fuente pública de las cifras de la NCAA (QA web #15: cifra con fuente, fuente enlazada). */
const NCAA_SOURCE = 'https://www.ncaa.org/news/2025/3/18/media-center-march-madness-across-the-world-ncaa-basketballs-global-impact.aspx';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({ title: tx(BRAND.metaTitle), description: tx(BRAND.metaDescription), path: '/', absolute: true, locale: tx.locale });
}

const btnLime = 'inline-flex min-h-[52px] items-center gap-2 rounded-full bg-lime px-6 text-[15px] font-extrabold text-night transition-transform hover:-translate-y-0.5';
const btnWhite = 'inline-flex min-h-[52px] items-center rounded-full bg-white px-6 text-[15px] font-extrabold text-night transition-transform hover:-translate-y-0.5';
const btnGhost = 'group inline-flex min-h-[52px] items-center gap-2 rounded-full border-[1.5px] border-white/60 px-5 text-[15px] font-bold text-white transition-colors hover:border-white';

export default async function Home({ searchParams }: { searchParams: Promise<{ cuenta?: string }> }) {
  const tx = await getT();
  // QA: confirmación visible tras borrar la cuenta (antes se volvía a la portada sin aviso).
  const deleted = (await searchParams).cuenta === 'eliminada';
  const locale = tx.locale;
  return (
    <I18nProvider locale={locale}>
      <div className="relative overflow-x-clip bg-ink" lang={locale}>
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Organization', name: BRAND.name, url: siteUrl(), description: tx(BRAND.secondary), slogan: BRAND.claim }} />
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND.name, url: siteUrl(), inLanguage: locale }} />
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: tx(q), acceptedAnswer: { '@type': 'Answer', text: tx(a) } })) }} />
        <PublicHeader locale={locale} />

        <main id="main-content">
          {deleted && <p role="status" className="bg-night px-5 py-3 text-center text-sm font-semibold text-lime">{tx('Tu cuenta se ha eliminado. Gracias por haber estado aquí.')}</p>}
          {/* 1 · Hero (artboard C): qué es, para quién y qué hacer, con la app a la vista. */}
          <section aria-labelledby="hero-title" className="mx-auto max-w-7xl px-3 pt-3 sm:px-6 sm:pt-5">
            <div className="relative isolate overflow-hidden rounded-[28px] bg-night">
              <img src="/media/club-training.webp" srcSet="/media/club-training-sm.webp 720w, /media/club-training.webp 1280w" sizes="(min-width: 1280px) 1280px, 100vw" alt="" width={1280} height={853} className="absolute inset-0 -z-20 h-full w-full object-cover" fetchPriority="high" />
              <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(11_61_46/0.96)_0%,rgb(11_61_46/0.86)_48%,rgb(11_61_46/0.35)_100%)] max-lg:bg-[linear-gradient(180deg,rgb(11_61_46/0.8)_0%,rgb(11_61_46/0.96)_60%)]" aria-hidden />
              <div className="court-lines absolute inset-0 -z-10 opacity-[0.06]" aria-hidden />
              <div className="grid items-center gap-10 px-6 pb-8 pt-9 sm:px-12 sm:pt-14 lg:grid-cols-[1.3fr_1fr] lg:gap-12 lg:pb-12">
                <div className="night-scope min-w-0 text-white">
                  <p className="stadium-tag" lang="en">{BRAND.network}</p>
                  <h1 id="hero-title" className="mt-5 text-[clamp(1.85rem,8.4vw,3.1rem)] leading-[0.92] text-white lg:text-[2.6rem] xl:text-[3.3rem]" lang="en">
                    {BRAND.claim.split('. ')[0]}.{' '}<br /><em>{BRAND.claim.split('. ')[1]}</em>
                  </h1>
                  <p className="mt-5 max-w-[560px] text-lg leading-relaxed text-[#dcebe3] sm:text-xl">
                    {tx('La plataforma de reclutamiento deportivo de Europa a la NCAA. Las agencias llevan cada atleta y cada universidad en un solo sitio; atletas y familias entran gratis, con un perfil verificado y el control de sus datos.')}
                  </p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link href="/para/agentes" className={btnLime}>{tx('Soy agencia · 30 días gratis')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
                    <Link href="/signup?role=athlete" className={btnWhite}>{tx('Soy atleta · gratis')}</Link>
                    <Link href="/demo/agente" className={btnGhost}>{tx('Ver la demo')} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden /></Link>
                  </div>
                  <p className="mt-5 text-sm text-[#cfe3d9]">
                    {tx('También para')}{' '}
                    <Link href="/para/familias" className="font-bold text-white underline decoration-lime decoration-2 underline-offset-4">{tx('familias')}</Link>,{' '}
                    <Link href="/para/universidades" className="font-bold text-white underline decoration-lime decoration-2 underline-offset-4">{tx('universidades')}</Link>{' '}{tx('y')}{' '}
                    <Link href="/para/coaches" className="font-bold text-white underline decoration-lime decoration-2 underline-offset-4">{tx('coaches')}</Link>.
                  </p>
                </div>
                <div className="hidden min-w-0 lg:block lg:pr-2">
                  <TodayPreview locale={locale} className="ml-auto max-w-[440px] rotate-[-1deg]" />
                </div>
              </div>
              <div className="border-t border-white/15 px-6 py-5 text-white sm:px-12">
                <ProofStrip locale={locale} />
              </div>
            </div>
          </section>

          {/* 2 · El problema y la respuesta */}
          <section aria-labelledby="problema-title" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
            <SectionHead id="problema-title" kicker={tx('El problema')} title={<>{tx('El reclutamiento deportivo sigue yendo por')}{' '}<em>{tx('contactos y WhatsApp')}</em>.</>} />
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
              {PROBLEMS.map(({ Icon, title, text }) => (
                <li key={title} className="rounded-[20px] bg-surface p-6 ring-1 ring-line">
                  <Icon className="h-6 w-6 text-[#a3321c]" aria-hidden />
                  <h3 className="mt-4 text-lg font-bold text-paper">{tx(title)}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{tx(text)}</p>
                </li>
              ))}
            </ul>
            <div className="night-scope mt-4 rounded-[20px] bg-night p-6 text-white sm:p-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.08em] text-lime">{tx('Con The Gala Alliance')}</p>
              <ul className="mt-4 grid gap-6 md:grid-cols-3">
                {ANSWERS.map((a) => (
                  <li key={a.title}>
                    <p className="font-display text-xl leading-tight text-white">{tx(a.title)}</p>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{tx(a.text)}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 3 · Para agencias: quien paga, con el producto real y la demo sin registro */}
          <section id="agentes" aria-labelledby="agentes-title" className="scroll-mt-20 bg-surface-2">
            <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionHead id="agentes-title" kicker={tx('Para agentes y agencias')} title={<>{tx('Tu agencia, de Europa a la')}{' '}<em>NCAA</em>, {tx('en un solo sistema')}.</>}
                  lead={tx('Lo que hoy llevas en hojas de cálculo y WhatsApp: atletas, familias, universidades y cada papel, compartido con tu equipo.')} />
                <div className="flex flex-wrap gap-3">
                  <Link href="/demo/agente" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-night px-6 text-[15px] font-bold text-white hover:bg-brass-soft">{tx('Abrir la demo sin registro')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
                  <Link href="/para/agentes" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-line-strong bg-surface px-6 text-[15px] font-bold text-paper hover:border-brass">{tx('Ver todo para agencias')}</Link>
                </div>
              </div>
              <div className="night-scope mt-10 rounded-2xl"><AgentConsole /></div>
              <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                {AGENT_POINTS.map((p) => (
                  <li key={p.n}>
                    <span className="block font-display text-4xl leading-none text-transparent [-webkit-text-stroke:1.5px_var(--color-brass)]" aria-hidden>{p.n}</span>
                    <h3 className="mt-3 text-lg font-bold text-paper">{tx(p.title)}</h3>
                    <p className="mt-2 leading-relaxed text-muted">{tx(p.text)}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-10 inline-flex flex-wrap items-center gap-3 rounded-2xl bg-lime px-5 py-3 text-sm font-bold text-night">
                <span className="-skew-x-[10deg] bg-night px-2 py-0.5 text-xs uppercase text-lime">{tx('Precio fundador')}</span>
                {tx('Las 15 primeras agencias pagan 47 €/mes (Agente) o 119 €/mes (Agencia) de por vida, en lugar de 79 € y 199 €.')}
              </p>
            </div>
          </section>

          {/* 4 · Precios por público, a la vista */}
          <section id="precios-resumen" aria-labelledby="precios-title" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-16 sm:px-8 lg:py-24">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHead id="precios-title" kicker={tx('Precios claros')} title={<>{tx('La agencia paga.')}{' '}<em>{tx('El atleta, nunca.')}</em></>}
                lead={tx('Sin comisión por beca, por atleta ni por contactar. Nadie paga por salir primero.')} />
              <Link href="/precios" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brass hover:underline hover:underline-offset-4">{tx('Ver todos los planes')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
            <div className="mt-10"><PriceSummary locale={locale} /></div>
          </section>

          {/* 5 · Cada público, su página */}
          <section id="para-quien" aria-labelledby="quien-title" className="scroll-mt-20 bg-surface-2">
            <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
              <SectionHead id="quien-title" kicker={tx('Para toda la alianza')} title={<>{tx('Cada uno, en su')}{' '}<em>{tx('sitio')}</em>.</>}
                lead={tx('Comparten un mismo perfil verificado y un mismo proceso. Cada uno ve solo lo suyo.')} />
              <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {ROLES.map((r) => (
                  <li key={r.key}>
                    <Link href={`/para/${r.key}`} className="hover-lift group flex h-full flex-col overflow-hidden rounded-[20px] bg-surface ring-1 ring-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass">
                      <img src={r.img} alt="" loading="lazy" width={720} height={405} className="h-36 w-full object-cover" />
                      <div className="flex flex-1 flex-col p-5">
                        <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-brass">{tx(r.kicker)}</p>
                        <h3 className="mt-1 font-display text-[26px] leading-none text-paper" style={{ fontStretch: '100%' }}>{tx(r.name)}</h3>
                        <p className="mt-3 text-sm leading-relaxed text-muted">{tx(r.promise)}</p>
                        <span className="mt-auto inline-flex min-h-11 items-center gap-2 pt-4 text-sm font-bold text-paper group-hover:text-brass">
                          {tx('Ver cómo funciona')} <ArrowUpRight className="h-4 w-4" aria-hidden />
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm text-muted">{tx('¿Eres una marca?')}{' '}<Link href="/para/marcas" className="font-semibold text-paper underline decoration-brass underline-offset-4">{tx('Colaboraciones con atletas mayores de edad')}</Link>.</p>
            </div>
          </section>

          {/* 6 · Mercado abierto (artboard C): ejemplos, etiquetados como tales */}
          <section aria-labelledby="mercado-title" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <SectionHead id="mercado-title" kicker={tx('Mercado abierto')} title={<>{tx('Becas, pruebas y showcases de')}{' '}<em>{tx('organizaciones verificadas')}</em>.</>} />
              <Link href="/oportunidades" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brass hover:underline hover:underline-offset-4">{tx('Ver oportunidades publicadas')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {MARKET.map((o) => (
                <li key={o.title} className="overflow-hidden rounded-[20px] bg-surface ring-1 ring-line">
                  <img src={o.img} alt="" loading="lazy" width={720} height={405} className="h-36 w-full object-cover" />
                  <div className="p-5">
                    <div className="flex justify-between gap-2 text-xs font-extrabold uppercase text-night"><span>{tx(o.org)}</span><span className="shrink-0 rounded-md bg-lime px-2 py-0.5">{tx(o.tag)}</span></div>
                    <h3 className="mt-1.5 text-[17px] font-extrabold text-paper">{tx(o.title)}</h3>
                    <p className="text-[13px] text-muted">{tx(o.meta)}</p>
                    <p className="mt-3 font-display text-[22px] leading-none text-paper">{tx(o.value)}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-faint">{tx('Ejemplos ilustrativos: las ofertas reales las publican organizaciones verificadas dentro de la plataforma.')}</p>
          </section>

          {/* 7 · El momento: datos de la NCAA, con fuente */}
          <section aria-labelledby="momento-title" className="night-scope relative isolate overflow-hidden bg-night text-white">
            <div className="court-lines absolute inset-0 -z-10 opacity-[0.05]" aria-hidden />
            <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
              <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr] lg:items-end">
                <div>
                  <Kicker>{tx('El momento es ahora')}</Kicker>
                  <h2 id="momento-title" className="mt-3 text-[clamp(2rem,4.6vw,3.6rem)] text-white">{tx('Europa ya es la')}{' '}<em>{tx('cantera')}</em>{' '}{tx('de la NCAA.')}</h2>
                </div>
                <p className="max-w-lg text-lg leading-relaxed text-muted">{tx('Cada temporada llegan más europeos a las universidades de EE. UU. Lo difícil no es el talento: es que alguien lo vea, lo ordene y lo lleve hasta la firma.')}</p>
              </div>
              <ul className="mt-10 grid gap-8 border-t border-white/15 pt-8 md:grid-cols-3">
                <li><p className="font-display text-[clamp(3.2rem,7vw,5.5rem)] leading-none text-white">879</p><p className="mt-2 max-w-[28ch] text-sm text-muted">{tx('europeos en el baloncesto NCAA División I (2024-25)')}</p></li>
                <li><p className="font-display text-[clamp(3.2rem,7vw,5.5rem)] leading-none text-lime"><span aria-hidden>×3</span><span className="sr-only">{tx('El triple')}</span></p><p className="mt-2 max-w-[28ch] text-sm text-muted">{tx('que en 2009-10, cuando eran 291')}</p></li>
                <li><p className="font-display text-[clamp(3.2rem,7vw,5.5rem)] leading-none text-white">1.ª</p><p className="mt-2 max-w-[28ch] text-sm text-muted">{tx('Europa es la región fuera de EE. UU. que más jugadores aporta al baloncesto de División I')}</p></li>
              </ul>
              <p className="mt-8 text-xs text-faint">{tx('Fuente:')}{' '}<a href={NCAA_SOURCE} className="underline underline-offset-2 hover:text-white" rel="noopener" target="_blank">{tx('NCAA, «March Madness across the world: NCAA basketball’s global impact» (18 de marzo de 2025)')}</a>.</p>
            </div>
          </section>

          {/* 8 · Fundadora */}
          <section aria-labelledby="origen-title" className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[0.9fr_1fr] lg:py-24">
            <div className="relative overflow-hidden rounded-[22px]">
              <img src="/media/founder-entrance.webp" srcSet="/media/founder-entrance-sm.webp 720w, /media/founder-entrance.webp 1600w" sizes="(min-width: 1024px) 560px, 100vw" alt={tx('Gala, fundadora de The Gala Alliance, saltando a la pista en un partido de la NCAA')} loading="lazy" width={1600} height={1074} className="aspect-[4/3] h-full w-full object-cover object-[30%_center]" />
              <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-2xl bg-surface/95 px-4 py-3 shadow-[var(--shadow-elevated)]">
                <div><p className="text-xs text-faint">{tx('Fundadora · ex jugadora NCAA D-I')}</p><p className="font-bold text-paper">{tx('Gala · University of Evansville')}</p></div>
                <span className="font-display text-2xl text-brass">D1</span>
              </div>
            </div>
            <div>
              <Kicker>{tx('Por qué existe')}</Kicker>
              <h2 id="origen-title" className="mt-3 text-[clamp(2rem,4.6vw,3.6rem)] text-paper">{tx('Yo hice este')}{' '}<em>{tx('camino')}</em>{tx('. Sola.')}</h2>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">{tx('Salí de España para jugar al baloncesto en la NCAA División I con beca completa. Sé lo que cuesta que alguien te vea desde el otro lado del Atlántico, lo que pesan los papeles y lo sola que se siente una familia en el proceso.')}</p>
              <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted">{tx('The Gala Alliance es lo que me habría gustado tener: una alianza honesta entre todos los que ayudan a un atleta a llegar.')}</p>
              <p className="mt-6 font-display text-2xl text-brass">{tx('— Gala')}</p>
            </div>
          </section>

          {/* 9 · Confianza */}
          <section aria-labelledby="confianza-title" className="bg-surface-2">
            <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <SectionHead id="confianza-title" kicker={tx('Seguridad y confianza')} title={<>{tx('Seguro para menores')}{' '}<em>{tx('por diseño')}</em>.</>} />
                <Link href="/seguridad" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brass hover:underline hover:underline-offset-4">{tx('Cómo protegemos a menores y datos')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </div>
              <div className="mt-8"><TrustList locale={locale} /></div>
            </div>
          </section>

          {/* 10 · Preguntas frecuentes */}
          <section aria-labelledby="faq-title" className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.6fr] lg:py-24">
            <h2 id="faq-title" className="text-[clamp(2rem,4.6vw,3.6rem)] text-paper">{tx('Preguntas')}{' '}<em>{tx('claras')}</em></h2>
            <Faq items={FAQ} locale={locale} />
          </section>

          {/* 11 · Cierre */}
          <ClosingBand id="cierre-title"
            title={<>{tx('El talento ya está en Europa. Que lo')}{' '}<em>{tx('vean')}</em>.</>}
            primary={{ href: '/demo/agente', label: tx('Soy agente · ver la demo') }}
            secondary={{ href: '/signup?role=athlete', label: tx('Soy atleta · gratis') }} />
        </main>

        <PublicFooter locale={locale} audience="agent" />
      </div>
    </I18nProvider>
  );
}
