import Link from 'next/link';
import { Badge, Card, CardTitle, EmptyState, Notice, PageHeader, buttonClass, inputClass } from '@/components/ui';
import { setUserSuspension } from '@/app/actions/admin-global';
import {
  CONSENT_LABEL, ORG_KINDS, ORG_KIND_LABEL, ROLE_LABEL, SEGMENT_ROLES, VERIFICATION_LABEL, accountWarnings, activeShare, countLabel, filtersQuery, money,
  summarizeRevenue, type AdminUserRow, type GlobalFilters, type GlobalOverview, type GlobalTab, type RevenueRaw,
} from '@/lib/domain/founder-bi';

export type Load<T> = { ok: true; data: T } | { ok: false; reason: 'forbidden' | 'error' };
export interface UsersPanel { canSearch: boolean; canSuspend: boolean; query: string; rows: AdminUserRow[] | null; error: string | null }

const TABS: { id: GlobalTab; label: string }[] = [{ id: 'resumen', label: 'Plataforma' }, { id: 'ingresos', label: 'Ingresos' }, { id: 'usuarios', label: 'Usuarios' }];
const date = (d: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d));
const dateTime = (d: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const ALL_ROLE_LABEL: Record<string, string> = { ...ROLE_LABEL, admin: 'Equipo Gala' };
const STATUS_LABEL: Record<string, string> = { active: 'Al día', trialing: 'En prueba', past_due: 'Cobro fallido (gracia)', unpaid: 'Impagada', canceled: 'Cancelada', incomplete: 'Incompleta', incomplete_expired: 'Caducada', paused: 'Pausada' };
const pct = (v: number | null) => (v == null ? '—' : `${v.toLocaleString('es-ES')} %`);

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'danger' | 'warn' }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <dt className="text-xs uppercase tracking-wide text-faint">{label}</dt>
      <dd className={`mt-1 font-display text-3xl font-bold tabular-nums ${tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-paper'}`}>{value}</dd>
      {hint && <dd className="mt-1 text-xs text-muted">{hint}</dd>}
    </div>
  );
}

function LoadError({ reason, what }: { reason: 'forbidden' | 'error'; what: string }) {
  return reason === 'forbidden'
    ? <EmptyState title="Sin acceso">{what} requiere otro rol interno. Lo comprueba también la base de datos.</EmptyState>
    : <Notice tone="danger">No se han podido cargar {what.toLowerCase()}. Vuelve a intentarlo en un momento.</Notice>;
}

/**
 * Addendum §1/§3 · Panel global de la fundadora. Todo sale de funciones agregadas de la base de datos (sin filas
 * personales salvo la búsqueda de soporte, que es mínima y auditada). En /preview se pinta con datos de ejemplo.
 */
