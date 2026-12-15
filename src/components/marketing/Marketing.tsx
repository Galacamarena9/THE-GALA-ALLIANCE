import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, BadgeCheck, Check, HandCoins, HeartHandshake, Lock, Medal, ShieldCheck } from 'lucide-react';
import { PLANS } from '@/content/plans';
import { makeT } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

/*
 * Piezas de la web pública (diseño «Estadio», dic-2026). Solo HTML + CSS: sin JavaScript en el navegador.
 * Todo lo que afirman existe en el producto o en el catálogo de planes (src/content/plans.ts): nada de cifras
 * de uso, testimonios ni logos sin fuente. Las vistas de la app llevan siempre «datos de ejemplo».
 */

/** Antetítulo de sección con el dorsal flúor. */
export function Kicker({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`kicker ${className}`}>{children}</p>;
}

/** Cabecera de sección: antetítulo, titular de marcador y entradilla. */
export function SectionHead({ id, kicker, title, lead, className = '' }: { id: string; kicker: string; title: ReactNode; lead?: ReactNode; className?: string }) {
  return (
    <div className={`max-w-3xl ${className}`}>
      <Kicker>{kicker}</Kicker>
      <h2 id={id} className="mt-3 text-[clamp(1.9rem,4.2vw,3.4rem)] text-paper">{title}</h2>
      {lead ? <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{lead}</p> : null}
    </div>
  );
}

/** Precio de lista y precio fundador de un plan de agencia, leídos del catálogo (fuente única). */
export function agentPrices(code: 'agent_solo' | 'agent_team' | 'agent_scale') {
  const plan = PLANS.find((p) => p.code === code);
  const list = Number.parseInt((plan?.price ?? '').replace(/\D+/g, ' ').trim(), 10);
  const founder = Number.parseInt(/fundador:\s*(\d+)/.exec(plan?.priceNote ?? '')?.[1] ?? '', 10);
  return { plan, list: Number.isFinite(list) ? list : null, founder: Number.isFinite(founder) ? founder : null };
}

const planPrice = (code: string) => PLANS.find((p) => p.code === code)?.price ?? '';

