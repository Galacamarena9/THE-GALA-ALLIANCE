import { Badge, Card, CardTitle } from '@/components/ui';
import { RULE_LABEL, summarizeRuns, type AutomationRunRow } from '@/lib/domain/automations';

const date = (d: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d));
const STATUS: Record<AutomationRunRow['status'], { label: string; tone: 'ok' | 'danger' | 'warn' | 'neutral' }> = {
  ok: { label: 'Correcta', tone: 'ok' }, error: { label: 'Error', tone: 'danger' }, running: { label: 'En curso', tone: 'warn' }, skipped: { label: 'Omitida', tone: 'neutral' },
};

/** Registro de ejecuciones del motor de automatizaciones (solo admins de plataforma; la RLS lo vuelve a filtrar). */
export function AutomationRunsCard({ runs, error = false, now }: { runs: AutomationRunRow[]; error?: boolean; now?: string }) {
  const s = summarizeRuns(runs, now);
  return (
    <Card className="mt-5" data-testid="automation-runs">
      <CardTitle kicker="Automatizaciones" action={<Badge tone={error || s.errors24h ? 'danger' : s.stale ? 'warn' : 'ok'}>{error ? 'Sin datos' : s.errors24h ? `${s.errors24h} con error` : s.stale ? 'Sin ejecuciones recientes' : 'Al día'}</Badge>}>Ejecuciones</CardTitle>
      {error ? (
        <p className="text-sm text-danger" role="alert">No se ha podido leer el registro de ejecuciones.</p>
      ) : !runs.length ? (
        <p className="text-sm text-muted">Todavía no hay ejecuciones. Con pg_cron activo corre cada hora; sin él, ver docs/ops/AUTOMATIONS.md.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">Últimas 24 h: {s.notices24h} avisos · {s.tasks24h} tareas · {s.flagged24h} documentos marcados.</p>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de ejecuciones">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Últimas ejecuciones por regla</caption>
              <thead className="text-xs text-faint"><tr><th scope="col" className="py-2 pr-3 font-medium">Regla</th><th scope="col" className="py-2 pr-3 font-medium">Cuándo</th><th scope="col" className="py-2 pr-3 font-medium">Avisos</th><th scope="col" className="py-2 pr-3 font-medium">Tareas</th><th scope="col" className="py-2 pr-3 font-medium">Marcas</th><th scope="col" className="py-2 font-medium">Estado</th></tr></thead>
              <tbody className="divide-y divide-line">
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 text-paper">{RULE_LABEL[r.rule] ?? r.rule}</td>
                    <td className="py-2 pr-3 text-muted"><time dateTime={r.started_at}>{date(r.started_at)}</time></td>
                    <td className="py-2 pr-3 text-muted">{r.notices}</td>
                    <td className="py-2 pr-3 text-muted">{r.tasks}</td>
                    <td className="py-2 pr-3 text-muted">{r.flagged}</td>
                    <td className="py-2"><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>{r.error && <span className="ml-2 text-xs text-danger">{r.error}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}
