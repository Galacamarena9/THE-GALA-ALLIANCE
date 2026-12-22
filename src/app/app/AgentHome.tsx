import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { MessageSquare, RotateCw, Search, SquareKanban, UserPlus } from 'lucide-react';
import type { SessionContext } from '@/lib/session';
import { loadAgentHome, type AgentHomeData } from '@/lib/data/agent-home';
import { EmptyState, Notice, buttonClass, cx } from '@/components/ui';
import { AgentHomeSkeleton, AthletesPreview, TodayBoard } from '@/components/agent/HomeParts';
import { AgendaPanel, AlertsPanel, CommandHeader, KpiRow, OpportunityRadar, PhasePanel } from '@/components/agent/CommandCenter';
import { logEvent } from '@/lib/events';
import { PlanBanner } from '@/components/agency/PlanBanner';
import { ImportFirst } from '@/components/agent/ImportFirst';
import { loadAgencyChecklist } from '@/lib/data/onboarding-checklist';
import { StartHere } from '@/components/onboarding/StartHere';
import { getT } from '@/lib/i18n/server-t';
import { dateLocale, makeT, type T } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

/**
 * Inicio del agente = centro de mando de la agencia (dic-2026): marcador de lo que necesita atención, cuatro cifras,
 * «Lo que toca hoy», alertas, Mis atletas, radar de oportunidades, agenda de 14 días y procesos por fase.
 * Todo sale de `loadAgentHome` (proyección segura con la sesión del agente y su RLS; ver docs/AGENT-HOME.md).
 */
export function AgentHome({ session }: { session: SessionContext }) {
  return (
    <Suspense fallback={<AgentHomeSkeleton />}>
      <AgentHomeLoader session={session} />
    </Suspense>
  );
}

async function AgentHomeLoader({ session }: { session: SessionContext }) {
  const [data, checklist, tx] = await Promise.all([loadAgentHome(session.userId), loadAgencyChecklist(session.userId), getT()]);
  void logEvent('agent_home_viewed', { attention: data.attention.length, partial: data.partial.length > 0, state: data.state }, `agent_home:${new Date().toISOString().slice(0, 13)}`);
  return <AgentHomeView displayName={session.displayName} data={data} tx={tx} startHere={checklist ? <StartHere view={checklist} tx={tx} /> : null} />;
}

const ES = Object.assign(makeT('es'), { locale: 'es' as Locale });

/**
 * `startHere`: lista «Empieza aquí» (primeros pasos con datos reales); va justo debajo de la cabecera hasta completarla.
 * `tx`: traductor de la petición (castellano si no llega).
 */
export function AgentHomeView({ displayName, data, today = new Date().toISOString().slice(0, 10), startHere, tx = ES }: {
  displayName: string; data: AgentHomeData; today?: string; startHere?: ReactNode; tx?: T & { locale?: Locale };
}) {
  const first = displayName.split(' ')[0] || tx('agente');
  const loc = dateLocale(tx.locale ?? 'es');
  const date = new Date(`${today}T12:00:00Z`).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  if (data.state === 'error') {
    return (
      <div className="space-y-5">
        <CommandHeader first={first} date={date} tx={tx} />
        <div role="alert" className="rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 p-6">
          <p className="font-semibold text-paper">{tx('No hemos podido cargar tu inicio.')}</p>
          <p className="mt-1 text-sm text-muted">{tx('Tus datos están a salvo. Vuelve a intentarlo en unos segundos; si sigue fallando, escríbenos desde Ayuda.')}</p>
          <Link href="/app" className={cx(buttonClass('secondary', 'sm'), 'mt-4')}><RotateCw className="h-4 w-4" aria-hidden /> {tx('Reintentar')}</Link>
        </div>
      </div>
    );
  }

  if (data.state === 'no_agency') {
    return (
      <div className="space-y-5">
        <CommandHeader first={first} date={date} tx={tx} />
        <EmptyState title={tx('Aún no tienes agencia')} action={<Link href="/app/organization" className={buttonClass('primary')}>{tx('Registrar mi agencia')}</Link>}>
          {tx('Para ver atletas, procesos y ofertas necesitas una agencia verificada. Los datos de cada atleta solo se ven con su permiso.')}
        </EmptyState>
      </div>
    );
  }

  const noAthletes = data.summary.athletes === 0;
  const gaps = data.command.gaps;
  const actions = (
    <>
      <Link href="/app/discover" className={buttonClass('primary')}><Search className="h-4 w-4" aria-hidden /> {tx('Buscar talento')}</Link>
      <Link href="/app/pipeline" className={buttonClass('secondary')}><SquareKanban className="h-4 w-4" aria-hidden /> {tx('Abrir procesos')}</Link>
      <Link href="/app/invitar" className={buttonClass('secondary')}><UserPlus className="h-4 w-4" aria-hidden /> {tx('Invitar atletas')}</Link>
    </>
  );
  return (
    <div className="flex flex-col gap-5">
      <CommandHeader first={first} date={date} agency={data.agency} attention={noAthletes ? null : data.summary.needAttention} incomplete={gaps.attention} actions={actions} tx={tx} />
      {startHere}

      {!data.agency?.verified && (
        <Notice>{tx('Tu agencia está pendiente de verificación: los atletas verán tus propuestas cuando Gala la verifique.')} <Link href="/app/organization" className="font-semibold underline">{tx('Ver estado')}</Link></Notice>
      )}
      <PlanBanner status={data.plan} />
      {data.partial.length > 0 && (
        <Notice tone="warn">{tx('No hemos podido cargar')} {data.partial.map((p) => tx(p)).join(', ')}. {tx('Donde falten datos verás «—»; vuelve a cargar en un momento.')}</Notice>
      )}

      {/*
        El orden del DOM es el de lectura en móvil y tableta (sin «order» de CSS): Hoy → Alertas → Mis atletas → Radar → Agenda
        → Mensajes → Fases y, al final, las cifras. En escritorio (lg) la rejilla coloca las cifras arriba a lo ancho y los
        dos grupos en dos columnas, cada uno en su orden.
      */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] lg:items-start">
        {noAthletes ? (
          <div className="lg:col-span-2 lg:row-start-2"><ImportFirst pendingProposals={data.pendingProposals} /></div>
        ) : (
          <>
            <div className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-2">
              <TodayBoard groups={data.today} today={today} incomplete={gaps.attention} />
              <AlertsPanel alerts={data.command.alerts} locale={loc} incomplete={gaps.alerts} tx={tx} />
              <AthletesPreview rows={data.athletes} total={data.summary.athletes} today={today} incomplete={gaps.processes} />
            </div>
            <div className="flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-start-2">
              <OpportunityRadar radar={data.command.radar} incomplete={gaps.radar} today={today} tx={tx} />
              <AgendaPanel items={data.command.agenda} today={today} locale={loc} incomplete={gaps.agenda} tx={tx} />
              <Link href="/app/inbox" className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-sm font-semibold text-paper hover:border-brass/50 focus-visible:outline-2 focus-visible:outline-brass">
                <MessageSquare className="h-5 w-5 text-brass" aria-hidden /> {tx('Mensajes')}
                <span className="ml-auto text-xs font-normal text-muted">{tx('Abrir bandeja')}</span>
              </Link>
              <PhasePanel stages={data.pipeline} incomplete={gaps.phases} tx={tx} />
            </div>
          </>
        )}
        <KpiRow k={data.command.kpis} deadlinesHref={noAthletes ? '/app/pipeline' : '#agenda'} className="lg:col-span-2 lg:row-start-1" tx={tx} />
      </div>
    </div>
  );
}
