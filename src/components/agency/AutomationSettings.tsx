import { Badge, Card, CardTitle, EmptyState, Notice, buttonClass } from '@/components/ui';
import { AUTOMATION_RULES } from '@/lib/domain/automations';

export interface AgencyAutomation {
  agencyId: string;
  agencyName: string;
  /** Solo owner/admin de la agencia la cambia (la base de datos lo vuelve a comprobar). */
  canEdit: boolean;
  deadlineAlerts: boolean;
  offerReview: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

const date = (d: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d));

/**
 * Ajustes de avisos automáticos de una agencia (Addendum §5): activar o desactivar, para todo el equipo, los avisos de
 * plazos (7 y 2 días) y la revisión de ofertas registradas. Lo demás (documentos, Passport) es del atleta.
 * `action` ausente = vista de ejemplo (preview): el formulario se muestra pero no se envía.
 */
export function AutomationSettings({ agencies, state = 'ok', saved = null, action }: {
  agencies: AgencyAutomation[];
  state?: 'ok' | 'error';
  saved?: 'ok' | 'error' | null;
  action?: (formData: FormData) => void | Promise<void>;
}) {
  if (state === 'error') {
    return <Notice tone="danger">No hemos podido cargar los ajustes. Vuelve a intentarlo en unos minutos.</Notice>;
  }
  if (!agencies.length) {
    return (
      <EmptyState title="Aún no perteneces a ninguna agencia">
        Los avisos automáticos se configuran por agencia. Cuando formes parte de una, aparecerá aquí.
      </EmptyState>
    );
  }
  const togglable = AUTOMATION_RULES.filter((r) => r.agencyToggle);
  const fixed = AUTOMATION_RULES.filter((r) => !r.agencyToggle);
  return (
    <div className="space-y-5" data-testid="automation-settings">
      {saved === 'ok' && <Notice tone="ok">Ajustes guardados. Se aplican desde la próxima ejecución (cada hora).</Notice>}
      {saved === 'error' && <Notice tone="danger">No se han guardado los cambios. Solo el owner o un admin de la agencia puede cambiarlos.</Notice>}
      {!action && <Notice tone="neutral">Ejemplo con datos ficticios: los cambios no se guardan.</Notice>}
      {agencies.map((a) => (
        <Card key={a.agencyId}>
          <CardTitle kicker="Agencia" action={<Badge tone={a.canEdit ? 'brass' : 'neutral'}>{a.canEdit ? 'Puedes cambiarlo' : 'Solo lectura'}</Badge>}>{a.agencyName}</CardTitle>
          <form action={action} className="space-y-4">
            <input type="hidden" name="agency_id" value={a.agencyId} />
            <fieldset disabled={!a.canEdit || !action} className="space-y-3">
              <legend className="sr-only">Avisos automáticos de {a.agencyName}</legend>
              {togglable.map((r) => {
                const name = r.key === 'deadline' ? 'deadline_alerts' : 'offer_review';
                const on = r.key === 'deadline' ? a.deadlineAlerts : a.offerReview;
                const id = `${a.agencyId}-${name}`;
                return (
                  <div key={r.key} className="flex items-start gap-3 rounded-xl border border-line p-3">
                    <input id={id} type="checkbox" name={name} defaultChecked={on} className="mt-1 h-5 w-5 accent-[var(--color-brass)]" />
                    <label htmlFor={id} className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-paper">{r.label}</span>
                      <span className="block text-xs text-muted">{r.key === 'deadline'
                        ? 'Aviso a los agentes asignados cuando una oferta o un plazo de su atleta vence en 7 y en 2 días.'
                        : 'Aviso a los agentes asignados y tarea «Revisar la oferta» en el proceso con esa universidad.'}</span>
                    </label>
                  </div>
                );
              })}
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-faint">
                {a.updatedAt ? `Último cambio: ${date(a.updatedAt)}${a.updatedBy ? ` · ${a.updatedBy}` : ''}` : 'Sin cambios: las dos reglas están activas por defecto.'}
              </p>
              {a.canEdit && <button type="submit" disabled={!action} className={buttonClass('primary', 'sm')}>Guardar</button>}
            </div>
          </form>
        </Card>
      ))}
      <Card>
        <CardTitle kicker="Siempre activas">Lo que no depende de la agencia</CardTitle>
        <ul className="space-y-2 text-sm text-muted">
          {fixed.map((r) => <li key={r.key}><span className="text-paper">{r.label}:</span> {r.who.toLowerCase()}.</li>)}
        </ul>
        <p className="mt-3 text-xs text-faint">Solo avisamos a quien ya tiene acceso: el agente asignado con el permiso que el atleta le dio, y la familia con su permiso. Nunca dos veces por lo mismo.</p>
      </Card>
    </div>
  );
}
