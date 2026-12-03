import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadAgencyPlanStatus } from '@/lib/data/agent-home';
import { loadCrm } from '@/lib/data/athletes-crm';
import type { AgencyPlanStatus } from '@/lib/domain/plan-limits';
import { parseCrmFilters, type CrmRow } from '@/lib/domain/athletes-crm';
import { AthletesCrm, CrmError, CrmNoAgency } from './AthletesCrm';
import { PortfolioImport, type InviteRow } from './PortfolioImport';

export const metadata: Metadata = { title: 'Mis atletas' };

/**
 * Prompt 6 · «Mis atletas», el CRM del agente. La proyección se calcula en el servidor con la sesión del agente
 * (RLS de su agencia y permisos de representación) y solo viajan al cliente los campos de CrmRow.
 */
export default async function PortfolioPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession(['agent']);
  const filters = parseCrmFilters(await searchParams);
  let rows: CrmRow[] = [];
  let partial: string[] = [];
  let agency: { id?: string; name: string; verified: boolean } | null = null;
  let invites: InviteRow[] = [];
  let existing: { full_name: string; email: string | null; graduation_year: number | null }[] = [];
  let plan: AgencyPlanStatus | null = null;
  let state: 'ok' | 'no_agency' | 'error' = 'ok';
  try {
    const crm = await loadCrm(session.userId);
    if (crm.state === 'no_agency') state = 'no_agency';
    else {
      agency = crm.agency;
      partial = crm.partial;
      rows = crm.rows;
      existing = crm.rows.map((r) => ({ full_name: r.name, email: null, graduation_year: r.intake }));
      if (crm.agency?.id) {
        plan = await loadAgencyPlanStatus(crm.agency.id);
        const { data: inv } = await (await createClient()).from('agency_athlete_invites')
          .select('id, full_name, email, sport, graduation_year, status, expires_at, created_at')
          .eq('agency_id', crm.agency.id).order('created_at', { ascending: false }).limit(300);
        invites = (inv ?? []) as InviteRow[];
      }
    }
  } catch {
    state = 'error';
  }
  if (state === 'no_agency') return <CrmNoAgency />;
  if (state === 'error') return <CrmError />;
  const importPanel = agency?.id ? <PortfolioImport agencyId={agency.id} agencyName={agency.name} invites={invites} existing={existing} /> : null;
  return <AthletesCrm rows={rows} initial={filters} agency={agency} partial={partial} importPanel={importPanel} plan={plan} />;
}
