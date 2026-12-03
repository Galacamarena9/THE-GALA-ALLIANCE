import 'server-only';
import type { createClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * ¿Sobre quién recae la medida? Persona u organización responsable del contenido denunciado.
 * Usa el cliente de quien decide: la RLS sigue decidiendo qué puede leer.
 */
export async function reportSubject(supabase: Client, type: string, id: string): Promise<{ user: string | null; org: string | null }> {
  const one = async (table: string, cols: string) =>
    (await supabase.from(table as 'opportunities').select(cols).eq('id', id).maybeSingle()).data as unknown as Record<string, string | null> | null;
  switch (type) {
    case 'organization': return { user: null, org: id };
    case 'athlete_profile': return { user: id, org: null };
    case 'athlete_update': return { user: (await one('athlete_updates', 'athlete_id'))?.athlete_id ?? null, org: null };
    case 'opportunity': return { user: null, org: (await one('opportunities', 'organization_id'))?.organization_id ?? null };
    case 'campaign': return { user: null, org: (await one('brand_campaigns', 'organization_id'))?.organization_id ?? null };
    case 'contact_request': { const r = await one('contact_requests', 'organization_id, requested_by'); return { user: r?.requested_by ?? null, org: r?.organization_id ?? null }; }
    case 'news_post': { const r = await one('news_posts', 'organization_id, author_id'); return { user: r?.organization_id ? null : r?.author_id ?? null, org: r?.organization_id ?? null }; }
    default: return { user: null, org: null };
  }
}
