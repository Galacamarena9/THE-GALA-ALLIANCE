import { Logo } from '@/components/Logo';
import { I18nProvider } from '@/lib/i18n/client';
import { getLocale } from '@/lib/i18n/server';
import { makeT } from '@/lib/i18n/t';

/** Acceso (entrar, crear cuenta, contraseña): formulario a la izquierda y, en escritorio, panel «Estadio» con foto. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const tx = makeT(locale);
  return (
    <I18nProvider locale={locale}>
      <div className="flex min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]" lang={locale}>
        <div className="paper-grain flex min-h-dvh w-full flex-col">
          <header className="px-5 py-6 sm:px-8">
            <Logo />
          </header>
          <main id="main-content" className="flex flex-1 items-start justify-center px-5 pb-16 pt-6 sm:pt-12 lg:items-center lg:pt-0">
            <div className="w-full max-w-md">{children}</div>
          </main>
        </div>
        <aside className="relative isolate m-4 hidden overflow-hidden rounded-[28px] bg-black lg:flex" aria-label="The Gala Alliance">
          <img src="/media/hero-bg-poster.jpg" alt="" aria-hidden className="absolute inset-0 -z-20 h-full w-full object-cover" />
          <div className="hero-shade absolute inset-0 -z-10" aria-hidden />
          <div className="campaign !bg-transparent !text-white flex w-full flex-col justify-end p-10 xl:p-14">
            <p className="shout text-[clamp(4.5rem,7.5vw,7.5rem)]">{tx('Datos comprobables. Contactos seguros.')}</p>
            <p className="lede mt-6 max-w-[34ch] text-[1.15rem] text-white/90">{tx('Gratis para atletas, siempre. Universidades y clubes, gratis en el piloto. Agencias, 30 días gratis y sin comisiones por contactar.')}</p>
            <ul className="mt-8 flex flex-wrap gap-2.5 text-[13px] font-semibold">
              {[tx('Organizaciones verificadas'), tx('Tus datos, bajo tu control'), tx('Nadie paga por más visibilidad')].map((s) => (
                <li key={s} className="rounded-full bg-white/10 px-3.5 py-1.5 ring-1 ring-white/30 backdrop-blur-sm">{s}</li>
              ))}
            </ul>
            <p className="mt-10 text-[12px] text-white/60">{tx('Imágenes ilustrativas')}</p>
          </div>
        </aside>
      </div>
    </I18nProvider>
  );
}
