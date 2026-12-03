import Link from 'next/link';
import { Badge, Card, CardTitle, EmptyState, Notice, PageHeader, buttonClass, inputClass } from '@/components/ui';
import { supportAdminUpdate, supportEscalate, supportSetPriority } from '@/app/actions/support';
import {
  LEGACY_SUPPORT_CATEGORIES, SUPPORT_CATEGORIES, SUPPORT_CATEGORY_LABEL, SUPPORT_PRIORITIES, SUPPORT_PRIORITY_LABEL, SUPPORT_STATUSES,
  SUPPORT_STATUS_LABEL, filterSupportCases, hoursSince, sortSupportQueue, supportSummary,
  type SupportCaseRow, type SupportCategory, type SupportFilters, type SupportPriority, type SupportStatus,
} from '@/lib/domain/support';

export type AdminTicket = SupportCaseRow & {
  organization: string | null;
  notes: { id: string; body: string; internal: boolean; author_kind: string; created_at: string }[];
};

const PRIORITY_TONE: Record<string, 'danger' | 'warn' | 'neutral'> = { urgent: 'danger', high: 'warn', normal: 'neutral', low: 'neutral' };
const date = (d: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const age = (iso: string) => { const h = hoursSince(iso); return h < 48 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} días`; };

/** Query string de los filtros (para volver a la misma vista tras cada acción). */
export function supportFiltersQuery(f: SupportFilters): string {
  const qs = new URLSearchParams();
  if (f.status !== 'active') qs.set('estado', f.status);
  if (f.category !== 'all') qs.set('tema', f.category);
  if (f.priority !== 'all') qs.set('prioridad', f.priority);
  if (f.escalated) qs.set('escalados', '1');
  return qs.toString();
}

/**
 * §9 Cola de soporte: filtros (estado, tema, prioridad, escalados), hilo con notas internas marcadas, responder,
 * nota interna, estado, prioridad y escalado. Cada acción la vuelve a comprobar la base de datos (rol de soporte).
 */
export function SupportQueueView({ rows, filters, aviso, error = false, allowed = true, demo = false }: {
  rows: AdminTicket[]; filters: SupportFilters; aviso: string | null; error?: boolean; allowed?: boolean; demo?: boolean;
}) {
  if (!allowed) return (<><PageHeader kicker="Operaciones Gala" title="Soporte" /><EmptyState title="Sin acceso">Esta cola requiere el rol interno de soporte.</EmptyState></>);
  const list = sortSupportQueue(filterSupportCases(rows, filters));
  const sum = supportSummary(rows);
  const ret = supportFiltersQuery(filters);
  return (
    <>
      <PageHeader kicker="Operaciones Gala" title="Soporte" description="Tickets de cuenta, facturación, verificación, uso de la plataforma y ayuda para empezar. Las notas internas nunca las ve la persona. Cada cambio queda auditado." />
      <div className="space-y-5">
        {demo && <Notice tone="neutral">Ejemplo con datos ficticios.</Notice>}
        {aviso && <div role="status"><Notice tone="neutral">{aviso}</Notice></div>}
        <dl aria-label="Resumen de la cola" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['Activos', sum.active], ['Nos toca mover', sum.waitingUs], ['Escalados', sum.escalated], ['Alta o urgente', sum.urgent]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl border border-line bg-surface p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-display text-2xl font-bold text-paper">{v}</dd></div>
          ))}
        </dl>

        <Card>
          <form method="get" className="grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto] sm:items-end" aria-label="Filtrar tickets">
            <label className="text-xs text-muted">Estado
              <select name="estado" defaultValue={filters.status} className={`${inputClass} mt-1 py-1.5`}>
                <option value="active">Activos</option><option value="all">Todos</option>
                {SUPPORT_STATUSES.map((s) => <option key={s} value={s}>{SUPPORT_STATUS_LABEL[s]}</option>)}
              </select>
            </label>
            <label className="text-xs text-muted">Tema
              <select name="tema" defaultValue={filters.category} className={`${inputClass} mt-1 py-1.5`}>
                <option value="all">Todos</option>
                {[...SUPPORT_CATEGORIES, ...LEGACY_SUPPORT_CATEGORIES].map((c) => <option key={c} value={c}>{SUPPORT_CATEGORY_LABEL[c]}</option>)}
              </select>
            </label>
            <label className="text-xs text-muted">Prioridad
              <select name="prioridad" defaultValue={filters.priority} className={`${inputClass} mt-1 py-1.5`}>
                <option value="all">Todas</option>
                {SUPPORT_PRIORITIES.map((p) => <option key={p} value={p}>{SUPPORT_PRIORITY_LABEL[p]}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 py-2 text-sm text-muted"><input type="checkbox" name="escalados" value="1" defaultChecked={filters.escalated} /> Solo escalados</label>
            <button className={buttonClass('secondary', 'sm')}>Filtrar</button>
          </form>
          <p className="mt-2 text-xs text-faint">¿Necesitas localizar una cuenta? <Link href="/app/admin/ops?view=support" className="text-brass underline underline-offset-2">Búsqueda mínima de personas y organizaciones →</Link></p>
        </Card>

        {error ? (
          <Notice tone="danger">No hemos podido cargar la cola. Recarga la página; si sigue fallando, revisa el estado del sistema en Cumplimiento.</Notice>
        ) : list.length === 0 ? (
          <EmptyState title="No hay tickets con estos filtros">{rows.length ? <Link href="/app/admin/soporte" className="text-brass underline underline-offset-2">Quitar filtros</Link> : 'Cuando alguien escriba desde Ayuda, aparecerá aquí.'}</EmptyState>
        ) : (
          <ul className="space-y-4" aria-label="Tickets">
            {list.map((c) => (
              <li key={c.id} id={`caso-${c.id}`} data-priority={c.priority} data-status={c.status} data-escalated={c.escalated_at ? '1' : '0'}>
                <Card>
                  <CardTitle kicker={`${SUPPORT_CATEGORY_LABEL[c.category as SupportCategory] ?? c.category} · ${age(c.created_at)}${c.organization ? ` · ${c.organization}` : ''}`}
                    action={<span className="flex flex-wrap gap-1.5">
                      {c.escalated_at && <Badge tone="danger">Escalado</Badge>}
                      <Badge tone={PRIORITY_TONE[c.priority] ?? 'neutral'}>{SUPPORT_PRIORITY_LABEL[c.priority as SupportPriority] ?? c.priority}</Badge>
                      <Badge>{SUPPORT_STATUS_LABEL[c.status as SupportStatus] ?? c.status}</Badge>
                    </span>}>{c.subject}</CardTitle>
                  <p className="whitespace-pre-line text-sm text-muted">{c.body}</p>
                  {c.notes.length > 0 && (
                    <ol className="mt-3 space-y-2 text-sm" aria-label="Historial">
                      {[...c.notes].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((n) => (
                        <li key={n.id} className={`rounded-xl p-3 ${n.internal ? 'border border-dashed border-warn/60' : n.author_kind === 'requester' ? 'border border-line' : 'bg-surface-2'}`}>
                          <span className="text-xs text-faint">{n.internal ? 'Nota interna (no la ve la persona)' : n.author_kind === 'requester' ? 'La persona' : 'Respuesta del equipo'} · {date(n.created_at)}</span>
                          <p className="mt-1 whitespace-pre-line text-paper">{n.body}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                  <form action={supportAdminUpdate} className="mt-4 space-y-2 border-t border-line pt-3">
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="return" value={ret} />
                    <label className="block text-xs text-muted">Mensaje
                      <textarea name="note" rows={2} maxLength={4000} className={`${inputClass} mt-1`} />
                    </label>
                    <div className="flex flex-wrap items-end gap-3">
                      <fieldset className="flex flex-wrap gap-3 text-xs text-muted">
                        <legend className="sr-only">Visibilidad del mensaje</legend>
                        <label className="flex items-center gap-1.5"><input type="radio" name="visibility" value="public" /> Respuesta a la persona</label>
                        <label className="flex items-center gap-1.5"><input type="radio" name="visibility" value="internal" defaultChecked /> Nota interna</label>
                      </fieldset>
                      <label className="text-xs text-muted">Estado
                        <select name="status" defaultValue={c.status} className={`${inputClass} mt-1 w-auto py-1.5`}>
                          {SUPPORT_STATUSES.map((s) => <option key={s} value={s}>{SUPPORT_STATUS_LABEL[s]}</option>)}
                        </select>
                      </label>
                      <button className={buttonClass('primary', 'sm')}>Guardar</button>
                    </div>
                  </form>
                  <div className="mt-3 flex flex-wrap items-end gap-4">
                    <form action={supportSetPriority} className="flex items-end gap-2">
                      <input type="hidden" name="id" value={c.id} /><input type="hidden" name="return" value={ret} />
                      <label className="text-xs text-muted">Prioridad
                        <select name="priority" defaultValue={c.priority} className={`${inputClass} mt-1 w-auto py-1.5`}>
                          {SUPPORT_PRIORITIES.map((p) => <option key={p} value={p}>{SUPPORT_PRIORITY_LABEL[p]}</option>)}
                        </select>
                      </label>
                      <button className={buttonClass('secondary', 'sm')}>Cambiar</button>
                    </form>
                    {!c.escalated_at && c.status !== 'closed' && (
                      <details className="text-xs">
                        <summary className="cursor-pointer text-brass">Escalar</summary>
                        <form action={supportEscalate} className="mt-2 flex flex-wrap items-end gap-2">
                          <input type="hidden" name="id" value={c.id} /><input type="hidden" name="return" value={ret} />
                          <label className="text-xs text-muted">Motivo (obligatorio, interno y auditado)
                            <input name="reason" required minLength={10} maxLength={1000} className={`${inputClass} mt-1 py-1.5`} />
                          </label>
                          <button className={buttonClass('secondary', 'sm')}>Confirmar escalado</button>
                        </form>
                      </details>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
