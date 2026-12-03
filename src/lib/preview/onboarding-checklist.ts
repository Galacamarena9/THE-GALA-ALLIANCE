/**
 * «Empieza aquí» con datos FICTICIOS (solo /preview, nunca en producción): misma lógica real (agencySteps,
 * recruitSteps, summarize, checklistMode) sobre hechos de ejemplo.
 */
import type { ChecklistView } from '@/lib/data/onboarding-checklist';
import { agencySteps, checklistMode, recruitSteps, summarize, EMPTY_STATE, type ChecklistState } from '@/lib/domain/onboarding-checklist';

export type PreviewChecklist = 'half' | 'done' | 'hidden';

const state = (v: PreviewChecklist): ChecklistState =>
  v === 'hidden' ? { ...EMPTY_STATE, hiddenAt: new Date().toISOString() } : v === 'done' ? { ...EMPTY_STATE, completedAt: new Date().toISOString() } : EMPTY_STATE;

export function previewAgencyChecklist(v: PreviewChecklist): ChecklistView {
  const full = v === 'done';
  const steps = agencySteps({
    org: { name: 'Agencia de ejemplo', country: 'ES', website: 'https://agencia-ejemplo.test', verification: full ? 'verified' : 'submitted' },
    members: full ? 3 : 1, invitations: 0, athletes: full ? 12 : 4, cases: full ? 2 : 0, notificationPrefs: full ? 5 : 0, subscribed: full,
  });
  const summary = summarize(steps);
  return { kind: 'agency', steps, summary, mode: checklistMode(summary, state(v)) };
}

export function previewRecruitChecklist(v: PreviewChecklist): ChecklistView {
  const full = v === 'done';
  const steps = recruitSteps({
    org: { website: 'https://demo-state.test', verification: full ? 'verified' : 'unverified' },
    programs: 1, needs: full ? 2 : 0, savedSearches: full ? 1 : 0, members: full ? 4 : 1, invitations: 0, candidates: full ? 6 : 0, opportunities: full ? 1 : 0,
  });
  const summary = summarize(steps);
  return { kind: 'recruit', steps, summary, mode: checklistMode(summary, state(v)) };
}
