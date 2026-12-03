import type { AgencyAutomation } from '@/components/agency/AutomationSettings';
import type { AutomationRunRow } from '@/lib/domain/automations';

/** Datos FICTICIOS para el probador (/preview): agencias y ejecuciones de ejemplo, nunca de producción. */
export const PREVIEW_NOW = '2027-01-10T10:00:00Z';

export function previewAutomationAgencies(mode: 'admin' | 'viewer'): AgencyAutomation[] {
  return [{
    agencyId: '00000000-0000-4000-8000-0000000000a1', agencyName: 'Agencia de ejemplo', canEdit: mode === 'admin',
    deadlineAlerts: true, offerReview: false, updatedAt: '2027-01-08T09:00:00Z', updatedBy: 'Marta (ficticia)',
  }];
}

export function previewAutomationRuns(): AutomationRunRow[] {
  const at = (h: number) => new Date(Date.parse(PREVIEW_NOW) - h * 3600e3).toISOString();
  return [
    { id: 8, rule: 'passport_incomplete', status: 'ok', notices: 2, tasks: 0, flagged: 0, error: null, started_at: at(1), finished_at: at(1) },
    { id: 7, rule: 'document_expiry', status: 'ok', notices: 3, tasks: 0, flagged: 1, error: null, started_at: at(1), finished_at: at(1) },
    { id: 6, rule: 'offer_recorded', status: 'ok', notices: 2, tasks: 1, flagged: 0, error: null, started_at: at(1), finished_at: at(1) },
    { id: 5, rule: 'deadline', status: 'error', notices: 0, tasks: 0, flagged: 0, error: 'Ejemplo de error', started_at: at(1), finished_at: at(1) },
  ];
}
