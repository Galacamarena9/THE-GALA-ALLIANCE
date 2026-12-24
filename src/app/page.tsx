import type { Metadata } from 'next';
import { I18nProvider } from '@/lib/i18n/client';
import { publicMeta } from '@/lib/seo/page-meta';
import { getT } from '@/lib/i18n/server-t';
import Link from 'next/link';
import { JsonLd } from '@/components/seo/JsonLd';
import { siteUrl } from '@/lib/env';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { BRAND } from '@/content/brand';
import { PLANS } from '@/content/plans';
import { createClient } from '@/lib/supabase/server';
import { MotionToggle } from '@/components/MotionToggle';

/*
 * Portada «Campaña» (dic-2026). Gala pidió una web que parezca hecha por un estudio, al nivel de las marcas deportivas
 * grandes. Lo que la sostiene: imagen a sangre, blanco y negro de verdad, una sola familia tipográfica (Archivo) cuyo eje
 * de anchura da la personalidad, pocas palabras y el producto real (capturas de /preview con datos de ejemplo).
 * Lo que se quitó a propósito: rótulos sobre los títulos, iconos decorativos, sellos, tarjetas idénticas y animaciones
 * en cada sección. Un único momento de movimiento: el titular de la portada al cargar.
 * Mensajes de Gala: el atleta encuentra «mi sitio seguro para darme a conocer»; la agencia, «todo lo que uso, conectado».
 */

const ATHLETE_POINTS = [
  { title: 'Te ven quienes deciden', text: 'Universidades de EE. UU., clubes y agencias verificadas. Tú decides qué se ve de tu perfil y nadie puede pagar para salir por delante de ti.' },
  { title: 'Solo te escriben organizaciones verificadas', text: 'Comprobamos su dominio oficial o su documentación antes de que puedan escribirte. Si eres menor, tu familia aprueba cada conversación antes de que empiece.' },
  { title: 'Tus datos, bajo tu control', text: 'Permisos con fecha de caducidad. Descarga y borrado cuando quieras.' },
  { title: 'Toda la información, a mano', text: 'El coste real de cada opción, la guía del proceso paso a paso y un test para ver qué te encaja.' },
];

const ATHLETE_TOOLS = [
  { href: '/calculadora', label: 'Calculadora de coste real' },
  { href: '/guia', label: 'Guía del proceso, con fuentes oficiales' },
  { href: '/test-opciones', label: 'Test de opciones' },
];

const AGENT_POINTS = [
  { title: 'Ofertas que encajan', text: 'Eliges al atleta y ves las becas y oportunidades que encajan, por qué encajan y qué falta saber.' },
  { title: 'Empiezas por tu Excel', text: 'Importas tu cartera desde un CSV y cada atleta acepta tu invitación. Tus notas internas no las ve otra agencia ni el propio atleta.' },
  { title: 'Una bandeja con contexto', text: 'Cada atleta y, si es menor, su familia en el mismo hilo, con la fase y los documentos al lado.' },
  { title: 'Cada papel, a tiempo', text: 'Expediente traducido, inglés, elegibilidad y visado: qué falta y para qué proceso.' },
];

/** Las cinco fases reales de cada proceso: es una secuencia, por eso aquí sí van numeradas. */
const STEPS = [
  { phase: 'Introducción', text: 'El perfil llega a los programas que encajan, con el vídeo y los datos que confirma el club.' },
  { phase: 'Evaluación', text: 'El cuerpo técnico revisa vídeo, estadísticas y expediente, y pregunta lo que falta.' },
  { phase: 'Visita o prueba', text: 'Llamadas y visitas, y pruebas solo donde la normativa las permite. Con la familia informada si el atleta es menor.' },
  { phase: 'Oferta', text: 'La beca y sus condiciones, con el coste real que queda por pagar.' },
  { phase: 'Decisión', text: 'Firma, elegibilidad y visado, con cada papel en su sitio.' },
];

