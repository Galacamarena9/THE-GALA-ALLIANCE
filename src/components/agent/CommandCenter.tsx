import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';
import {
  ArrowDown, ArrowUpRight, CalendarClock, CalendarDays, Check, CheckCircle2, ChevronRight, HeartHandshake, Info, OctagonAlert,
  Radar, ShieldCheck, SquareKanban, TriangleAlert, Users,
} from 'lucide-react';
import { cx } from '@/components/ui';
import type { T } from '@/lib/i18n/t';
import {
  agendaByDay, agendaDensity, type AgendaItem, type AgendaKind, type AlertLevel, type CommandAlert, type CommandKpis, type RadarItem,
} from '@/lib/domain/command-center';

/**
 * Centro de mando de la agencia (dic-2026). Piezas de servidor, sin JavaScript en el navegador:
 * cabecera con marcador, cifras, alertas, procesos por fase, radar de oportunidades y agenda de 14 días.
 * Todas las cifras salen de AgentHomeData (sesión del agente + RLS); ninguna se inventa.
 * Si a un bloque le falta una fuente (`incomplete`), enseña «—» y «datos incompletos», nunca 0 ni «todo al día».
 */

type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
const card = 'rounded-[var(--radius-card)] border border-line bg-surface';
const cardHead = 'flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass';

