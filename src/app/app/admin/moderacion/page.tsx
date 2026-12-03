import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin-guard';
import { createClient } from '@/lib/supabase/server';
import { parseModerationFilters, type QueueEvent, type QueueRow } from '@/lib/domain/moderation-queue';
import { ModerationQueueView } from '@/components/safety/ModerationQueueView';

export const metadata: Metadata = { title: 'Moderación' };

/** §1 Cola de moderación única (rol Trust & Safety; la función moderation_queue lo vuelve a exigir). */
export default async function ModerationQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin('/app/admin/moderacion');
  const sp = await searchParams;
  const supabase = await createClient();
  const filters = parseModerationFilters(sp);
  const aviso = typeof sp.aviso === 'string' ? sp.aviso.slice(0, 300) : null;
  const { data: allowed } = await supabase.rpc('has_admin_role', { p_role: 'trust_safety' });
  if (!allowed) return <ModerationQueueView rows={[]} filters={filters} aviso={aviso} allowed={false} />;
  const { data, error } = await supabase.rpc('moderation_queue', { p_open_only: filters.state === 'pending', p_limit: 300 });
  const rows: QueueRow[] = ((data ?? []) as unknown as (Omit<QueueRow, 'events'> & { events: unknown })[]).map((r) => ({ ...r, events: (Array.isArray(r.events) ? r.events : []) as unknown as QueueEvent[] }));
  return <ModerationQueueView rows={rows} filters={filters} aviso={aviso} error={Boolean(error)} />;
}