const ROLES = [
  { name: 'Familias', promise: 'Para el atleta, siempre gratis. Si la familia quiere acompañamiento: Core (247 €) o Elite (497 €), de pago único.', cta: 'Cómo funciona para familias', href: '/para/familias' },
  { name: 'Clubes y academias', promise: 'Gratis durante el piloto. Confirmas los datos de tus jugadores y su perfil los muestra como verificados.', cta: 'Cómo funciona para clubes', href: '/para/clubes' },
  { name: 'Universidades y entrenadores', promise: 'Gratis durante el piloto. Los datos confirmados indican quién los ha confirmado.', cta: 'Cómo funciona para universidades', href: '/para/universidades' },
  { name: 'Marcas', promise: 'Colaboraciones con atletas mayores de edad, con entregables, exclusividad y territorio claros desde el principio.', cta: 'Ver cómo colaborar', href: '/para/marcas' },
];

/** «¿Cuánto cuesta?» con el precio que de verdad paga una agencia nueva (fundador mientras queden plazas). */
const COST_FOUNDER = 'Para atletas, 0 €, siempre. Las familias que quieran acompañamiento pueden contratar un servicio de pago único: Core, 247 €, o Elite, 497 €. Las agencias pagan una suscripción desde 47 €/mes más IVA. Universidades, clubes y entrenadores no pagan durante el piloto. Nunca cobramos comisión por atleta ni por contactar.';
const COST_LIST = 'Para atletas, 0 €, siempre. Las familias que quieran acompañamiento pueden contratar un servicio de pago único: Core, 247 €, o Elite, 497 €. Las agencias pagan una suscripción desde 79 €/mes más IVA. Universidades, clubes y entrenadores no pagan durante el piloto. Nunca cobramos comisión por atleta ni por contactar.';

const FAQ: [string, string][] = [
  ['¿Cuánto cuesta?', COST_FOUNDER],
  ['¿Qué deportes?', 'Fútbol, baloncesto, vóley, tenis, atletismo, natación, golf, hockey hierba, béisbol, sóftbol y pádel. El pádel no es deporte NCAA: sirve para clubes y academias.'],
  ['¿Es solo para la NCAA?', 'La NCAA es nuestro foco, y también hay NAIA, JUCO, clubes y academias europeas. El mismo Passport sirve para todos.'],
  ['¿Pagar da más visibilidad?', 'No. Nadie compra prioridad: el orden depende del encaje con lo que busca cada organización.'],
  ['¿Usar una agencia afecta a la elegibilidad NCAA?', 'Puede, si el acuerdo está mal planteado. Por eso en The Gala Alliance cada agencia confirma que sus tarifas no dependen de conseguir una beca ni de su importe, y el atleta solo la autoriza a compartir su perfil y acompañarle. Somos software: no representamos a atletas. Ante la duda, consulta con el departamento de cumplimiento de la universidad.'],
  ['¿Garantizáis una beca o un contrato?', 'No, y desconfía de quien lo haga. Organizamos la información y el proceso; la decisión es de la organización y de la familia.'],
  ['¿Es seguro para menores?', 'Está pensado para ello: solo contactan organizaciones verificadas y, si el atleta es menor, nadie puede escribirle hasta que su familia vincula su cuenta y aprueba el contacto. Con menos de 14 años el perfil empieza privado, cada atleta decide qué ve cada organización y no hay publicidad perfilada.'],
  ['¿Otras agencias ven a mis atletas?', 'No. Otra agencia no ve tu cartera ni tus notas internas, y el atleta tampoco ve tus notas. El Passport es del atleta: él decide qué ve cada organización.'],
];

/** Fuente pública de las cifras de la NCAA (QA web #15: cifra con fuente, fuente enlazada). */
const NCAA_SOURCE = 'https://www.ncaa.org/news/2025/3/18/media-center-march-madness-across-the-world-ncaa-basketballs-global-impact.aspx';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({ title: BRAND.metaTitle, description: tx(BRAND.metaDescription), path: '/', absolute: true, locale: tx.locale });
}

