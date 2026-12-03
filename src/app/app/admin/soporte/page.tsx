import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin-guard';
import { createClient } from '@/lib/supabase/server';
import { parseSupportFilters } from '@/lib/domain/support';
import { SupportQueueView, type AdminTicket } from '@/components/support/SupportQueueView';

export const metadata: Metadata = { title: 'Soporte' };

/** §9 Cola de soporte (rol interno «support»; la base de datos lo vuelve a comprobar en cada lectura y acción). */
export default async function SupportQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin('/app/admin/soporte');
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('has_admin_role', { p_role: 'support' });
  const filters = parseSupportFilters(sp);
  const aviso = typeof sp.aviso === 'string' ? sp.aviso.slice(0, 300) : null;
  if (!allowed) return <SupportQueueView rows={[]} filters={filters} aviso={aviso} allowed={false} />;
  let q = supabase.from('support_cases')
    .select('id, subject, body, category, status, priority, escalated_at, created_at, updated_at, organizations(name), support_case_notes(id, body, internal, author_kind, created_at)')
    .order('created_at', { ascending: false }).limit(300);
  // Lo cerrado solo se trae si se pide: la cola del día a día es lo activo.
  if (filters.status === 'active') q = q.in('status', ['open', 'in_progress', 'waiting_user']);
  else if (filters.status !== 'all') q = q.eq('status', filters.status);
  const { data, error } = await q;
  const rows: AdminTicket[] = (data ?? []).map((c) => ({
    id: c.id, subject: c.subject, body: c.body, category: c.category, status: c.status, priority: c.priority, escalated_at: c.escalated_at,
    created_at: c.created_at, updated_at: c.updated_at,
    organization: (c.organizations as unknown as { name: string } | null)?.name ?? null,
    notes: c.support_case_notes ?? [],
  }));
  return <SupportQueueView rows={rows} filters={filters} aviso={aviso} error={Boolean(error)} />;
}
