import type { Metadata } from 'next';
import { publicMeta } from '@/lib/seo/page-meta';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { PageHeader } from '@/components/ui';
import { AgentHomeView } from '@/app/app/AgentHome';
import { AthletesCrm } from '@/app/app/portfolio/AthletesCrm';
import { DEFAULT_CRM } from '@/lib/domain/athletes-crm';
import { previewAgentHome, previewCrmRows } from '@/lib/preview/agent-home';
import { PLANS } from '@/content/plans';
import { PipelineBoard } from '@/components/agency/PipelineBoard';
import { previewCases, previewSports } from '@/lib/preview/fixtures';
import { previewPipelineActions } from '@/lib/preview/pipeline';
import { getT } from '@/lib/i18n/server-t';

export async function generateMetadata(): Promise<Metadata> {
  const tx = await getT();
  return publicMeta({
    title: tx('Demo para agencias'),
    description: tx('Mira el espacio de trabajo de una agencia con datos de ejemplo, sin registrarte: tareas del día, procesos en 5 fases y cartera de atletas.'),
    path: '/demo/agente',
    locale: tx.locale,
    // follow:false: la demo contiene enlaces de la app real (/app/*) que fuera de una sesión no llevan a nada.
    robots: { index: false, follow: false },
  });
}

const TOUR = [
  { n: '01', title: 'Hoy', text: 'Lo que necesita tu atención: ofertas que caducan, tareas vencidas y llamadas.', href: '#demo-hoy' },
  { n: '02', title: 'Procesos', text: 'Cada atleta con cada universidad, en 5 fases.', href: '#demo-procesos' },
  { n: '03', title: 'Atletas', text: 'Tu cartera, filtrable y en un solo sitio.', href: '#demo-cartera' },
];

/**
 * Demo pública del espacio del agente (cliente que paga): la pantalla real «Hoy» y la cartera,
 * con datos FICTICIOS y sin base de datos. Sirve para que una agencia vea el producto antes de registrarse.
 */
export default async function AgentDemoPage() {
  const tx = await getT();
  const solo = PLANS.find((p) => p.code === 'agent_solo');
  return (
    <div className="bg-ink" lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content">
        <div className="sticky top-16 z-30 border-b border-line bg-night text-[#f6f3ec]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
            <p className="text-sm"><strong className="font-semibold">{tx('Demo con datos de ejemplo.')}</strong> {tx('Así es tu agencia en The Gala Alliance; nada de lo que ves es real.')}</p>
            <Link href="/signup?role=agent&plan=agent_solo" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-lime px-5 text-sm font-semibold text-night">
              {tx('Probar 30 días gratis')} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
        <div className="mx-auto max-w-6xl space-y-12 px-5 py-10 sm:px-8">
          <PageHeader kicker={tx('Demo para agencias')} title={<>{tx('La app real, con')}{' '}<em>{tx('datos de ejemplo')}</em></>} photo="/media/agent-workspace-sm.webp"
            description={tx('Son las pantallas que usa una agencia cada día. Recorre las tres partes y, cuando quieras, empieza con tus atletas: 30 días gratis y sin comisiones.')} />
          <nav aria-label={tx('Partes de la demo')} className="-mt-6">
            <ol className="grid gap-3 sm:grid-cols-3">
              {TOUR.map((t) => (
                <li key={t.n}>
                  <a href={t.href} className="flex h-full gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line transition-colors hover:ring-brass">
                    <span className="h-fit -skew-x-[10deg] bg-lime px-2 py-0.5 font-display text-sm text-night" aria-hidden>{t.n}</span>
                    <span><span className="block font-bold text-paper">{tx(t.title)}</span><span className="block text-sm text-muted">{tx(t.text)}</span></span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <p className="text-xs text-faint">{tx('En la demo los botones no abren nada: es una vista de ejemplo.')}</p>
          {/* `inert`: ni ratón, ni teclado, ni lector de pantalla llegan a los enlaces de la app (antes solo pointer-events-none). */}
          <div inert className="select-none space-y-12" aria-describedby="demo-nota">
          <div id="demo-hoy" className="scroll-mt-36"><AgentHomeView displayName="Carlos Ruiz" data={previewAgentHome('full')} /></div>
          <section aria-labelledby="demo-procesos-h" id="demo-procesos" className="scroll-mt-36">
            <p className="kicker">{tx('Procesos')}</p>
            <h2 id="demo-procesos-h" className="mt-2 text-3xl text-paper">{tx('Cada atleta con cada universidad, en')} <em>{tx('5 fases')}</em></h2>
            <p className="mt-2 max-w-2xl text-muted">{tx('Introducción, evaluación, visita o prueba, oferta y decisión. Cada tarjeta dice qué toca, a quién le toca y para cuándo. Lo bloqueado y lo vencido salen primero.')}</p>
            <div className="mt-6"><PipelineBoard cases={previewCases} view="board" sportName={new Map(previewSports.map((s) => [s.id, s.name_es]))} actions={previewPipelineActions()} /></div>
          </section>
          <section aria-labelledby="demo-cartera-h" id="demo-cartera" className="scroll-mt-36">
            <p className="kicker">{tx('Atletas')}</p>
            <h2 id="demo-cartera-h" className="mt-2 text-3xl text-paper">{tx('Tu cartera, filtrable y en un solo sitio')}</h2>
            <div className="mt-6 overflow-x-auto"><AthletesCrm rows={previewCrmRows()} initial={DEFAULT_CRM} agency={{ name: 'Norte Sports Management', verified: true }} /></div>
          </section>
          </div>
          <p id="demo-nota" className="sr-only">{tx('Vista de ejemplo con datos ficticios; los enlaces están desactivados.')}</p>
          <section aria-labelledby="demo-cta" className="stadium px-6 py-12 text-center sm:px-10" style={{ ['--stadium-photo' as string]: 'url(/media/arena-bg-sm.webp)' }}>
            <h2 id="demo-cta" className="text-[clamp(1.8rem,4vw,3rem)] text-white">{tx('¿Lo montamos con tus atletas?')}</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted">
              {solo ? `${tx(solo.name)}: ${tx(solo.price)}${solo.priceNote ? ` (${tx(solo.priceNote)})` : ''}. ` : ''}{tx('Importa tus procesos y contactos desde Excel (CSV) y empieza hoy. Sin comisiones ni cobro por contactar.')}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/signup?role=agent&plan=agent_solo" className="inline-flex min-h-12 items-center rounded-full bg-lime px-6 font-bold text-night">{tx('Crear mi agencia')}</Link>
              <Link href="/precios" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-white/60 px-6 font-bold text-white">{tx('Ver precios')}</Link>
            </div>
          </section>
        </div>
      </main>
      <PublicFooter locale={tx.locale} audience="agent" />
    </div>
  );
}
