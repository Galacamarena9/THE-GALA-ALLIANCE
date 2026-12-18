import { createClient } from '@/lib/supabase/server';
import { requestSiteUrl } from '@/lib/site-url';
import { deadlinesCalendar, type IcsDeadline } from '@/lib/domain/ics';
import { log } from '@/lib/observability/log';

/** Exporta los plazos del atleta como calendario (.ics) para Google Calendar, Apple o Outlook. */
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response('auth_required', { status: 401 });

  const { data: apps, error } = await supabase
    .from('applications')
    .select('id, status, opportunities(id, title, deadline, organizations(name))')
    .eq('athlete_id', auth.user.id)
    .neq('status', 'withdrawn');
  // Un fallo de lectura no puede entregar un calendario vacío como si no hubiera plazos.
  if (error) {
    log('error', 'calendar_ics.read_failed', { code: error.code ?? 'unknown' });
    return new Response('No hemos podido preparar tu calendario. Inténtalo de nuevo en unos minutos.', { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }

  const items: IcsDeadline[] = (apps ?? [])
    .map((a) => a.opportunities as unknown as { id: string; title: string; deadline: string | null; organizations: { name: string } | null } | null)
    .filter((o): o is NonNullable<typeof o> & { deadline: string } => Boolean(o?.deadline))
    .map((o) => ({ id: o.id, title: o.title, deadline: o.deadline, organization: o.organizations?.name ?? null }));

  return new Response(deadlinesCalendar(items, await requestSiteUrl()), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="the-gala-alliance-plazos.ics"', 'Cache-Control': 'no-store' },
  });
}