const daysFrom = (today: string, iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
const fmt = (iso: string, loc: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(loc, { timeZone: 'UTC', ...o });

/** «—» visible; el lector de pantalla oye «Sin dato». */
function NoValue({ tx }: { tx: T }) {
  return <><span aria-hidden>—</span><span className="sr-only">{tx('Sin dato')}</span></>;
}

/** Aviso dentro de un bloque cuando le falta alguna fuente. */
function IncompleteNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx('flex items-start gap-2 px-4 py-3 text-sm text-muted sm:px-5', className)}>
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Cabecera: saludo, fecha, agencia y atajos a la izquierda; a la derecha, el marcador (la única cifra grande). */
export function CommandHeader({ first, date, agency, attention, incomplete = false, actions, tx }: {
  first: string; date: string; agency?: { name: string; verified: boolean } | null; attention?: number | null; incomplete?: boolean; actions?: ReactNode; tx: T;
}) {
  return (
    <header
      className="stadium page-enter grid gap-5 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
      style={{ ['--stadium-photo' as string]: 'url(/media/agent-workspace-sm.webp)' }}
    >
      <div className="min-w-0">
        <p className="stadium-tag">{tx('Centro de mando')}</p>
        <h1 className="mt-3 font-display text-[2.2rem] leading-[0.95] text-white sm:text-5xl">{tx('Hola')}, <em>{first}</em>.</h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          <span className="inline-block first-letter:uppercase">{date}</span>
          {agency && (
            <>
              <span aria-hidden>·</span>
              <span className="font-semibold text-paper">{agency.name}</span>
              {agency.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-lime">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {tx('Verificada')}
                </span>
              )}
            </>
          )}
        </p>
        {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
      </div>
      {attention != null && (
        <a
          href="#hoy"
          data-testid="hero-attention"
          className={cx('group flex items-center gap-4 rounded-2xl border border-white/15 bg-black/25 px-5 py-4 transition-colors hover:border-lime/60 lg:min-w-[320px]', focus)}
        >
          <span data-value className="font-display text-[64px] leading-none text-lime sm:text-[72px]">{incomplete ? <NoValue tx={tx} /> : attention}</span>
          <span className="min-w-0">
            <span className="block text-base font-semibold text-white">{tx('Necesitan atención')}</span>
            <span className="block text-xs text-muted">
              {incomplete ? tx('Datos incompletos: no hemos podido cargarlo todo.')
                : attention === 0 ? tx('Todo al día: nada caduca ni está vencido.') : tx('Ofertas que caducan, vencidos, respuestas y visitas')}
            </span>
            <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-lime">
              {tx('Ir a lo de hoy')} <ArrowDown className="h-3.5 w-3.5 transition-transform group-hover:translate-y-0.5" aria-hidden />
            </span>
          </span>
        </a>
      )}
    </header>
  );
}

/**
 * Cuatro cifras con contexto. La variación («+N en 30 días») solo sale si hay fechas reales detrás.
 * Una cifra null (su fuente no cargó) se pinta «—» con «datos incompletos».
 */
export function KpiRow({ k, deadlinesHref, className, tx }: { k: CommandKpis; deadlinesHref: string; className?: string; tx: T }) {
  const tiles: { id: string; icon: Icon; label: string; value: number | null; delta: number | null; note: string; href: string }[] = [
    { id: 'athletes', icon: Users, label: tx('Atletas representados'), value: k.athletes, delta: k.athletesNew, note: tx('con representación activa'), href: '/app/portfolio' },
    { id: 'processes', icon: SquareKanban, label: tx('Procesos activos'), value: k.processes, delta: k.processesNew, note: tx('sin cerrar ni comprometidos'), href: '/app/pipeline' },
    { id: 'family', icon: HeartHandshake, label: tx('Esperando a la familia'), value: k.waitingFamily, delta: null, note: tx('aprobaciones de tutor pendientes'), href: '/app/portfolio?rep=requested' },
    { id: 'deadlines', icon: CalendarDays, label: tx('Plazos en 14 días'), value: k.deadlines, delta: null, note: tx('ofertas, tareas, seguimientos, próximas acciones, fin de representaciones y cierres de oportunidades'), href: deadlinesHref },
  ];
  return (
    <section aria-label={tx('Resumen')} className={cx('grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>
      {tiles.map((t) => (
        <Link key={t.id} href={t.href} data-kpi={t.id} className={cx(card, 'group min-w-0 px-4 py-4 transition-colors hover:border-brass/50 sm:px-5', focus)}>
          <span className="flex items-center gap-2 text-[13px] font-semibold text-muted"><t.icon className="h-4 w-4 shrink-0 text-brass" aria-hidden />{t.label}</span>
          <span className="mt-2 block text-[30px] font-semibold leading-none tracking-tight text-paper">{t.value == null ? <NoValue tx={tx} /> : t.value}</span>
          <span className="mt-2 flex flex-wrap items-center gap-x-1 text-xs text-muted">
            {t.value == null ? tx('datos incompletos') : t.delta ? (
              <><ArrowUpRight className="h-3.5 w-3.5 text-ok" aria-hidden /><span className="font-semibold text-ok">+{t.delta}</span> {tx('en los últimos 30 días')}</>
            ) : t.note}
          </span>
        </Link>
      ))}
    </section>
  );
}

const LEVEL: Record<AlertLevel, { icon: Icon; label: string; tone: string }> = {
  critical: { icon: OctagonAlert, label: 'Urgente', tone: 'text-danger' },
  warning: { icon: TriangleAlert, label: 'Atención', tone: 'text-warn' },
  info: { icon: Info, label: 'Aviso', tone: 'text-brass' },
};

function alertText(a: CommandAlert, tx: T, loc: string): { text: string; meta: string | null; note?: string } {
  const n = a.count ?? 0;
  switch (a.kind) {
    case 'representation':
      return { text: tx(a.text ?? ''), meta: a.athleteName ?? null };
    case 'stale_cases':
      return { text: n === 1 ? tx('1 proceso lleva 14 días o más sin moverse') : tx(`${n} procesos llevan 14 días o más sin moverse`), meta: tx('Decide el siguiente paso o ciérralo') };
    case 'family_pending':
      return { text: n === 1 ? tx('1 representación espera la aprobación de la familia') : tx(`${n} representaciones esperan la aprobación de la familia`), meta: tx('Sin su permiso no se comparte nada del atleta') };
    case 'gala_review':
      return { text: n === 1 ? tx('Gala revisa 1 representación por un posible solape') : tx(`Gala revisa ${n} representaciones por un posible solape`), meta: null };
    case 'ncaa_window':
      return {
        text: `${tx('Se abre la ventana de contacto NCAA')} (${tx(a.divisions ?? '')})`,
        meta: `${a.athleteName ?? ''} · ${fmt(a.date, loc, { day: 'numeric', month: 'long' })} (${tx('fecha estimada')})`,
        note: tx('Fecha estimada según el año de graduación; aplica si el atleta apunta a NCAA D-I o D-II.'),
      };
  }
}

/** Alertas: icono + nivel en texto + qué pasa (nunca solo color). Las cuatro primeras a la vista; el resto, plegadas. */
export function AlertsPanel({ alerts, locale, className, tx, limit = 4, incomplete = false }: {
  alerts: CommandAlert[]; locale: string; className?: string; tx: T; limit?: number; incomplete?: boolean;
}) {
  const row = (a: CommandAlert) => {
    const L = LEVEL[a.level];
    const { text, meta, note } = alertText(a, tx, locale);
    return (
      <li key={a.key} data-alert={a.kind} data-level={a.level}>
        <Link href={a.href} className={cx('flex items-start gap-3 px-4 py-3 transition-colors hover:bg-ink sm:px-5', focus)}>
          <L.icon className={cx('mt-0.5 h-5 w-5 shrink-0', L.tone)} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className={cx('block text-xs font-bold', L.tone)}>{tx(L.label)}</span>
            <span className="block text-sm font-medium text-paper">{text}</span>
            {meta && <span className="block text-xs text-muted">{meta}</span>}
            {note && <span className="mt-0.5 block text-xs text-muted">{note}</span>}
          </span>
          <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-faint" aria-hidden />
        </Link>
      </li>
    );
  };
  const head = alerts.slice(0, limit);
  const rest = alerts.slice(limit);
  return (
    <section aria-labelledby="alerts-h" className={cx(card, 'overflow-hidden', className)}>
      <div className={cardHead}>
        <h2 id="alerts-h" className="font-display text-xl text-paper">{tx('Alertas')}</h2>
        {alerts.length > 0 && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold tabular-nums text-paper">{alerts.length}</span>}
      </div>
      {alerts.length === 0 ? (
        incomplete ? (
          <IncompleteNote className="py-4">{tx('Datos incompletos: no hemos podido comprobar todas las alertas. Vuelve a cargar en un momento.')}</IncompleteNote>
        ) : (
          <p className="flex items-start gap-2 px-4 py-4 text-sm text-muted sm:px-5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ok" aria-hidden />
            {tx('Sin alertas: ninguna representación vence en 30 días, nada espera a la familia y todos tus procesos se han movido en las dos últimas semanas.')}
          </p>
        )
      ) : (
        <>
          <ul className="divide-y divide-line">{head.map(row)}</ul>
          {incomplete && <IncompleteNote className="border-t border-line">{tx('Puede faltar alguna: datos incompletos.')}</IncompleteNote>}
        </>
      )}
      {rest.length > 0 && (
        <details className="border-t border-line">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-brass sm:px-5">{tx('Ver el resto')} ({rest.length})</summary>
          <ul className="divide-y divide-line border-t border-line">{rest.map(row)}</ul>
        </details>
      )}
    </section>
  );
}

/**
 * Procesos por fase (las 5 fases visibles de CASE_PHASES): barra segmentada fina, rampa ordinal de un solo tono
 * (de claro a oscuro según avanza la fase) y, debajo, la lista con muestra de color, recuento y porcentaje,
 * que hace de leyenda y de alternativa en texto. Cada fila abre el tablero.
 */
export function PhasePanel({ stages, className, tx, incomplete = false }: { stages: { id: string; label: string; count: number }[]; className?: string; tx: T; incomplete?: boolean }) {
  const total = stages.reduce((n, s) => n + s.count, 0);
  const share = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const described = incomplete ? tx('datos incompletos') : stages.map((s) => `${tx(s.label)} ${s.count}`).join(', ');
  return (
    <section aria-labelledby="pipe-h" className={cx(card, className)}>
      <div className={cardHead}>
        <h2 id="pipe-h" className="font-display text-xl text-paper">{tx('Procesos')} <em>{tx('por fase')}</em></h2>
        <Link href="/app/pipeline" className="text-sm font-semibold text-brass hover:underline">{tx('Tablero')}</Link>
      </div>
      <div className="px-4 pt-4 sm:px-5">
        <p className="flex items-baseline gap-2">
          <span className="text-[28px] font-semibold leading-none text-paper">{incomplete ? <NoValue tx={tx} /> : total}</span>
          <span className="text-sm text-muted">{incomplete ? tx('datos incompletos') : total === 1 ? tx('proceso en el tablero') : tx('procesos en el tablero')}</span>
        </p>
        <div role="img" aria-label={`${tx('Procesos por fase')}: ${described}`} className={cx('mt-3 flex h-2 w-full gap-[2px] overflow-hidden rounded-full', (incomplete || total === 0) && 'bg-surface-2')}>
          {!incomplete && stages.map((s, i) => (s.count > 0 ? <span key={s.id} className="h-full" style={{ flexGrow: s.count, flexBasis: 0, background: `var(--color-phase-${i + 1})` }} /> : null))}
        </div>
      </div>
      {incomplete && <IncompleteNote className="pb-0">{tx('No hemos podido cargar los procesos. Vuelve a cargar en un momento.')}</IncompleteNote>}
      <ol className="space-y-0.5 px-2 pb-3 pt-2 sm:px-3">
        {stages.map((s, i) => (
          <li key={s.id}>
            <Link href="/app/pipeline" className={cx('grid grid-cols-[12px_minmax(0,1fr)_auto_40px] items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-ink', focus)}>
              <span aria-hidden className="h-3 w-3 rounded-[3px]" style={{ background: `var(--color-phase-${i + 1})` }} />
              <span className="truncate text-paper">{tx(s.label)}</span>
              <span className="text-right font-semibold tabular-nums text-paper">{incomplete ? <NoValue tx={tx} /> : s.count}</span>
              <span className="text-right text-xs tabular-nums text-muted">{!incomplete && total ? `${share(s.count)} %` : <span aria-hidden>—</span>}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function closesText(deadline: string | null, today: string, tx: T) {
  if (!deadline) return tx('Sin fecha límite');
  const n = daysFrom(today, deadline);
  if (n <= 0) return tx('Cierra hoy');
  if (n === 1) return tx('Cierra mañana');
  return tx(`Cierra en ${n} días`);
}

/**
 * Radar: oportunidades publicadas por organizaciones verificadas que encajan con tus atletas representados, con el porqué.
 * `incomplete`: no cargaron las oportunidades o las fichas (deporte y promoción) de los atletas.
 */
export function OpportunityRadar({ radar, incomplete, today, className, tx }: { radar: { items: RadarItem[]; total: number }; incomplete: boolean; today: string; className?: string; tx: T }) {
  return (
    <section aria-labelledby="radar-h" className={cx(card, 'overflow-hidden', className)}>
      <div className={cardHead}>
        <div className="min-w-0">
          <h2 id="radar-h" className="flex items-center gap-2 font-display text-xl text-paper"><Radar className="h-5 w-5 shrink-0 text-brass" aria-hidden /> {tx('Radar de oportunidades')}</h2>
          <p className="mt-0.5 text-xs text-muted">{tx('Publicadas por organizaciones verificadas y que encajan con tus atletas representados.')}</p>
        </div>
        {radar.total > 0 && <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold tabular-nums text-paper">{radar.total}</span>}
      </div>
      {incomplete && radar.items.length === 0 ? (
        <IncompleteNote className="py-4">{tx('Datos incompletos: no hemos podido cargar todas las oportunidades o las fichas de tus atletas. Vuelve a cargar en un momento.')}</IncompleteNote>
      ) : radar.items.length === 0 ? (
        <div className="px-4 py-5 sm:px-5">
          <p className="text-sm text-paper">{tx('Ahora mismo ninguna oportunidad publicada encaja con tus atletas representados.')}</p>
          <p className="mt-1 text-sm text-muted">{tx('Encajan las del mismo deporte y, si la oportunidad la pide, la misma promoción. Cuando una organización verificada publique una, aparecerá aquí.')}</p>
          <Link href="/app/opportunities" className="mt-3 inline-flex text-sm font-semibold text-brass hover:underline">{tx('Explorar oportunidades')}</Link>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {radar.items.map((o) => {
            const soon = o.deadline != null && daysFrom(today, o.deadline) <= 7;
            const reasons = [
              o.sport ? tx(o.sport) : null,
              o.gradYears.length ? `${tx('Promoción')} ${o.gradYears.join(', ')}` : null,
              o.division,
              o.type ? tx(o.type) : null,
            ].filter((r): r is string => Boolean(r));
            const names = o.athletes.slice(0, 3).map((a) => a.name).join(', ') + (o.athletes.length > 3 ? ` +${o.athletes.length - 3}` : '');
            return (
              <li key={o.id} data-radar={o.id} className="px-4 py-3.5 sm:px-5">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <Link href={o.href} className={cx('font-semibold text-paper hover:text-brass', focus)}>{o.title}</Link>
                    <p className="text-[13px] text-muted">
                      {o.organization}
                      {o.isNew && <span className="ml-2 rounded-full bg-brass px-2 py-0.5 text-[11px] font-bold text-ink">{tx('Nueva')}</span>}
                    </p>
                  </div>
                  <span className={cx('inline-flex shrink-0 items-center gap-1 text-xs font-semibold', soon ? 'text-warn' : 'text-muted')}>
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden /> {closesText(o.deadline, today, tx)}
                  </span>
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-muted">{tx('Encaja por')}:</span>
                  {reasons.map((r) => (
                    <span key={r} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 font-semibold text-paper">
                      <Check className="h-3 w-3 text-brass" aria-hidden />{r}
                    </span>
                  ))}
                </p>
                <p className="mt-1.5 text-xs text-muted">{tx('Para')}: <span className="font-medium text-paper">{names}</span></p>
              </li>
            );
          })}
        </ul>
      )}
      {incomplete && radar.items.length > 0 && <IncompleteNote className="border-t border-line">{tx('Puede faltar alguna: datos incompletos.')}</IncompleteNote>}
      <div className="border-t border-line px-4 py-3 sm:px-5">
        <Link href="/app/opportunities" className="inline-flex items-center gap-1 text-sm font-semibold text-brass hover:underline">
          {radar.total > radar.items.length ? `${tx('Ver todas')} (${radar.total})` : tx('Ver todas las oportunidades')} <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

const KIND_LABEL: Record<AgendaKind, string> = {
  offer: 'Oferta', representation: 'Representación', case: 'Proceso', task: 'Tarea', follow_up: 'Seguimiento', opportunity: 'Oportunidad',
};
const kindTitle = (i: AgendaItem, tx: T) =>
  i.kind === 'offer' ? tx('Fecha límite de la oferta')
    : i.kind === 'representation' ? tx('Vence la representación')
      : i.kind === 'follow_up' ? tx('Seguimiento pendiente')
        : i.kind === 'case' ? i.title ?? tx('Próxima acción')
          : i.kind === 'opportunity' ? `${tx('Cierra')}: ${i.title ?? ''}`
            : i.title ?? '';

/** Próximos 14 días: tira de 15 días (decorativa: la lista dice lo mismo en texto) y la agenda agrupada por día. */
export function AgendaPanel({ items, today, locale, className, tx, limit = 6, incomplete = false }: {
  items: AgendaItem[]; today: string; locale: string; className?: string; tx: T; limit?: number; incomplete?: boolean;
}) {
  const now = new Date(`${today}T12:00:00Z`);
  const strip = agendaDensity(items, now);
  const dayLabel = (iso: string) => {
    const n = daysFrom(today, iso);
    return n === 0 ? tx('Hoy') : n === 1 ? tx('Mañana') : fmt(iso, locale, { weekday: 'long' });
  };
  const groups = (list: AgendaItem[]) => agendaByDay(list).map((g) => (
    <li key={g.date} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 px-4 py-3 sm:px-5">
      <p className="text-xs font-semibold leading-tight text-paper">
        <span className="block first-letter:uppercase">{dayLabel(g.date)}</span>
        <span className="font-normal text-muted">{fmt(g.date, locale, { day: 'numeric', month: 'short' })}</span>
      </p>
      <ul className="min-w-0 space-y-2">
        {g.items.map((i) => (
          <li key={i.key} data-agenda={i.kind}>
            <Link href={i.href} className={cx('group block rounded-md', focus)}>
              <span className="block truncate text-sm font-medium text-paper group-hover:text-brass">{kindTitle(i, tx)}</span>
              <span className="block truncate text-xs text-muted">{[tx(KIND_LABEL[i.kind]), i.org, i.athletes.join(', ')].filter(Boolean).join(' · ')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </li>
  ));
  const head = items.slice(0, limit);
  const rest = items.slice(limit);
  return (
    <section id="agenda" aria-labelledby="agenda-h" className={cx(card, 'scroll-mt-20 overflow-hidden', className)}>
      <div className={cardHead}>
        <h2 id="agenda-h" className="font-display text-xl text-paper">{tx('Próximos 14 días')}</h2>
        {items.length > 0 && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold tabular-nums text-paper">{items.length}</span>}
      </div>
      <div aria-hidden className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-[2px] px-3 pt-3 sm:px-4">
        {strip.map((d, n) => (
          <span key={d.date} className="flex min-w-0 flex-col items-center gap-1">
            <span className="text-[10px] uppercase leading-none text-muted">{fmt(d.date, locale, { weekday: 'narrow' })}</span>
            <span className={cx('flex h-6 w-full items-center justify-center rounded-md text-[11px] font-semibold tabular-nums', d.count ? 'bg-brass text-ink' : 'bg-surface-2 text-muted', n === 0 && 'ring-2 ring-brass/40')}>
              {fmt(d.date, locale, { day: 'numeric' })}
            </span>
            <span className="h-3 text-[10px] font-semibold leading-none tabular-nums text-paper">{d.count || ''}</span>
          </span>
        ))}
      </div>
      {items.length === 0 ? (
        incomplete ? (
          <IncompleteNote className="py-4">{tx('Datos incompletos: puede haber plazos que no vemos. Vuelve a cargar en un momento.')}</IncompleteNote>
        ) : (
          <p className="px-4 py-4 text-sm text-muted sm:px-5">{tx('Nada con fecha en los próximos 14 días.')}</p>
        )
      ) : (
        <>
          <ol className="mt-2 divide-y divide-line border-t border-line">{groups(head)}</ol>
          {incomplete && <IncompleteNote className="border-t border-line">{tx('Puede faltar alguno: datos incompletos.')}</IncompleteNote>}
        </>
      )}
      {rest.length > 0 && (
        <details className="border-t border-line">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-brass sm:px-5">{tx('Ver el resto')} ({rest.length})</summary>
          <ol className="divide-y divide-line border-t border-line">{groups(rest)}</ol>
        </details>
      )}
    </section>
  );
}
