import { Badge, Card, CardTitle, Notice, PageHeader, buttonClass, cx } from '@/components/ui';
import { resendWaitlistConfirmation } from '@/app/actions/waitlist';
import {
  ATHLETE_BAND_LABEL, EMAIL_STATUS_LABEL, WAITLIST_SPORT_LABEL, WAITLIST_STATUS_LABEL, waitlistCounts,
  type AthleteBand, type WaitlistLeadRow, type WaitlistSport,
} from '@/lib/domain/waitlist';
import type { T } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

const TONE = { pending: 'warn', confirmed: 'ok', unsubscribed: 'neutral' } as const;

/** Panel de la lista de espera de agencias (solo admin con MFA). */
export function WaitlistAdminView({ rows, tx, emailReady, aviso, demo = false }: { rows: WaitlistLeadRow[]; tx: T & { locale: Locale }; emailReady: boolean; aviso: string | null; demo?: boolean }) {
  const c = waitlistCounts(rows);
  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(tx.locale === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short' }) : '—');
  return (
    <>
      <PageHeader kicker={tx('Operaciones Gala')} title={tx('Lista de espera de agencias')}
        description={tx('Agencias que han pedido entrar en el piloto. Solo cuentan las confirmadas (doble opt-in). Los leads no son usuarios: se borran solos según la política de retención.')} />
      <div className="space-y-5">
        {aviso && <Notice tone="brass">{tx(aviso)}</Notice>}
        {!emailReady && <Notice tone="warn">{tx('El envío de correo no está configurado en este entorno (falta la clave del proveedor de correo y el remitente). Los leads quedan pendientes con el email pendiente de configurar; reenvíalos cuando esté listo.')}</Notice>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={tx('Resumen de la lista de espera')}>
          {([['Confirmados', c.confirmed], ['Pendientes de confirmar', c.pending], ['Email pendiente de enviar', c.emailPending], ['Bajas', c.unsubscribed]] as const).map(([k, v], i) => (
            <div key={k} className={cx('stat-tile flex flex-col', i === 0 && 'is-hero')}>
              <dt className="stat-tile-label !mt-0 mb-1.5">{tx(k)}</dt>
              <dd className="stat-tile-value" data-count={k}>{v}</dd>
            </div>
          ))}
        </dl>
        <Card>
          <CardTitle kicker={`${rows.length}`} action={
            c.confirmed > 0 && !demo
              ? <a href="/api/admin/lista-de-espera/export" className={buttonClass('secondary', 'sm')}>{tx('Exportar confirmados (CSV)')}</a>
              : <span className={cx(buttonClass('secondary', 'sm'), 'pointer-events-none opacity-60')} aria-disabled="true">{tx('Exportar confirmados (CSV)')}</span>
          }>{tx('Leads')}</CardTitle>
          {rows.length === 0 ? <p className="text-sm text-muted" data-empty>{tx('Todavía no hay agencias en la lista de espera. Comparte /lista-de-espera o /para/agentes.')}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="text-xs uppercase tracking-wide text-faint">
                  <th className="py-2 pr-3">{tx('Agencia')}</th><th className="py-2 pr-3">{tx('Contacto')}</th><th className="py-2 pr-3">{tx('País')}</th>
                  <th className="py-2 pr-3">{tx('Atletas')}</th><th className="py-2 pr-3">{tx('Deportes')}</th><th className="py-2 pr-3">{tx('Estado')}</th><th className="py-2">{tx('Alta')}</th>
                </tr></thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r) => (
                    <tr key={r.id} data-lead={r.status}>
                      <td className="py-2 pr-3 text-paper">{r.agency_name ?? '—'}</td>
                      <td className="py-2 pr-3 text-muted">{r.full_name ?? '—'}<br /><span className="text-xs">{r.email ?? tx('(borrado tras la baja)')}</span></td>
                      <td className="py-2 pr-3 text-muted">{r.country ?? '—'}</td>
                      <td className="py-2 pr-3 text-muted">{r.athletes_band ? tx(ATHLETE_BAND_LABEL[r.athletes_band as AthleteBand] ?? r.athletes_band) : '—'}</td>
                      <td className="py-2 pr-3 text-muted">{(r.sports ?? []).map((s) => tx(WAITLIST_SPORT_LABEL[s as WaitlistSport] ?? s)).join(', ') || '—'}</td>
                      <td className="py-2 pr-3">
                        <Badge tone={TONE[r.status]}>{tx(WAITLIST_STATUS_LABEL[r.status])}</Badge>
                        {r.status === 'pending' && <p className="mt-1 text-xs text-faint">{tx(EMAIL_STATUS_LABEL[r.email_status] ?? r.email_status)}</p>}
                        {r.status === 'pending' && (
                          <form action={demo ? undefined : resendWaitlistConfirmation} className="mt-1">
                            <input type="hidden" name="id" value={r.id} />
                            <button className="text-xs font-semibold text-brass hover:underline">{tx('Reenviar confirmación')}</button>
                          </form>
                        )}
                      </td>
                      <td className="py-2 text-muted">{date(r.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 text-xs text-faint">{tx('Retención propuesta (pendiente de decisión de Gala): pendientes sin confirmar, 30 días; confirmados, 12 meses sin actividad; bajas, 30 días (queda solo una huella cifrada del email en la lista de exclusión).')}</p>
        </Card>
      </div>
    </>
  );
}
