import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin-guard';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n/server-t';
import { waitlistEmailReady } from '@/lib/waitlist/send';
import { WAITLIST_LEAD_COLUMNS, type WaitlistLeadRow } from '@/lib/domain/waitlist';
import { WaitlistAdminView } from './WaitlistAdminView';

export const metadata: Metadata = { title: 'Lista de espera' };

export default async function WaitlistAdminPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  await requireAdmin('/app/admin/lista-de-espera');
  const sp = await searchParams;
  const tx = await getT();
  const supabase = await createClient();
  const { data } = await supabase.from('waitlist_leads').select(WAITLIST_LEAD_COLUMNS).order('created_at', { ascending: false }).limit(1000);
  const aviso = typeof sp.aviso === 'string' ? sp.aviso.slice(0, 300) : null;
  return <WaitlistAdminView rows={(data ?? []) as WaitlistLeadRow[]} tx={tx} emailReady={waitlistEmailReady()} aviso={aviso} />;
}
