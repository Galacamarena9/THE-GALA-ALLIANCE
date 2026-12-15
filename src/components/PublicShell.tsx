import Link from 'next/link';
import { BadgeCheck, ChevronDown, Mail } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { MobileMenu } from '@/components/PublicMobileMenu';
import { AUDIENCES, type FooterAudience } from '@/content/audiences';
import { BRAND } from '@/content/brand';
import { ScrollSolid } from '@/components/landing/elite/Motion';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { makeT } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

/** Navegación pública (Master Plan 2.0): Oportunidades · Para quién · Herramientas · Recursos · Precios · Seguridad. */
const NAV = [
  { href: '/oportunidades', label: 'Oportunidades' },
  { href: '/herramientas', label: 'Herramientas' },
  { href: '/guia', label: 'Recursos' },
  { href: '/precios', label: 'Precios' },
  { href: '/seguridad', label: 'Seguridad' },
];

/**
 * Cabecera pública fija. Con `overlay` (portada) empieza transparente sobre la foto y se vuelve sólida al hacer scroll;
 * en el resto de páginas es sólida desde el principio y deja su hueco.
 */
/** `locale` solo en páginas traducidas (portada y precios); en el resto la cabecera sigue en castellano y sin selector. */
export function PublicHeader({ overlay = false, locale }: { overlay?: boolean; locale?: Locale }) {
  const tx = makeT(locale ?? 'es');
  const solid = 'border-b border-white/10 bg-black/85 backdrop-blur-md';
  return (
    <>
      <ScrollSolid className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-500 ${overlay ? 'border-b border-transparent' : solid}`} solidClass={solid}>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[100] focus:rounded-md focus:bg-lime focus:px-4 focus:py-2 focus:text-sm focus:text-night">
          {tx('Saltar al contenido')}
        </a>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo tone="light" />
          <nav aria-label={tx('Principal')} className="hidden flex-1 justify-center xl:flex">
            <ul className="flex items-center gap-1">
              <li>
                <Link href={NAV[0].href} className="rounded-lg px-3 py-2 text-[14px] font-medium text-white/80 transition-colors hover:text-white">{tx(NAV[0].label)}</Link>
              </li>
              <li className="group relative">
                <Link href="/#para-quien" className="flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-2 text-[14px] font-medium text-white/80 transition-colors hover:text-white group-focus-within:text-white">
                  {tx('Para quién')} <ChevronDown className="h-3.5 w-3.5 transition-transform group-hover:rotate-180" aria-hidden />
                </Link>
                {/* Desplegable accesible con ratón y teclado (focus-within), sin JavaScript. */}
                <div className="invisible absolute left-1/2 top-full z-50 w-[520px] -translate-x-1/2 pt-2 opacity-0 transition-all duration-200 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  <ul className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-2 shadow-[0_30px_60px_-24px_rgb(0_0_0/0.5)]">
                    {AUDIENCES.map((a) => (
                      <li key={a.slug}>
                        <Link href={`/para/${a.slug}`} className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-c-fog">
                          <span className="block text-sm font-semibold text-black">{tx(a.nav)}</span>
                          <span className="line-clamp-1 block text-xs text-c-steel">{tx(a.lead)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
              {NAV.slice(1).map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="rounded-lg px-3 py-2 text-[14px] font-medium text-white/80 transition-colors hover:text-white">
                    {tx(n.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden items-center gap-2 xl:flex">
            <Link href="/login" className="inline-flex h-11 items-center whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-white transition-colors hover:text-white/70">{tx('Iniciar sesión')}</Link>
            <Link href="/signup" className="pill pill-white !min-h-0 h-11 whitespace-nowrap !px-5 !text-[14px]">{tx('Empezar gratis')}</Link>
          </div>
          {locale && <LanguageSwitcher current={locale} className="lang-on-dark" />}
          <MobileMenu items={[...NAV.map((n) => ({ ...n, label: tx(n.label) })), { href: '/inversores', label: tx('Inversores') }, ...AUDIENCES.map((a) => ({ href: `/para/${a.slug}`, label: locale === 'en' ? `For ${tx(a.nav).toLowerCase()}` : `Para ${a.nav.toLowerCase()}` }))]} />
        </div>
      </ScrollSolid>
      {overlay ? null : <div className="h-16" aria-hidden />}
    </>
  );
}

/** Llamada final del pie según quién lee la página: cada audiencia, su alta (en las de agencias no se invita a crear un Passport). */
const FOOTER_CTA: Record<FooterAudience, { title: string; text: string; href: string; label: string }> = {
  athlete: { title: 'Empieza hoy, es gratis para atletas', text: 'Tu Passport en minutos. La visibilidad nunca se paga.', href: '/signup?role=athlete', label: 'Crear mi Passport' },
  agent: { title: 'Lleva tu agencia con un solo sistema', text: '30 días gratis. Sin comisión por atleta ni por contactar. Cancelas cuando quieras.', href: '/signup?role=agent&plan=agent_solo', label: 'Probar 30 días gratis' },
  family: { title: 'Acompaña el proceso con la información a la vista', text: 'Crear la cuenta de familia es gratis. Nada se comparte sin vuestro permiso.', href: '/signup?role=parent', label: 'Crear cuenta de familia' },
  club: { title: 'Da visibilidad a tus jugadores', text: 'Gratis durante el piloto para clubes y academias.', href: '/signup?role=coach', label: 'Registrar mi club' },
  university: { title: 'Talento europeo con datos comprobables', text: 'Gratis durante el piloto para universidades.', href: '/signup?role=university', label: 'Registrar mi universidad' },
  coach: { title: 'Encuentra talento con datos comparables', text: 'Gratis durante el piloto para coaches y scouts.', href: '/signup?role=coach', label: 'Crear cuenta de coach' },
  brand: { title: 'Colabora con atletas mayores de edad', text: 'Condiciones claras y revisión legal antes de cualquier campaña de pago.', href: '/signup?role=brand', label: 'Crear cuenta de marca' },
};

/** `cta={false}`: sin la llamada final, para páginas que ya terminan con la suya (la portada). */
export function PublicFooter({ locale, audience = 'athlete', cta: showCta = true }: { locale?: Locale; audience?: FooterAudience; cta?: boolean } = {}) {
  const tx = makeT(locale ?? 'es');
  const cta = FOOTER_CTA[audience];
  return (
    <footer className="bg-black text-white">
      {showCta && <div className="border-b border-white/15">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center">
          <div>
            <h3 className="mb-1 text-xl font-semibold text-white">{tx(cta.title)}</h3>
            <p className="text-[15px] text-c-ash">{tx(cta.text)}</p>
          </div>
          <Link href={cta.href} className="pill pill-white">
            {tx(cta.label)}
          </Link>
        </div>
      </div>}
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-10 px-6 py-14 md:grid-cols-5 md:gap-8">
        <div className="col-span-2 md:col-span-2">
          <Logo tone="light" />
          <p className="mt-5 text-sm font-semibold text-white">{tx(BRAND.network)}</p>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-c-ash">{tx(BRAND.secondary)}</p>
        </div>
        <nav aria-label={tx('Para quién')}>
          <h4 className="mb-4 text-sm font-semibold text-white">{tx('Para')}</h4>
          <ul className="space-y-2.5 text-sm">
            {AUDIENCES.map((a) => (
              <li key={a.slug}><Link href={`/para/${a.slug}`} className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx(a.nav)}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label={tx('Recursos')}>
          <h4 className="mb-4 text-sm font-semibold text-white">{tx('Recursos')}</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/oportunidades" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Oportunidades')}</Link></li>
            <li><Link href="/herramientas" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Herramientas gratuitas')}</Link></li>
            <li><Link href="/guia" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Guía del proceso, con fuentes oficiales')}</Link></li>
            <li><Link href="/test-opciones" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Test de opciones')}</Link></li>
            <li><Link href="/seguridad" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Seguridad y confianza')}</Link></li>
            <li><Link href="/calculadora" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Calculadora de coste real')}</Link></li>
            <li><Link href="/precios" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Planes y precios')}</Link></li>
            <li><Link href="/inversores" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Inversores')}</Link></li>
            <li><Link href="/signup" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Crear cuenta')}</Link></li>
          </ul>
        </nav>
        <nav aria-label={tx('Legal')}>
          <h4 className="mb-4 text-sm font-semibold text-white">{tx('Legal')}</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/legal/privacidad" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Privacidad')}</Link></li>
            <li><Link href="/legal/terminos" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Términos')}</Link></li>
            <li><Link href="/legal/cookies" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Cookies')}</Link></li>
            <li><Link href="/legal/proteccion-menores" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Protección de menores')}</Link></li>
            <li><Link href="/legal/normas" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Normas de la comunidad')}</Link></li>
            <li><Link href="/legal/aviso-legal" className="inline-block py-1 text-c-ash transition-colors hover:text-white">{tx('Aviso legal')}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-5 text-xs text-c-ash md:flex-row">
          <p>© {new Date().getFullYear()} The Gala Alliance · {tx('No garantizamos admisión, becas, contratos ni resultados.')}</p>
          <div className="flex flex-wrap items-center gap-5">
            <a href="mailto:contact@thegalaalliance.com" className="flex items-center gap-1.5 transition-colors hover:text-white"><Mail className="h-3.5 w-3.5 text-white" aria-hidden />contact@thegalaalliance.com</a>
            <span className="flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-white" aria-hidden />{tx('Organizaciones verificadas')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
