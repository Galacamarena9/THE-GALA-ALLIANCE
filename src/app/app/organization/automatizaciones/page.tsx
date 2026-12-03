import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { ButtonLink, PageHeader } from '@/components/ui';
import { AutomationSettings, type AgencyAutomation } from '@/components/agency/AutomationSettings';
import { saveAutomationSettings } from '@/app/actions/automations';

export const metadata: Metadata = { title: 'Avisos automáticos' };

export default async function AutomationSettingsPage({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const session = await requireSession(['agent']);
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: memberships, error } = await supabase
    .from('organization_members')
    .select('member_role, agency_role, organizations!inner(id, name, type)')
    .eq('user_id', session.userId)
    .eq('organizations.type', 'agency');
  const orgs = (memberships ?? []).map((m) => ({
    role: m.member_role as string, agencyRole: m.agency_role as string | null,
    org: m.organizations as unknown as { id: string; name: string },
  }));
  const ids = orgs.map((o) => o.org.id);
  const { data: settings, error: sErr } = ids.length
    ? await supabase.from('automation_settings').select('agency_id, deadline_alerts, offer_review, updated_at, updated_by, profiles:updated_by(display_name)').in('agency_id', ids)
    : { data: [], error: null };
  const byId = new Map((settings ?? []).map((s) => [s.agency_id as string, s]));
  const agencies: AgencyAutomation[] = orgs.map(({ role, agencyRole, org }) => {
    const s = byId.get(org.id);
    return {
      agencyId: org.id, agencyName: org.name,
      canEdit: ['owner', 'admin'].includes(role) || ['owner', 'admin'].includes(agencyRole ?? ''),
      deadlineAlerts: s?.deadline_alerts ?? true, offerReview: s?.offer_review ?? true,
      updatedAt: (s?.updated_at as string | undefined) ?? null,
      updatedBy: ((s?.profiles as unknown as { display_name: string | null } | null)?.display_name) ?? null,
    };
  });
  return (
    <>
      <PageHeader kicker="Agencia" title="Avisos automáticos" description="Qué recordatorios recibe tu equipo sin que nadie tenga que acordarse. Solo avisamos a quien ya tiene acceso al atleta." action={<ButtonLink href="/app/organization" variant="secondary">Volver</ButtonLink>} />
      <AutomationSettings agencies={agencies} state={error || sErr ? 'error' : 'ok'} saved={sp.guardado === 'ok' ? 'ok' : sp.guardado === 'error' ? 'error' : null} action={saveAutomationSettings} />
    </>
  );
}