export function GlobalView({ tab, filters, sports, overview, revenue, users, aviso, demo = false }: {
  tab: GlobalTab; filters: GlobalFilters; sports: { id: string; name: string }[];
  overview?: Load<GlobalOverview>; revenue?: Load<RevenueRaw>; users?: UsersPanel; aviso: string | null; demo?: boolean;
}) {
  const base = demo ? '/preview/admin-global' : '/app/admin/global';
  return (
    <>
      <PageHeader kicker="Dirección" title="Panel global"
        description="Toda la plataforma de un vistazo: personas, organizaciones, actividad, ingresos y cuentas. Cifras reales y agregadas; los grupos de menos de 5 personas se ocultan." />
      {demo && <div className="mb-5"><Notice tone="warn">Datos de ejemplo (probador). En producción cada número sale de la base de datos.</Notice></div>}
      {aviso && <div className="mb-5"><Notice tone="neutral">{aviso}</Notice></div>}

      <nav aria-label="Secciones del panel global" className="mb-5 flex gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 text-sm sm:w-fit">
        {TABS.map((t) => (
          <Link key={t.id} href={`${base}?${filtersQuery(filters, { tab: t.id })}`} aria-current={t.id === tab ? 'page' : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-2 ${t.id === tab ? 'bg-brass font-semibold text-ink' : 'text-muted hover:text-paper'}`}>{t.label}</Link>
        ))}
      </nav>

      {tab !== 'usuarios' && <FiltersForm tab={tab} filters={filters} sports={sports} base={base} />}
      {tab === 'resumen' && overview && (overview.ok ? <OverviewSection o={overview.data} /> : <LoadError reason={overview.reason} what="Las métricas de la plataforma" />)}
      {tab === 'ingresos' && revenue && (revenue.ok ? <RevenueSection r={revenue.data} /> : <LoadError reason={revenue.reason} what="Los ingresos" />)}
      {tab === 'usuarios' && users && <UsersSection u={users} base={base} demo={demo} />}
    </>
  );
}

function FiltersForm({ tab, filters, sports, base }: { tab: GlobalTab; filters: GlobalFilters; sports: { id: string; name: string }[]; base: string }) {
  const segment = tab === 'resumen';
  return (
    <Card className="mb-5">
      <form method="get" action={base} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end" aria-label="Filtros">
        <input type="hidden" name="tab" value={tab} />
        <label className="text-xs text-muted">Desde<input type="date" name="desde" defaultValue={filters.from} className={`${inputClass} mt-1`} /></label>
        <label className="text-xs text-muted">Hasta<input type="date" name="hasta" defaultValue={filters.to} className={`${inputClass} mt-1`} /></label>
        {segment && (<>
          <label className="text-xs text-muted">País (código de 2 letras)
            <input name="pais" defaultValue={filters.country ?? ''} maxLength={2} pattern="[A-Za-z]{2}" placeholder="ES" autoComplete="off" className={`${inputClass} mt-1 uppercase`} />
          </label>
          <label className="text-xs text-muted">Deporte
            <select name="deporte" defaultValue={filters.sport ?? ''} className={`${inputClass} mt-1`}>
              <option value="">Todos</option>
              {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-muted">Rol
            <select name="rol" defaultValue={filters.role ?? ''} className={`${inputClass} mt-1`}>
              <option value="">Todos</option>
              {SEGMENT_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </label>
        </>)}
        <div className="flex gap-2">
          <button className={buttonClass('primary', 'md')}>Aplicar</button>
          <Link href={`${base}?tab=${tab}`} className={buttonClass('ghost', 'md')}>Quitar</Link>
        </div>
      </form>
      {segment && <p className="mt-3 text-xs text-faint">El deporte filtra atletas, organizaciones y oportunidades de ese deporte. Las denuncias son de toda la plataforma.</p>}
    </Card>
  );
}

function OverviewSection({ o }: { o: GlobalOverview }) {
  const share = activeShare(o.users);
  const empty = o.users.total === 0;
  return (
    <div className="space-y-5" data-section="resumen">
      {o.segmented && <Notice tone="neutral">Vista filtrada: cualquier recuento de personas entre 1 y 4 se muestra como «&lt;5» para que nadie sea identificable.</Notice>}
      {empty && <EmptyState title="Aún no hay personas en este segmento">Prueba con otras fechas o quita algún filtro.</EmptyState>}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumen de la plataforma">
        <Stat label="Usuarios" value={countLabel(o.users.total)} hint={`${countLabel(o.users.new)} altas en el periodo`} />
        <Stat label="Activos en el periodo" value={countLabel(o.users.active)} hint={share == null ? 'con al menos una acción' : `${pct(share)} del total`} />
        <Stat label="Mensajes" value={countLabel(o.messages)} hint="enviados en el periodo" />
        <Stat label="Denuncias abiertas" value={String(o.reports.open)} tone={o.reports.child_safety_open ? 'danger' : o.reports.open ? 'warn' : undefined}
          hint={o.reports.child_safety_open ? `${o.reports.child_safety_open} de seguridad infantil` : `${o.reports.new} nuevas en el periodo`} />
        <Stat label="Oportunidades activas" value={String(o.opportunities.active)} hint={`${o.opportunities.new} nuevas en el periodo`} />
        <Stat label="Oportunidades caducadas" value={String(o.opportunities.expired)} hint={`${o.opportunities.pending_review} en revisión`} />
        <Stat label="Procesos abiertos" value={countLabel(o.processes.open)} hint={`${countLabel(o.processes.new)} abiertos en el periodo`} />
        <Stat label="Candidaturas" value={countLabel(o.processes.applications)} hint="enviadas en el periodo" />
      </dl>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle kicker="Personas">Por rol</CardTitle>
          <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {SEGMENT_ROLES.map((r) => (
              <li key={r} className="flex items-center justify-between rounded-lg border border-line px-3 py-2"><span className="text-muted">{ROLE_LABEL[r]}</span><span className="font-semibold tabular-nums text-paper">{countLabel(o.by_role[r])}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-faint">Una persona puede tener más de un rol. No incluye al equipo de Gala.</p>
        </Card>
        <Card>
          <CardTitle kicker="Organizaciones" action={<Link href="/app/admin" className="text-xs text-brass hover:underline">Verificar →</Link>}>Verificadas y pendientes</CardTitle>
          <table className="data-table w-full text-sm">
            <caption className="sr-only">Organizaciones por tipo y estado de verificación</caption>
            <thead><tr className="text-left text-xs text-faint"><th scope="col" className="py-1.5 font-normal">Tipo</th><th scope="col" className="text-right font-normal">Verificadas</th><th scope="col" className="text-right font-normal">Pendientes</th><th scope="col" className="text-right font-normal">Total</th></tr></thead>
            <tbody>
              {ORG_KINDS.map((k) => {
                const v = o.organizations[k] ?? { total: 0, verified: 0, pending: 0 };
                return <tr key={k} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-normal text-paper">{ORG_KIND_LABEL[k]}</th><td className="text-right tabular-nums">{v.verified}</td><td className={`text-right tabular-nums ${v.pending ? 'text-warn' : ''}`}>{v.pending}</td><td className="text-right tabular-nums">{v.total}</td></tr>;
              })}
            </tbody>
          </table>
        </Card>
        <Card>
          <CardTitle kicker="Segmentación">Por país</CardTitle>
          {o.by_country.rows.length ? (
            <table className="data-table w-full text-sm">
              <caption className="sr-only">Usuarios por país</caption>
              <thead><tr className="text-left text-xs text-faint"><th scope="col" className="py-1.5 font-normal">País</th><th scope="col" className="text-right font-normal">Usuarios</th></tr></thead>
              <tbody>{o.by_country.rows.map((r) => <tr key={r.country} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-normal text-paper">{r.country}</th><td className="text-right tabular-nums">{r.users}</td></tr>)}</tbody>
            </table>
          ) : <p className="text-sm text-muted">Ningún país llega a 5 personas en este segmento.</p>}
          {o.by_country.hidden_groups > 0 && <p className="mt-2 text-xs text-faint">{o.by_country.hidden_groups} {o.by_country.hidden_groups === 1 ? 'país oculto' : 'países ocultos'} por tener menos de 5 personas.</p>}
        </Card>
        <Card>
          <CardTitle kicker="Segmentación">Por deporte</CardTitle>
          {o.by_sport.length ? (
            <table className="data-table w-full text-sm">
              <caption className="sr-only">Atletas y oportunidades activas por deporte</caption>
              <thead><tr className="text-left text-xs text-faint"><th scope="col" className="py-1.5 font-normal">Deporte</th><th scope="col" className="text-right font-normal">Atletas</th><th scope="col" className="text-right font-normal">Oportunidades activas</th></tr></thead>
              <tbody>{o.by_sport.map((r) => <tr key={r.sport} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-normal text-paper">{r.name}</th><td className="text-right tabular-nums">{countLabel(r.athletes)}</td><td className={`text-right tabular-nums ${r.opportunities === 0 ? 'text-warn' : ''}`}>{r.opportunities}</td></tr>)}</tbody>
            </table>
          ) : <p className="text-sm text-muted">Aún no hay atletas ni oportunidades en este segmento.</p>}
        </Card>
      </div>
      <p className="text-xs text-faint">Periodo: {date(o.range.from)} – {date(o.range.to)}. Activos = personas con al menos una acción registrada en el periodo. Más detalle en <Link href="/app/admin/analytics" className="text-brass underline">Analítica</Link> y <Link href="/app/admin/panel" className="text-brass underline">Panel de mando</Link>.</p>
    </div>
  );
}

function RevenueSection({ r }: { r: RevenueRaw }) {
  const s = summarizeRevenue(r);
  const groups = r.subscriptions.filter((g) => g.count > 0);
  return (
    <div className="space-y-5" data-section="ingresos">
      <Card>
        <CardTitle kicker="Fuente" action={<Badge tone={r.source.unprocessed ? 'warn' : 'ok'}>{r.source.unprocessed ? `${r.source.unprocessed} sin procesar` : 'Al día'}</Badge>}>Webhooks de Stripe</CardTitle>
        <p className="text-sm text-muted">Solo cuenta lo que Stripe nos ha confirmado por webhook firmado: estados de suscripción, cobros, reembolsos, disputas y pagos fallidos. Nada se escribe a mano.</p>
        <p className="mt-2 text-xs text-faint">{r.source.events_total} eventos recibidos · {r.source.events_in_range} en el periodo · último: {r.source.last_event_at ? dateTime(r.source.last_event_at) : 'ninguno todavía'}</p>
      </Card>

      {!s.hasPaid && (
        <EmptyState title="Aún no hay suscripciones de pago">
          Cuando Stripe confirme el primer cobro, aquí verás MRR, ARR, ingreso medio por agencia, conversión y abandono. No mostramos cifras estimadas sin pagos reales.
        </EmptyState>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card data-kind="medido">
          <CardTitle kicker="Medido · Stripe" action={<Badge tone="ok">Medido</Badge>}>Lo que ha pasado</CardTitle>
          <dl className="grid grid-cols-2 gap-3">
            {s.measured.length ? s.measured.map((m) => (
              <Stat key={m.currency} label={`Cobrado neto (${m.currency})`} value={money(m.net, m.currency)}
                hint={`${money(m.charges, m.currency)} cobrado · ${money(m.refunds, m.currency)} reembolsos · ${money(m.disputes, m.currency)} disputas`} />
            )) : <Stat label="Cobrado neto" value="0" hint="Sin cobros en el periodo" />}
            <Stat label="Suscripciones de pago" value={String(s.payingSubscriptions)} hint={`${s.payingAgencies} ${s.payingAgencies === 1 ? 'agencia' : 'agencias'} de pago`} />
            <Stat label="En prueba ahora" value={String(s.trialingNow)} />
            <Stat label="Conversión prueba → pago" value={pct(s.conversion)} hint={s.trialsEnded ? `${s.trialsConverted} de ${s.trialsEnded} pruebas terminadas` : 'Ninguna prueba ha terminado en el periodo'} />
            <Stat label="Pagos fallidos" value={String(s.paymentFailedInRange)} tone={s.paymentFailedInRange ? 'warn' : undefined} hint={`${s.pastDueNow} en periodo de gracia ahora`} />
            <Stat label="Cancelaciones" value={String(s.canceledInRange)} hint="en el periodo" />
          </dl>
        </Card>
        <Card data-kind="estimado">
          <CardTitle kicker="Estimado · precio de catálogo" action={<Badge tone="warn">Estimado</Badge>}>Ingreso recurrente</CardTitle>
          {s.estimated.length ? (
            <dl className="grid grid-cols-2 gap-3">
              {s.estimated.map((c) => <Stat key={`mrr-${c.currency}`} label={`MRR (${c.currency})`} value={money(c.mrrCents, c.currency)} />)}
              {s.estimated.map((c) => <Stat key={`arr-${c.currency}`} label={`ARR (${c.currency})`} value={money(c.arrCents, c.currency)} hint="MRR × 12" />)}
              {s.arpaAgency?.map((a) => <Stat key={`arpa-${a.currency}`} label="Ingreso medio por agencia" value={money(a.cents, a.currency)} hint="al mes" />)}
              <Stat label="Abandono (aprox.)" value={pct(s.churn)} hint="cancelaciones / (de pago + cancelaciones)" />
            </dl>
          ) : <p className="text-sm text-muted">Sin suscripciones de pago vivas: el MRR es 0.</p>}
          <p className="mt-3 text-xs text-faint">Precio de catálogo × suscripciones al día o en gracia. No descuenta cupones, impuestos ni prorrateos: para el dinero real, mira «Medido».{s.unpricedPaying ? ` ${s.unpricedPaying} con precio a medida no entran en el MRR.` : ''}</p>
        </Card>
      </div>

      {groups.length > 0 && (
        <Card>
          <CardTitle kicker="Detalle">Suscripciones por plan y estado</CardTitle>
          <div className="overflow-x-auto">
            <table className="data-table w-full text-sm">
              <caption className="sr-only">Suscripciones por plan y estado</caption>
              <thead><tr className="text-left text-xs text-faint"><th scope="col" className="py-1.5 font-normal">Plan</th><th scope="col" className="font-normal">Estado</th><th scope="col" className="text-right font-normal">Suscripciones</th><th scope="col" className="text-right font-normal">Precio</th></tr></thead>
              <tbody>{groups.map((g) => (
                <tr key={`${g.plan}-${g.status}-${g.agency}-${g.currency}`} className="border-t border-line">
                  <th scope="row" className="py-1.5 text-left font-normal text-paper">{g.name}{g.agency ? <span className="text-faint"> · agencia</span> : null}</th>
                  <td className="text-muted">{STATUS_LABEL[g.status] ?? g.status}</td>
                  <td className="text-right tabular-nums">{g.count}</td>
                  <td className="text-right tabular-nums text-muted">{g.price_cents == null ? 'a medida' : `${money(g.price_cents, g.currency)}/${g.interval === 'year' ? 'año' : g.interval === 'month' ? 'mes' : 'único'}`}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function UsersSection({ u, base, demo }: { u: UsersPanel; base: string; demo: boolean }) {
  if (!u.canSearch) return <EmptyState title="Sin acceso">Buscar cuentas requiere el rol interno de soporte o de Trust &amp; Safety.</EmptyState>;
  return (
    <div className="space-y-5" data-section="usuarios">
      <Card>
        <CardTitle kicker="Gestión de cuentas">Buscar una persona</CardTitle>
        <form method="get" action={base} className="flex flex-col gap-2 sm:flex-row" role="search">
          <input type="hidden" name="tab" value="usuarios" />
          <label htmlFor="admin-user-q" className="sr-only">Nombre, email exacto o ID</label>
          <input id="admin-user-q" name="q" defaultValue={u.query} minLength={3} maxLength={120} required placeholder="Nombre, email exacto o ID" className={inputClass} />
          <button className={buttonClass('primary', 'md')}>Buscar</button>
        </form>
        <p className="mt-2 text-xs text-faint">Datos mínimos: sin email, teléfono ni fecha de nacimiento; de un menor, tampoco el país. Cada búsqueda queda auditada.</p>
      </Card>
      {u.error && <Notice tone="danger">{u.error}</Notice>}
      {u.rows && u.rows.length === 0 && <EmptyState title="Sin resultados">Prueba con otra parte del nombre o con el email completo.</EmptyState>}
      {u.rows && u.rows.length > 0 && (
        <ul className="space-y-4" aria-label="Resultados">
          {u.rows.map((r) => {
            const warnings = accountWarnings(r);
            return (
              <li key={r.user_id}>
                <Card data-user-row={r.suspended ? 'suspended' : 'active'}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold text-paper">{r.display_name}</h3>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        {r.roles.map((x) => <Badge key={x}>{ALL_ROLE_LABEL[x] ?? x}</Badge>)}
                        {r.is_minor && <Badge tone="warn">Menor</Badge>}
                        {r.suspended ? <Badge tone="danger">Suspendida</Badge> : <Badge tone="ok">Activa</Badge>}
                      </p>
                    </div>
                    <p className="text-xs text-faint">Alta: {date(r.created_at)}{r.country ? ` · ${r.country}` : ''}</p>
                  </div>
                  <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                    <div><dt className="text-xs text-faint">Verificación</dt><dd className="text-paper">{VERIFICATION_LABEL[r.verification]}</dd></div>
                    <div><dt className="text-xs text-faint">Email</dt><dd className="text-paper">{r.email_confirmed ? 'Confirmado' : 'Sin confirmar'}</dd></div>
                    <div><dt className="text-xs text-faint">Consentimientos</dt>
                      <dd className="flex flex-wrap gap-1">{Object.keys(CONSENT_LABEL).filter((k) => k in r.consents).map((k) => (
                        <Badge key={k} tone={r.consents[k] ? 'ok' : 'neutral'}>{CONSENT_LABEL[k]}: {r.consents[k] ? 'sí' : 'no'}</Badge>
                      ))}{!Object.keys(r.consents).length && <span className="text-muted">Ninguno registrado</span>}</dd>
                    </div>
                  </dl>
                  {warnings.length > 0 && <ul className="mt-3 space-y-0.5 text-xs text-warn">{warnings.map((w) => <li key={w}>• {w}</li>)}</ul>}
                  {r.suspended && <p className="mt-3 text-sm text-danger">Suspendida{r.suspended_since ? ` desde ${date(r.suspended_since)}` : ''}{r.suspension_reason ? `: ${r.suspension_reason}` : ''}</p>}
                  {u.canSuspend ? (
                    <details className="mt-4">
                      <summary className="cursor-pointer text-sm font-medium text-brass">{r.suspended ? 'Reactivar cuenta' : 'Suspender cuenta'}</summary>
                      <form action={demo ? undefined : setUserSuspension} className="mt-3 space-y-3" data-suspend-form>
                        <input type="hidden" name="user_id" value={r.user_id} />
                        <input type="hidden" name="suspend" value={r.suspended ? 'false' : 'true'} />
                        <input type="hidden" name="q" value={u.query} />
                        <label className="block text-xs text-muted" htmlFor={`reason-${r.user_id}`}>Motivo (obligatorio, mínimo 10 caracteres; la persona lo verá y podrá apelar)</label>
                        <textarea id={`reason-${r.user_id}`} name="reason" required minLength={10} maxLength={2000} rows={2} className={inputClass} />
                        <label className="flex items-start gap-2 text-xs text-muted">
                          <input type="checkbox" name="confirm" required className="mt-0.5" />
                          {r.suspended
                            ? 'Confirmo que quiero reactivar esta cuenta.'
                            : 'Confirmo que quiero suspender esta cuenta: no podrá contactar, escribir, publicar ni aplicar hasta que se reactive.'}
                        </label>
                        <button className={buttonClass(r.suspended ? 'secondary' : 'danger', 'sm')} disabled={demo}>{r.suspended ? 'Reactivar' : 'Suspender'}</button>
                      </form>
                    </details>
                  ) : <p className="mt-4 text-xs text-faint">Suspender o reactivar requiere el rol de Trust &amp; Safety.</p>}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
