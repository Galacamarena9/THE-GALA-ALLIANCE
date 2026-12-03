import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n/server-t';
import { SupportCenter, type UserTicket } from '@/components/support/SupportCenter';

export const metadata: Metadata = { title: 'Ayuda' };

/** §9 Ayuda: abrir un ticket, ver su estado y el historial. Nunca notas internas (la RLS no las devuelve). */
export default async function SupportPage() {
  const session = await requireSession();
  const [supabase, tx] = await Promise.all([createClient(), getT()]);
  const { data, error } = await supabase.from('support_cases')
    .select('id, subject, body, category, status, created_at, support_case_notes(id, body, author_kind, internal, created_at)')
    .eq('requester_id', session.userId).order('created_at', { ascending: false }).limit(30);
  const tickets: UserTicket[] = (data ?? []).map((c) => ({
    id: c.id, subject: c.subject, body: c.body, category: c.category, status: c.status, created_at: c.created_at,
    messages: (c.support_case_notes ?? [])
      .filter((n) => !n.internal)  // doble barrera: la RLS ya las oculta
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((n) => ({ id: n.id, body: n.body, from: n.author_kind === 'requester' ? 'me' as const : 'staff' as const, created_at: n.created_at })),
  }));
  return <SupportCenter tickets={tickets} error={Boolean(error)} tx={tx} locale={tx.locale} />;
}
