import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadRecruitOrgs } from '@/lib/data/recruit';
import { DIVISION_LABEL, ORG_TYPE_LABEL, ORG_TYPE_LABEL_EN } from '@/lib/domain/labels';
import { getLocale } from '@/lib/i18n/server';
import { PER_GROUP, cleanQuery, remoteGroupsFor, type RemoteGroup, type RemoteGroupId, type RemoteResults, type SearchHit } from '@/lib/domain/universal-search';
import type { Division } from '@/lib/types';

export const runtime = 'nodejs';

const bodySchema = z.object({ q: z.string().max(200) });
const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Búsqueda universal (Ctrl/⌘ + K). Solo lectura y SIEMPRE con la sesión de quien busca (cliente de servidor con su
 * cookie, nunca service_role): la RLS decide qué filas existen para él. No busca atletas: los atletas de la paleta son
 * los de la cartera del agente, que el layout ya carga con su misma RLS. Cada grupo falla por separado y lo dice.
 *
 * - Oportunidades: `opportunities` con status = 'published' (lo mismo que /app/opportunities).
 * - Universidades: catálogo `institutions` (lectura pública); si el catálogo está vacío se avisa.
 * - Organizaciones: `organizations` con verification_status = 'verified' (las que tienen página pública).
 * - Listas: shortlists del equipo (`org_shortlists`) para el staff con organización; listas propias
 *   (`saved_athletes.list_name`, solo las suyas) para agentes y marcas.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'auth_required' }, { status: 401, headers: NO_STORE });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: NO_STORE });
  const term = cleanQuery(parsed.data.q);
  if (!term) return NextResponse.json({ q: '', results: {} }, { headers: NO_STORE });

  const supabase = await createClient();
  const like = `%${term}%`;
  const en = (await getLocale()) === 'en';
  const agentLike = session.roles.some((r) => r === 'agent' || r === 'brand');
  const recruitOrgs = agentLike ? [] : await loadRecruitOrgs(session.userId).catch(() => []);
  const groups = remoteGroupsFor(session.roles, recruitOrgs.length > 0);

  const run = async (fn: () => Promise<RemoteGroup>): Promise<RemoteGroup> => {
    try { return await fn(); } catch { return { ok: false, items: [] }; }
  };
  const tasks: Record<RemoteGroupId, () => Promise<RemoteGroup>> = {
    opportunities: async () => {
      const { data, error } = await supabase.from('opportunities').select('id, title, location, deadline, organizations(name)')
        .eq('status', 'published').ilike('title', like).order('deadline', { ascending: true, nullsFirst: false }).limit(PER_GROUP);
      if (error) return { ok: false, items: [] };
      return { ok: true, items: (data ?? []).map((o): SearchHit => ({
        href: `/app/opportunities/${o.id}`, label: o.title,
        desc: [(o.organizations as unknown as { name: string } | null)?.name, o.location].filter(Boolean).join(' · ') || undefined,
      })) };
    },
    universities: async () => {
      const { data, error } = await supabase.from('institutions').select('id, name, city, state, division').ilike('name', like).order('name').limit(PER_GROUP);
      if (error) return { ok: false, items: [] };
      const items = (data ?? []).map((i): SearchHit => ({
        href: `/app/universities/${i.id}`, label: i.name,
        desc: [[i.city, i.state].filter(Boolean).join(', '), i.division ? DIVISION_LABEL[i.division as Division] ?? null : null].filter(Boolean).join(' · ') || undefined,
      }));
      if (items.length) return { ok: true, items };
      // Sin coincidencias: ¿no está o es que el catálogo aún no se ha cargado? Se distingue para no confundir.
      const { count } = await supabase.from('institutions').select('id', { count: 'exact', head: true });
      return { ok: true, items, note: count === 0 ? 'catalog_empty' : undefined };
    },
    organizations: async () => {
      const { data, error } = await supabase.from('organizations').select('id, name, type, city, country')
        .eq('verification_status', 'verified').ilike('name', like).order('name').limit(PER_GROUP);
      if (error) return { ok: false, items: [] };
      return { ok: true, items: (data ?? []).map((o): SearchHit => {
        const type = (en ? ORG_TYPE_LABEL_EN : ORG_TYPE_LABEL)[o.type as keyof typeof ORG_TYPE_LABEL] ?? o.type;
        return { href: `/organizaciones/${o.id}`, label: o.name, desc: [type, [o.city, o.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || undefined };
      }) };
    },
    lists: async () => {
      if (!agentLike && recruitOrgs.length) {
        const { data, error } = await supabase.from('org_shortlists').select('id, name')
          .in('organization_id', recruitOrgs.map((o) => o.id)).is('archived_at', null).ilike('name', like).order('updated_at', { ascending: false }).limit(PER_GROUP);
        if (error) return { ok: false, items: [] };
        return { ok: true, items: (data ?? []).map((l): SearchHit => ({ href: `/app/recruit/shortlists/${l.id}`, label: l.name })) };
      }
      const { data, error } = await supabase.from('saved_athletes').select('list_name').eq('owner_id', session.userId).ilike('list_name', like).limit(200);
      if (error) return { ok: false, items: [] };
      const names = [...new Set((data ?? []).map((r) => r.list_name as string | null).filter((n): n is string => !!n))].slice(0, PER_GROUP);
      return { ok: true, items: names.map((n): SearchHit => ({ href: `/app/lists?list=${encodeURIComponent(n)}`, label: n })) };
    },
  };

  const entries = await Promise.all(groups.map(async (g) => [g, await run(tasks[g])] as const));
  const results: RemoteResults = Object.fromEntries(entries);
  return NextResponse.json({ q: term, results }, { headers: NO_STORE });
}