/** Las cuatro promesas verificables de la marca (sustituyen al marcador «3 deportes · 6 actores»). */
export function ProofStrip({ locale, className = '' }: { locale: Locale; className?: string }) {
  const tx = makeT(locale);
  const items = [
    { Icon: Medal, text: tx('Fundada por una exjugadora NCAA D-I') },
    { Icon: HeartHandshake, text: tx('Gratis para atletas, siempre') },
    { Icon: HandCoins, text: tx('Sin comisión por beca') },
    { Icon: BadgeCheck, text: tx('Organizaciones verificadas por dominio') },
  ];
  return (
    <ul className={`grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] font-semibold sm:text-sm lg:grid-cols-4 ${className}`} aria-label={tx('Por qué confiar')}>
      {items.map(({ Icon, text }) => (
        <li key={text} className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lime text-night"><Icon className="h-4 w-4" aria-hidden /></span>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

const TODAY_STATS = [
  { n: 12, label: 'atletas', hot: false },
  { n: 4, label: 'necesitan atención', hot: true },
  { n: 7, label: 'ofertas que encajan', hot: false },
  { n: 2, label: 'ofertas vivas', hot: false },
];
const TODAY_TASKS = [
  { when: '3 días', tone: 'hot', title: 'Oferta de Harbor Tech caduca', meta: 'Sofía Martín · 18.000 US$/año' },
  { when: 'Vencido', tone: 'late', title: 'Pedir el expediente traducido', meta: 'Marcos Jiménez · College de ejemplo' },
  { when: 'Mañana', tone: 'calm', title: 'Llamada con el assistant coach', meta: 'Marcos Jiménez · 18:00' },
];

/**
 * Vista previa de la pantalla «Hoy» de la agencia, fiel a la app (/demo/agente la enseña de verdad).
 * Datos de ejemplo, siempre etiquetados.
 */
export function TodayPreview({ locale, className = '' }: { locale: Locale; className?: string }) {
  const tx = makeT(locale);
  return (
    <figure className={`rounded-[22px] bg-surface p-5 text-paper shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)] ring-1 ring-black/5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-night">{tx('Dentro de la app · Agencia')}</p>
        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-muted">{tx('datos de ejemplo')}</span>
      </div>
      <p className="mt-2 font-display text-[28px] leading-none text-paper">{tx('Hola, Carlos')}</p>
      <dl className="mt-4 grid grid-cols-2 gap-2">
        {TODAY_STATS.map((s) => (
          <div key={s.label} className={`flex flex-col-reverse rounded-xl p-2.5 ${s.hot ? 'bg-night' : 'bg-ink'}`}>
            <dt className={`text-[11px] leading-tight ${s.hot ? 'text-[#cfe3d9]' : 'text-muted'}`}>{tx(s.label)}</dt>
            <dd className={`font-display text-2xl leading-none ${s.hot ? 'text-lime' : 'text-paper'}`}>{s.n}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 divide-y divide-line">
        {TODAY_TASKS.map((t) => (
          <li key={t.title} className="flex items-center gap-3 py-3">
            <span className={`shrink-0 rounded-md px-2 py-1 font-display text-[12px] ${t.tone === 'hot' ? 'bg-lime text-night' : t.tone === 'late' ? 'bg-[#fde2dc] text-[#a3321c]' : 'bg-ink text-paper'}`}>{tx(t.when)}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-paper">{tx(t.title)}</p>
              <p className="truncate text-xs text-muted">{tx(t.meta)}</p>
            </div>
          </li>
        ))}
      </ul>
      <figcaption className="sr-only">{tx('Vista previa de la pantalla «Hoy» de una agencia con datos de ejemplo: atletas, avisos y las tareas del día.')}</figcaption>
    </figure>
  );
}

/** Resumen de precios por público, leído del catálogo de planes. */
export function PriceSummary({ locale }: { locale: Locale }) {
  const tx = makeT(locale);
  const solo = agentPrices('agent_solo');
  const team = agentPrices('agent_team');
  const cards = [
    {
      key: 'agencias', who: tx('Agencias'), big: solo.list !== null ? `${solo.list} €` : tx(planPrice('agent_solo')), unit: tx('/mes'), hot: true,
      lines: [
        `${tx('Agente')} ${tx(planPrice('agent_solo'))} · ${tx('Agencia')} ${tx(planPrice('agent_team'))}`,
        `${tx('Agencia grande')}: ${tx(planPrice('agent_scale')).toLowerCase()}`,
        solo.founder !== null && team.founder !== null ? tx(`Precio fundador de por vida para las 15 primeras: ${solo.founder} € y ${team.founder} €/mes`) : '',
        tx('30 días gratis · sin permanencia'),
      ].filter(Boolean),
      cta: { href: '/signup?role=agent&plan=agent_solo', label: tx('Probar 30 días gratis') },
    },
    {
      key: 'atletas', who: tx('Atletas'), big: tx(planPrice('athlete_free')), unit: tx('siempre'),
      lines: [tx('Passport, escaparate y candidaturas, gratis para siempre.'), tx('La visibilidad nunca se paga.')],
      cta: { href: '/signup?role=athlete', label: tx('Crear mi Passport gratis') },
    },
    {
      key: 'familias', who: tx('Familias'), big: tx(planPrice('family_core')), unit: tx('pago único'),
      lines: [tx('La cuenta de familia es gratis.'), `${tx('Core')} ${tx(planPrice('family_core'))} · ${tx('Elite')} ${tx(planPrice('family_elite'))}, ${tx('pago único y opcional')}`],
      cta: { href: '/precios#grp-personas', label: tx('Ver servicios para familias') },
    },
    {
      key: 'organizaciones', who: tx('Universidades, clubes y coaches'), big: tx('Gratis'), unit: tx('en el piloto'),
      lines: [tx('Perfil verificado, publicación de becas y pruebas y pipeline propio.')],
      cta: { href: '/para/universidades', label: tx('Ver para organizaciones') },
    },
  ];
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <li key={c.key} className={`flex flex-col rounded-[20px] p-6 ${c.hot ? 'night-scope bg-night text-white' : 'bg-surface ring-1 ring-line'}`}>
          <p className={`text-xs font-extrabold uppercase tracking-[0.08em] ${c.hot ? 'text-lime' : 'text-brass'}`}>{c.who}</p>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-[44px] leading-none text-paper">{c.big}</span>
            <span className="text-sm font-semibold text-muted">{c.unit}</span>
          </p>
          <ul className="mt-4 space-y-2 text-sm text-muted">
            {c.lines.map((l) => <li key={l} className="flex gap-2"><Check className={`mt-0.5 h-4 w-4 shrink-0 ${c.hot ? 'text-lime' : 'text-brass'}`} aria-hidden />{l}</li>)}
          </ul>
          <Link href={c.cta.href} className={`mt-auto inline-flex min-h-11 items-center gap-2 pt-6 text-sm font-bold ${c.hot ? 'text-lime' : 'text-paper'} hover:underline hover:underline-offset-4`}>
            {c.cta.label} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Tres garantías de confianza (menores, verificación y control de datos). */
export function TrustList({ locale }: { locale: Locale }) {
  const tx = makeT(locale);
  const items = [
    { Icon: HeartHandshake, title: tx('Menores protegidos'), text: tx('Perfiles privados y la familia siempre en el circuito.') },
    { Icon: ShieldCheck, title: tx('Solo organizaciones verificadas'), text: tx('Dominio oficial comprobado antes de contactar.') },
    { Icon: Lock, title: tx('Tú decides quién ve qué'), text: tx('Permisos con fecha de caducidad. Descarga y borrado cuando quieras.') },
  ];
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {items.map(({ Icon, title, text }) => (
        <li key={title} className="flex items-start gap-4 rounded-[20px] bg-surface p-5 ring-1 ring-line">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-night text-lime"><Icon className="h-5 w-5" aria-hidden /></span>
          <div>
            <h3 className="text-base font-bold text-paper">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Preguntas frecuentes con <details> nativo (sin JavaScript). */
export function Faq({ items, locale }: { items: [string, string][]; locale: Locale }) {
  const tx = makeT(locale);
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map(([q, a]) => (
        <details key={q} className="group py-5">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold text-paper [&::-webkit-details-marker]:hidden">
            {tx(q)}<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong text-brass transition-transform duration-300 group-open:rotate-45" aria-hidden>+</span>
          </summary>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">{tx(a)}</p>
        </details>
      ))}
    </div>
  );
}

/** Banda final verde con foto de estadio y dos llamadas. */
export function ClosingBand({ id, title, text, primary, secondary }: { id: string; title: ReactNode; text?: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section aria-labelledby={id} className="mx-auto max-w-7xl px-3 pb-16 sm:px-6">
      <div className="stadium px-6 py-14 text-center sm:px-12 sm:py-20" style={{ ['--stadium-photo' as string]: 'url(/media/arena-bg-sm.webp)' }}>
        <h2 id={id} className="mx-auto max-w-[18ch] text-[clamp(2rem,5vw,4rem)] text-white">{title}</h2>
        {text ? <p className="mx-auto mt-4 max-w-xl text-lg text-muted">{text}</p> : null}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={primary.href} className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-lime px-7 text-[15px] font-extrabold text-night transition-transform hover:-translate-y-0.5">
            {primary.label} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          {secondary ? (
            <Link href={secondary.href} className="inline-flex min-h-[52px] items-center rounded-full bg-white px-7 text-[15px] font-extrabold text-night transition-transform hover:-translate-y-0.5">{secondary.label}</Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