/** Precio de lista y precio fundador de un plan de agente, leídos del catálogo por su nombre interno (en castellano, nunca traducido). */
function agentPrices(name: string) {
  const plan = PLANS.find((x) => x.audience === 'agent' && x.name === name);
  const list = Number.parseInt(plan?.price ?? '', 10);
  const founder = Number.parseInt(/fundador:\s*(\d+)/.exec(plan?.priceNote ?? '')?.[1] ?? '', 10);
  return { list: Number.isFinite(list) ? list : null, founder: Number.isFinite(founder) ? founder : null };
}

export default async function Home({ searchParams }: { searchParams: Promise<{ cuenta?: string }> }) {
  const tx = await getT();
  /** Texto visible: «EE. UU.» nunca se parte en dos líneas. */
  const t = (k: string) => tx(k).replace(/EE\. UU\./g, 'EE. UU.');
  // QA: confirmación visible tras borrar la cuenta (antes se volvía a la portada sin aviso).
  const deleted = (await searchParams).cuenta === 'eliminada';
  // Precio fundador solo mientras queden plazas (el tope lo aplica la base de datos); si no se sabe, se muestra.
  const seats = await (async () => {
    try { const { data } = await (await createClient()).rpc('agency_founder_status'); return (data as { cap: number; taken: number; remaining: number }[] | null)?.[0] ?? null; } catch { return null; }
  })();
  const founderOpen = !(seats && seats.remaining <= 0);
  const faq = founderOpen ? FAQ : FAQ.map(([q, a]) => [q, a === COST_FOUNDER ? COST_LIST : a] as const);
  const eur = (n: number | null) => (n === null ? '—' : tx.locale === 'en' ? `€${n}` : `${n} €`);
  const prices = [
    { name: 'Agente', limit: '1 usuario y hasta 25 atletas', price: agentPrices('Agente') },
    { name: 'Agencia', limit: 'Hasta 5 usuarios y 100 atletas', price: agentPrices('Agencia') },
  ];
  const num = (n: number) => n.toLocaleString(tx.locale === 'en' ? 'en-US' : 'es-ES');
  return (
    <I18nProvider locale={tx.locale}>
      <div className="campaign relative overflow-x-clip" lang={tx.locale}>
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Organization', name: BRAND.name, url: siteUrl(), description: BRAND.secondary, slogan: BRAND.claim }} />
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND.name, url: siteUrl(), inLanguage: tx.locale }} />
        <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: tx(q), acceptedAnswer: { '@type': 'Answer', text: tx(a) } })) }} />
        <PublicHeader locale={tx.locale} overlay />

        <main id="main-content">
          {deleted && <p role="status" className="bg-black px-5 pb-3 pt-[4.75rem] text-center text-sm font-semibold text-white">{t('Tu cuenta se ha eliminado. Gracias por haber estado aquí.')}</p>}

          {/* Portada: el vídeo de noche a sangre y una sola frase enorme. */}
          <section aria-labelledby="hero-title" className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden bg-black text-white">
            <div className="absolute inset-0 -z-20" aria-hidden>
              <img src="/media/hero-bg-poster.jpg" alt="" className="h-full w-full object-cover" fetchPriority="high" />
              <video className="hero-video absolute inset-0 h-full w-full object-cover" autoPlay muted loop playsInline preload="metadata" poster="/media/hero-bg-poster.jpg">
                <source src="/media/hero-bg.mp4" type="video/mp4" />
              </video>
            </div>
            <div className="hero-shade absolute inset-0 -z-10" aria-hidden />
            <div className="mx-auto w-full max-w-[1400px] px-5 pb-10 pt-32 sm:px-8 lg:pb-14">
              <h1 id="hero-title" className="text-[clamp(5.75rem,15.5vw,15rem)]">
                <span className="rise"><span>{t('Que te vean.')}</span></span>
              </h1>
              <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="lede max-w-[34ch] text-[clamp(1.2rem,1.9vw,1.6rem)] text-white/90">{t('Tu perfil deportivo para llegar a universidades de EE. UU. Solo te escriben organizaciones verificadas. Gratis para atletas, siempre.')}</p>
                  <p className="mt-3 text-[15px] text-white/70">{t('Fútbol, baloncesto, vóley, tenis, natación, atletismo y más.')}</p>
                </div>
                <div className="flex flex-col items-start gap-4 lg:items-end">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href="/signup?role=athlete" className="pill pill-white">{t('Crear mi perfil gratis')}</Link>
                    <Link href="#agencias" className="pill pill-ghost">{t('Soy agente o agencia')}</Link>
                  </div>
                  <Link href="#para-quien" className="text-link text-[14px]">{t('Familias, clubes y universidades')}</Link>
                </div>
              </div>
              <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 text-[12px] text-white/60">
                <p>{t('Creado por Gala, exjugadora de la NCAA División I.')}</p>
                <div className="flex items-center gap-4"><p>{t('Imágenes ilustrativas')}</p><MotionToggle /></div>
              </div>
            </div>
          </section>

          {/* Atletas: el Passport como producto. */}
          <section id="atletas" aria-labelledby="atletas-title" className="scroll-mt-16 bg-white">
            <div className="mx-auto max-w-[1400px] px-5 pt-24 sm:px-8 lg:pt-36">
              <div className="mx-auto max-w-5xl text-center">
                <h2 id="atletas-title" className="text-[clamp(3.4rem,8vw,7.75rem)]">{t('Datos que tu club confirma. Contactos que tú decides.')}</h2>
                <p className="lede mx-auto mt-8 max-w-[46ch] text-[clamp(1.15rem,1.6vw,1.4rem)] text-c-steel">
                  {t('Tu Passport es tu perfil: vídeo, estadísticas, notas, nivel de inglés y lo que confirma tu club. Tú decides quién lo ve y hasta cuándo.')}
                </p>
                <div className="mt-9 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
                  <Link href="/signup?role=athlete" className="pill pill-black">{t('Crear mi perfil gratis')}</Link>
                  <Link href="/seguridad" className="text-link text-[15px]">{t('Cómo protegemos a menores y datos')}</Link>
                </div>
              </div>
              <figure className="mx-auto mt-16 max-w-6xl lg:mt-24">
                <div className="rounded-[28px] bg-c-fog px-4 pt-4 sm:px-10 sm:pt-10 lg:px-16 lg:pt-16">
                  <div className="shot rounded-b-none">
                    <img src={tx.locale === 'en' ? '/media/product-passport-en.webp' : '/media/product-passport.webp'} width={1600} height={1000} loading="lazy" className="block h-auto w-full" alt={t('Passport de una atleta en The Gala Alliance, con datos de ejemplo')} />
                  </div>
                </div>
                <figcaption className="mt-4 text-center text-[13px] text-c-steel">{t('Captura de la plataforma con datos de ejemplo.')}</figcaption>
              </figure>
            </div>
            <div className="mx-auto max-w-[1400px] px-5 pb-24 pt-16 sm:px-8 lg:pb-36 lg:pt-20">
              <dl className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {ATHLETE_POINTS.map((p, i) => (
                  <div key={p.title}>
                    <dt className="text-[19px] font-bold leading-snug">{t(p.title)}</dt>
                    <dd className="mt-2 text-[16px] leading-relaxed text-c-steel">
                      {t(p.text)}
                      {i === ATHLETE_POINTS.length - 1 ? (
                        <span className="mt-3 flex flex-col items-start gap-1.5">
                          {ATHLETE_TOOLS.map((tool) => <Link key={tool.href} href={tool.href} className="text-link text-[15px] text-black">{t(tool.label)}</Link>)}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-14 max-w-[60ch] text-[16px] text-c-steel">{t('Si tienes menos de 18 años, nadie puede escribirte hasta que tu madre, padre o tutor vincule su cuenta y apruebe el contacto. Con menos de 14, además, tu perfil empieza privado.')}</p>
            </div>
          </section>

          {/* Agencias: el sistema de trabajo, con la captura real y el precio fundador. */}
          <section id="agencias" aria-labelledby="agencias-title" className="scroll-mt-16 bg-black text-white">
            <div className="mx-auto max-w-[1400px] px-5 py-24 sm:px-8 lg:py-36">
              <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-end">
                <div>
                  <p className="text-[17px] font-semibold text-white">{t('Para agentes y agencias')}</p>
                  <h2 id="agencias-title" className="mt-5 text-[clamp(3.4rem,8vw,7.75rem)] text-white">{t('Del primer vídeo al visado, sin perder un correo.')}</h2>
                </div>
                <p className="lede max-w-[46ch] text-[clamp(1.1rem,1.5vw,1.3rem)] text-c-ash">
                  {t('El entrenador pidió el vídeo y nadie lo mandó. El expediente traducido llegó tarde. La familia pregunta por WhatsApp a las once de la noche. Aquí cada atleta tiene su proceso, sus papeles y su conversación en un solo sitio.')}
                </p>
              </div>
              <figure className="mt-16 lg:mt-24">
                <div className="shot">
                  <picture>
                    <source media="(max-width: 639px)" srcSet="/media/product-agency-mobile.webp" width={1080} height={1680} />
                    <img src="/media/product-agency.webp" width={1600} height={1000} loading="lazy" className="block h-auto w-full" alt={t('Panel de una agencia en The Gala Alliance, con datos de ejemplo')} />
                  </picture>
                </div>
                <figcaption className="mt-4 text-[13px] text-c-ash">{t('Captura del panel de agencia con datos de ejemplo.')}</figcaption>
              </figure>
              <dl className="mt-16 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {AGENT_POINTS.map((p) => (
                  <div key={p.title}>
                    <dt className="text-[19px] font-bold leading-snug">{t(p.title)}</dt>
                    <dd className="mt-2 text-[16px] leading-relaxed text-c-ash">{t(p.text)}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-20 grid gap-12 border-t border-white/25 pt-12 lg:grid-cols-[1fr_1.15fr] lg:items-end">
                <dl className="flex flex-wrap gap-x-14 gap-y-8">
                  {prices.map((p) => (
                    <div key={p.name}>
                      <dt className="text-[15px] text-c-ash">{t(p.name)}</dt>
                      <dd className="shout mt-3 text-[clamp(5rem,9vw,8.5rem)]">
                        {tx.locale === 'en' ? <><span className="mr-1 text-[0.42em]">€</span>{(founderOpen ? p.price.founder : p.price.list) ?? '—'}</> : <>{(founderOpen ? p.price.founder : p.price.list) ?? '—'}<span className="ml-1 text-[0.42em]">€</span></>}
                      </dd>
                      <dd className="mt-3 text-[14px] text-c-ash">{t('/mes + IVA')}{founderOpen && p.price.list !== null ? <> · <s>{eur(p.price.list)}</s> {t('precio de lista')}</> : null}</dd>
                      <dd className="mt-1 text-[14px] text-white">{t(p.limit)}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <h3 className="text-[22px]">{founderOpen ? t('Precio fundador para las 15 primeras agencias') : t('Precios de agencia')}</h3>
                  <p className="mt-3 max-w-[52ch] text-[16px] leading-relaxed text-c-ash">{founderOpen ? t('El precio fundador se mantiene mientras sigas suscrito. Sin cuota de alta, 30 días gratis, sin comisiones por atleta ni por contactar, y cancelas cuando quieras.') : t('Precio mensual sin cuota de alta. 30 días gratis, sin comisiones por atleta ni por contactar, y cancelas cuando quieras.')}</p>
                  <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-4">
                    <Link href="/signup?role=agent&plan=agent_solo" className="pill pill-white">{t('Probar 30 días gratis')}</Link>
                    <Link href="/demo/agente" className="pill pill-ghost">{t('Ver la demo sin registrarte')}</Link>
                    <Link href="/precios" className="text-link ml-5 text-[15px]">{t('Planes y precios')}</Link>
                  </div>
                  <p className="mt-6 text-[15px] text-c-ash">{t('¿Dudas antes de empezar? Escríbenos a')}{' '}<a href="mailto:contact@thegalaalliance.com" className="text-white underline underline-offset-4">contact@thegalaalliance.com</a></p>
                </div>
              </div>
            </div>
          </section>

          {/* El camino: la secuencia real de cinco fases. */}
          <section aria-labelledby="ruta-title" className="bg-white">
            <div className="mx-auto max-w-[1400px] px-5 py-24 sm:px-8 lg:py-36">
              <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
                <h2 id="ruta-title" className="text-[clamp(3.6rem,8.5vw,8.25rem)]">{t('De Europa a EE. UU., en cinco pasos.')}</h2>
                <p className="lede max-w-[44ch] text-[clamp(1.1rem,1.5vw,1.3rem)] text-c-steel">{t('Cada proceso pasa por las mismas cinco fases, y siempre está claro qué toca después.')}</p>
              </div>
              <ol className="mt-16 grid gap-10 sm:grid-cols-2 lg:mt-24 lg:grid-cols-5 lg:gap-0">
                {STEPS.map((s, i) => (
                  <li key={s.phase} className="border-t-[3px] border-black pt-5 lg:pr-8">
                    <span className="shout block text-[clamp(3.5rem,8.5vw,8rem)]" aria-hidden>{i + 1}</span>
                    <h3 className="mt-5 text-[20px]">{t(s.phase)}</h3>
                    <p className="mt-2 text-[16px] leading-relaxed text-c-steel">{t(s.text)}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* La fundadora. */}
          <section aria-labelledby="origen-title" className="bg-black text-white">
            <div className="grid lg:grid-cols-2">
              <div className="relative min-h-[62svh] lg:min-h-[88svh]">
                <img src="/media/founder-portrait.webp" alt={t('Gala, fundadora de The Gala Alliance, en la pista antes de un tiro libre')} loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[42%_30%]" />
              </div>
              <div className="flex flex-col justify-center px-5 py-20 sm:px-12 lg:px-16 lg:py-28">
                <h2 id="origen-title" className="max-w-[10ch] text-[clamp(3.6rem,7vw,7.25rem)] text-white">{t('Yo hice este camino sola.')}</h2>
                <p className="lede mt-9 max-w-[44ch] text-[1.25rem] text-white/90">
                  {t('Salí de España para jugar al baloncesto en la NCAA División I con beca completa. Sé lo que cuesta que alguien te vea desde el otro lado del Atlántico, lo que pesan los papeles y lo sola que se siente una familia en el proceso.')}
                </p>
                <p className="mt-5 max-w-[48ch] text-[17px] leading-relaxed text-c-ash">
                  {t('The Gala Alliance es lo que me habría gustado tener: una alianza honesta entre todos los que ayudan a un atleta a llegar.')}
                </p>
                <p className="mt-10 text-[17px] font-bold">Gala</p>
                <p className="text-[15px] text-c-ash">{t('Fundadora. Jugó en la NCAA División I con University of Evansville.')}</p>
              </div>
            </div>
          </section>

          {/* El momento: dos cifras de la NCAA, con su fuente. */}
          <section aria-labelledby="momento-title" className="bg-c-fog">
            <div className="mx-auto max-w-[1400px] px-5 py-24 sm:px-8 lg:py-36">
              <h2 id="momento-title" className="max-w-[13ch] text-[clamp(3.6rem,8vw,7.75rem)]">{t('El baloncesto universitario ya ficha en Europa.')}</h2>
              <figure className="mt-16 lg:mt-24">
                <dl className="grid gap-12 sm:grid-cols-2">
                  <div className="border-t-[3px] border-c-line pt-5">
                    <dt className="text-[17px]">2009-10</dt>
                    <dd className="shout mt-4 text-[clamp(6rem,17vw,15rem)] text-c-steel">{num(291)}</dd>
                  </div>
                  <div className="border-t-[3px] border-black pt-5">
                    <dt className="text-[17px]">2024-25</dt>
                    <dd className="shout mt-4 text-[clamp(6rem,17vw,15rem)]">{num(879)}</dd>
                  </div>
                </dl>
                <figcaption className="mt-10 max-w-[62ch] text-[17px] leading-relaxed text-c-steel">
                  {t('Jugadores y jugadoras europeos en el baloncesto de la NCAA División I')}. {t('Europa es la región fuera de EE. UU. que más jugadores aporta al baloncesto de División I')}.
                  <span className="mt-3 block text-[14px]">{t('Fuente:')}{' '}<a href={NCAA_SOURCE} className="underline underline-offset-2" rel="noopener" target="_blank">{t('NCAA, «March Madness across the world: NCAA basketball’s global impact» (18 de marzo de 2025)')}</a>.</span>
                </figcaption>
              </figure>
            </div>
          </section>

          {/* El resto de la alianza. */}
          <section id="para-quien" aria-labelledby="quien-title" className="scroll-mt-16 bg-white">
            <div className="mx-auto max-w-[1400px] px-5 py-24 sm:px-8 lg:py-36">
              <h2 id="quien-title" className="max-w-[16ch] text-[clamp(3.6rem,7.5vw,7.25rem)]">{t('También para familias, clubes y universidades.')}</h2>
              <ul className="mt-14 border-t border-black lg:mt-20">
                {ROLES.map((r) => (
                  <li key={r.name} className="border-b border-black">
                    <Link href={r.href} className="group grid gap-3 py-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_17rem] sm:items-center sm:gap-10">
                      <span className="shout text-[clamp(2.75rem,5vw,4.75rem)] transition-transform duration-300 group-hover:translate-x-2">{t(r.name)}</span>
                      <span className="text-[17px] leading-relaxed text-c-steel">{t(r.promise)}</span>
                      <span className="text-link w-fit text-[15px] sm:justify-self-end">{t(r.cta)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Preguntas frecuentes. */}
          <section aria-labelledby="faq-title" className="bg-c-fog">
            <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.5fr] lg:py-36">
              <h2 id="faq-title" className="text-[clamp(3.6rem,7vw,6.75rem)]">{t('Preguntas frecuentes')}</h2>
              <div className="border-t border-black">
                {faq.map(([q, a]) => (
                  <details key={q} className="group border-b border-black py-6">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between gap-6 text-[19px] font-bold">
                      {t(q)}
                      <span className="text-[28px] font-normal leading-none transition-transform duration-200 group-open:rotate-45" aria-hidden>+</span>
                    </summary>
                    <p className="mt-3 max-w-[64ch] text-[16px] leading-relaxed text-c-steel">{t(a)}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          {/* Cierre. */}
          <section aria-labelledby="cierre-title" className="relative isolate overflow-hidden bg-black text-white">
            <img src="/media/hero-bg-poster.jpg" alt="" aria-hidden loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />
            <div className="hero-shade absolute inset-0 -z-10" aria-hidden />
            <div className="mx-auto max-w-[1400px] px-5 py-28 sm:px-8 lg:py-44">
              <h2 id="cierre-title" className="max-w-[13ch] text-[clamp(4rem,10vw,10rem)] text-white">{t('El talento ya está en Europa. Que lo vean.')}</h2>
              <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
                <Link href="/signup?role=athlete" className="pill pill-white">{t('Crear mi perfil gratis')}</Link>
                <Link href="/signup?role=agent&plan=agent_solo" className="text-link text-[15px]">{t('Soy agente o agencia: probar 30 días gratis')}</Link>
              </div>
              <p className="mt-12 text-[12px] text-white/60">{t('Imágenes ilustrativas')}</p>
            </div>
          </section>
        </main>

        <PublicFooter locale={tx.locale} cta={false} />
      </div>
    </I18nProvider>
  );
}
