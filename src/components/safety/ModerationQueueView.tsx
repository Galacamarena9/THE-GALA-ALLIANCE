import Link from 'next/link';
import { Badge, Card, CardTitle, EmptyState, Notice, PageHeader, buttonClass, inputClass } from '@/components/ui';
import { moderationDecide, moderationEscalate, moderationNote, moderationTake } from '@/app/actions/moderation';
import { REPORT_MEASURES, REPORT_MEASURE_LABEL } from '@/lib/domain/moderation-measures';
import {
  ENTITY_LABEL, EVENT_LABEL, MODERATION_KINDS, MODERATION_KIND_LABEL, REPORT_REASON_LABEL, REPORT_STATUS_LABEL, SEVERITY_LABEL,
  classifyReport, filterModerationQueue, isPending, pendingByKind, severityOf, sortModerationQueue,
  type ModerationFilters, type QueueRow, type Severity,
} from '@/lib/domain/moderation-queue';
import { hoursSince } from '@/lib/domain/support';

const SEV_TONE: Record<Severity, 'danger' | 'warn' | 'neutral'> = { critical: 'danger', high: 'warn', medium: 'neutral', low: 'neutral' };
const date = (d: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const age = (iso: string) => { const h = hoursSince(iso); return h < 48 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} días`; };

export function moderationFiltersQuery(f: ModerationFilters): string {
  const qs = new URLSearchParams();
  if (f.state !== 'pending') qs.set('estado', f.state);
  if (f.kind !== 'all') qs.set('tipo', f.kind);
  if (f.minors) qs.set('menores', '1');
  return qs.toString();
}

/**
 * §1 Cola de moderación única: todas las denuncias (oportunidades falsas, cifras de beca engañosas, organizaciones
 * fraudulentas, mensajes inapropiados, perfiles falsos, comportamiento sospechoso) con gravedad, evidencia, decisión e
 * historial. Lo que afecta a menores sale primero (lo calcula la base de datos). Solo Trust & Safety.
 */
export function ModerationQueueView({ rows, filters, aviso, error = false, allowed = true, demo = false }: {
  rows: QueueRow[]; filters: ModerationFilters; aviso: string | null; error?: boolean; allowed?: boolean; demo?: boolean;
}) {
  if (!allowed) return (<><PageHeader kicker="Operaciones Gala" title="Moderación" /><EmptyState title="Sin acceso">Esta cola requiere el rol interno de Trust &amp; Safety.</EmptyState></>);
  const list = sortModerationQueue(filterModerationQueue(rows, filters));
  const pending = rows.filter((r) => isPending(r.status));
  const byKind = pendingByKind(rows);
  const ret = moderationFiltersQuery(filters);
  return (
    <>
      <PageHeader kicker="Operaciones Gala" title="Moderación" description="Una sola cola para todas las denuncias. Lo que afecta a menores sale primero. Cada decisión exige motivo y queda auditada." />
      <div className="space-y-5">
        {demo && <Notice tone="neutral">Ejemplo con datos ficticios.</Notice>}
        {aviso && <div role="status"><Notice tone="neutral">{aviso}</Notice></div>}
        <dl aria-label="Resumen de la cola" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Pendientes', pending.length],
            ['Con menores', pending.filter((r) => r.involves_minor).length],
            ['Críticas', pending.filter((r) => severityOf(r) === 'critical').length],
            ['En caso T&S', pending.filter((r) => r.case_id).length],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl border border-line bg-surface p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-display text-2xl font-bold text-paper">{v}</dd></div>
          ))}
        </dl>

        <Card>
          <form method="get" className="grid gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))_auto_auto] sm:items-end" aria-label="Filtrar denuncias">
            <label className="text-xs text-muted">Estado
              <select name="estado" defaultValue={filters.state} className={`${inputClass} mt-1 py-1.5`}>
                <option value="pending">Pendientes</option><option value="decided">Decididas</option><option value="all">Todas</option>
              </select>
            </label>
            <label className="text-xs text-muted">Tipo
              <select name="tipo" defaultValue={filters.kind} className={`${inputClass} mt-1 py-1.5`}>
                <option value="all">Todos</option>
                {MODERATION_KINDS.map((k) => <option key={k} value={k}>{MODERATION_KIND_LABEL[k]} ({byKind[k]})</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 py-2 text-sm text-muted"><input type="checkbox" name="menores" value="1" defaultChecked={filters.minors} /> Solo menores</label>
            <button className={buttonClass('secondary', 'sm')}>Filtrar</button>
          </form>
          <p className="mt-2 text-xs text-faint">Casos complejos (varias denuncias, sanciones con ámbito, apelaciones): <Link href="/app/admin/safety" className="text-brass underline underline-offset-2">Trust &amp; Safety →</Link></p>
        </Card>

        {error ? (
          <Notice tone="danger">No hemos podido cargar la cola. Recarga la página; si sigue fallando, revisa el estado del sistema en Cumplimiento.</Notice>
        ) : list.length === 0 ? (
          <EmptyState title={filters.state === 'pending' ? 'Nada pendiente' : 'No hay denuncias con estos filtros'}>{rows.length ? <Link href="/app/admin/moderacion" className="text-brass underline underline-offset-2">Quitar filtros</Link> : 'Cuando alguien denuncie algo, aparecerá aquí.'}</EmptyState>
        ) : (
          <ul className="space-y-4" aria-label="Denuncias">
            {list.map((r) => {
              const sev = severityOf(r);
              const kind = classifyReport(r.entity_type, r.reason);
              const open = isPending(r.status);
              const evidence = r.events.filter((e) => e.kind === 'evidence');
              return (
                <li key={r.id} id={`denuncia-${r.id}`} data-minor={r.involves_minor ? '1' : '0'} data-severity={sev} data-status={r.status}>
                  <Card className={r.involves_minor && open ? 'border-danger/60' : undefined}>
                    <CardTitle kicker={`${ENTITY_LABEL[r.entity_type] ?? r.entity_type} · ${age(r.created_at)}`}
                      action={<span className="flex flex-wrap gap-1.5">
                        {r.involves_minor && <Badge tone="danger">Menor</Badge>}
                        <Badge tone={SEV_TONE[sev]}>Gravedad {SEVERITY_LABEL[sev].toLowerCase()}</Badge>
                        <Badge>{REPORT_STATUS_LABEL[r.status] ?? r.status}</Badge>
                      </span>}>{MODERATION_KIND_LABEL[kind]}</CardTitle>

                    <section aria-label="Evidencia" className="space-y-1 text-sm">
                      <p className="text-muted">Motivo: <span className="text-paper">{REPORT_REASON_LABEL[r.reason] ?? r.reason}</span>
                        {r.same_entity_reports > 1 && <span className="text-faint"> · {r.same_entity_reports} denuncias sobre lo mismo</span>}
                        {r.case_id && <span className="text-faint"> · <Link href="/app/admin/safety" className="text-brass underline underline-offset-2">en caso de Trust &amp; Safety{r.case_status ? ` (${r.case_status})` : ''}</Link></span>}
                      </p>
                      {r.details ? <blockquote className="border-l-2 border-line pl-3 text-muted">{r.details}</blockquote> : <p className="text-faint">Sin descripción de quien denuncia.</p>}
                      {evidence.length > 0 && <ul className="list-disc pl-5 text-muted">{evidence.map((e, i) => <li key={i}>{e.body}</li>)}</ul>}
                    </section>

                    {!open && (
                      <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm"><span className="text-faint">Decisión{r.decided_at ? ` · ${date(r.decided_at)}` : ''}: </span>
                        <span className="text-paper">{REPORT_STATUS_LABEL[r.status]}{r.decision_reason ? ` — ${r.decision_reason}` : ''}</span></p>
                    )}

                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-brass">Historial ({r.events.length})</summary>
                      <ol className="mt-2 space-y-1 border-l border-line pl-3 text-xs text-muted">
                        {r.events.map((e, i) => <li key={i}><span className="text-faint">{date(e.at)}</span> · {EVENT_LABEL[e.kind] ?? e.kind}: {e.body}</li>)}
                      </ol>
                    </details>

                    {open && (
                      <div className="mt-4 space-y-3 border-t border-line pt-3">
                        <form action={moderationDecide} className="space-y-2">
                          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="return" value={ret} />
                          <label className="block text-xs text-muted">Motivo de la decisión (obligatorio, mín. 10 caracteres)
                            <input name="reason" required minLength={10} maxLength={2000} className={`${inputClass} mt-1 py-1.5`} />
                          </label>
                          <div className="flex flex-wrap items-end gap-2">
                            <label className="text-xs text-muted">Medida si actúas
                              <select name="measure" defaultValue="" className={`${inputClass} mt-1 w-auto py-1.5`}>
                                <option value="">Sin medida (ya corregido)</option>
                                {REPORT_MEASURES.filter((m) => m !== 'escalate').map((m) => <option key={m} value={m}>{REPORT_MEASURE_LABEL[m]}</option>)}
                              </select>
                            </label>
                            <button name="decision" value="actioned" className={buttonClass('primary', 'sm')}>Actuar</button>
                            <button name="decision" value="dismissed" className={buttonClass('secondary', 'sm')}>Desestimar</button>
                          </div>
                        </form>
                        <div className="flex flex-wrap items-start gap-3">
                          {r.status === 'open' && (
                            <form action={moderationTake}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="return" value={ret} /><button className={buttonClass('secondary', 'sm')}>Tomar (en revisión)</button></form>
                          )}
                          {!r.case_id && (
                            <form action={moderationEscalate}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="return" value={ret} /><button className={buttonClass('secondary', 'sm')}>Escalar a caso</button></form>
                          )}
                          <details className="text-xs">
                            <summary className="cursor-pointer py-2 text-brass">Añadir nota o evidencia</summary>
                            <form action={moderationNote} className="mt-2 flex flex-wrap items-end gap-2">
                              <input type="hidden" name="id" value={r.id} /><input type="hidden" name="return" value={ret} />
                              <label className="text-xs text-muted">Tipo
                                <select name="kind" defaultValue="evidence" className={`${inputClass} mt-1 w-auto py-1.5`}><option value="evidence">Evidencia</option><option value="note">Nota</option></select>
                              </label>
                              <label className="flex-1 text-xs text-muted">Texto
                                <input name="body" required minLength={3} maxLength={2000} className={`${inputClass} mt-1 py-1.5`} />
                              </label>
                              <button className={buttonClass('secondary', 'sm')}>Guardar</button>
                            </form>
                          </details>
                        </div>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
