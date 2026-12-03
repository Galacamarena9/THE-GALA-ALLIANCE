import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { bestEffort } from '@/lib/supabase/must';
import { logEvent } from '@/lib/events';
import { loadAgencyPlanStatus } from '@/lib/data/agent-home';
import type { RecruitOrg } from '@/lib/data/recruit';
import {
  agencySteps, recruitSteps, summarize, checklistMode, progressDelta, stepEventKey, completedEventKey, EMPTY_STATE,
  type ChecklistKind, type ChecklistState, type ChecklistStep, type ChecklistSummary, type OrgVerification,
} from '@/lib/domain/onboarding-checklist';

/**
 * «Empieza aquí»: datos reales de cada paso, siempre con la sesión del usuario (la RLS decide qué cuenta).
 * Si una sola consulta falla no se enseña la lista (mejor nada que un paso marcado mal).
 */
export interface ChecklistView {
  kind: ChecklistKind;
  steps: ChecklistStep[];
  summary: ChecklistSummary;
  mode: 'list' | 'hidden' | 'done' | 'gone';
}

type Supa = Awaited<ReturnType<typeof createClient>>;
type CountRes = { count: number | null; error: unknown };
const n = (r: CountRes) => {
  if (r.error) throw new Error('checklist_query_failed');
  return r.count ?? 0;
};

async function readState(supabase: Supa, userId: string, kind: ChecklistKind): Promise<ChecklistState> {
  const { data, error } = await supabase.from('onboarding_checklist_state').select('hidden_at, completed_at, logged_steps').eq('user_id', userId).eq('kind', kind).maybeSingle();
  if (error) throw new Error('checklist_state_failed');
  return data ? { hiddenAt: data.hidden_at, completedAt: data.completed_at, loggedSteps: data.logged_steps ?? [] } : EMPTY_STATE;
}

/** Mide la activación una sola vez por paso (estado propio + clave de idempotencia en product_events). */
async function record(supabase: Supa, userId: string, kind: ChecklistKind, steps: ChecklistStep[], st: ChecklistState): Promise<ChecklistState> {
  const d = progressDelta(steps, st);
  if (!d.newSteps.length && !d.activatedNow) return st;
  const completedAt = d.activatedNow ? new Date().toISOString() : st.completedAt;
  bestEffort(await supabase.from('onboarding_checklist_state').upsert({
    user_id: userId, kind, logged_steps: d.loggedSteps, completed_at: completedAt, updated_at: new Date().toISOString(),
  }), 'onboarding_checklist_state.upsert');
  const required = new Map(steps.map((s) => [s.key, s.required]));
  await Promise.all(d.newSteps.map((step) => logEvent('onboarding_step_completed', { kind, step, required: required.get(step) ?? false }, stepEventKey(kind, step))));
  if (d.activatedNow) await logEvent('onboarding_completed', { kind, source: 'checklist' }, completedEventKey(kind));
  return { ...st, loggedSteps: d.loggedSteps, completedAt };
}

async function finish(supabase: Supa, userId: string, kind: ChecklistKind, steps: ChecklistStep[]): Promise<ChecklistView> {
  const st = await record(supabase, userId, kind, steps, await readState(supabase, userId, kind));
  const summary = summarize(steps);
  return { kind, steps, summary, mode: checklistMode(summary, st) };
}

/** Lista de la agencia (la primera agencia de la persona, la misma que usa su Inicio). null si no hay agencia o falla. */
export async function loadAgencyChecklist(userId: string): Promise<ChecklistView | null> {
  try {
    const supabase = await createClient();
    const { data: m, error } = await supabase.from('organization_members')
      .select('organization_id, organizations!inner(id, name, type, country, website, verification_status)')
      .eq('user_id', userId).eq('organizations.type', 'agency').limit(1).maybeSingle();
    if (error || !m) return null;
    const o = m.organizations as unknown as { id: string; name: string; country: string | null; website: string | null; verification_status: OrgVerification };
    const [members, invitations, reps, invites, cases, prefs, plan] = await Promise.all([
      supabase.from('organization_members').select('user_id', { count: 'exact', head: true }).eq('organization_id', o.id),
      supabase.from('organization_invitations').select('id', { count: 'exact', head: true }).eq('organization_id', o.id).in('status', ['pending', 'accepted']),
      supabase.from('agent_representations').select('id', { count: 'exact', head: true }).eq('agency_id', o.id),
      supabase.from('agency_athlete_invites').select('id', { count: 'exact', head: true }).eq('agency_id', o.id),
      supabase.from('recruiting_cases').select('id', { count: 'exact', head: true }).eq('agency_id', o.id),
      supabase.from('notification_preferences').select('category', { count: 'exact', head: true }).eq('user_id', userId),
      loadAgencyPlanStatus(o.id),
    ]);
    const steps = agencySteps({
      org: { name: o.name, country: o.country, website: o.website, verification: o.verification_status },
      members: n(members), invitations: n(invitations), athletes: n(reps) + n(invites), cases: n(cases),
      notificationPrefs: n(prefs), subscribed: plan?.source === 'subscription',
    });
    return await finish(supabase, userId, 'agency', steps);
  } catch {
    return null;
  }
}

/** Lista del coach o la universidad para la organización que está viendo. */
export async function loadRecruitChecklist(userId: string, org: RecruitOrg): Promise<ChecklistView | null> {
  try {
    const supabase = await createClient();
    const [{ data: o, error }, programs, needs, searches, members, invitations, shortlisted, candidates, opps] = await Promise.all([
      supabase.from('organizations').select('website, verification_status').eq('id', org.id).maybeSingle(),
      supabase.from('org_programs').select('id', { count: 'exact', head: true }).eq('organization_id', org.id).is('archived_at', null),
      supabase.from('recruiting_needs').select('id', { count: 'exact', head: true }).eq('organization_id', org.id),
      supabase.from('org_saved_searches').select('id', { count: 'exact', head: true }).eq('organization_id', org.id).eq('status', 'active'),
      supabase.from('organization_members').select('user_id', { count: 'exact', head: true }).eq('organization_id', org.id),
      supabase.from('organization_invitations').select('id', { count: 'exact', head: true }).eq('organization_id', org.id).in('status', ['pending', 'accepted']),
      supabase.from('org_shortlist_members').select('athlete_id', { count: 'exact', head: true }).eq('organization_id', org.id),
      supabase.from('org_candidates').select('id', { count: 'exact', head: true }).eq('organization_id', org.id),
      supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('organization_id', org.id).in('status', ['published', 'pending_review']),
    ]);
    if (error || !o) return null;
    const steps = recruitSteps({
      org: { website: o.website, verification: o.verification_status as OrgVerification },
      programs: n(programs), needs: n(needs), savedSearches: n(searches), members: n(members), invitations: n(invitations),
      candidates: n(shortlisted) + n(candidates), opportunities: n(opps),
    });
    return await finish(supabase, userId, 'recruit', steps);
  } catch {
    return null;
  }
}
