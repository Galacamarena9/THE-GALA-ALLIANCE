import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin-guard';
import { createClient } from '@/lib/supabase/server';
import { parseGlobalFilters, parseGlobalTab, type AdminUserRow, type GlobalOverview, type RevenueRaw } from '@/lib/domain/founder-bi';
import { GlobalView, type Load, type UsersPanel } from './GlobalView';

export const metadata: Metadata = { title: 'Panel global' };

const forbidden = (m: string | undefined) => !!m && /admin_only|permission denied/.test(m);

/**
 * Addendum §1/§3 · Panel global (Super Admin y BI de la fundadora). Doble llave: aquí (sesión admin + doble factor
 * + rol interno) y en cada función de la base de datos, que vuelve a comprobar el rol y solo devuelve agregados.
 *   - Plataforma: super admin · Ingresos: finanzas o super admin · Usuarios: soporte o Trust & Safety (suspender: T&S).
 */
export default async function GlobalAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const tab = parseGlobalTab(sp.tab);
  await requireAdmin(`/app/admin/global?tab=${tab}`);
  const filters = parseGlobalFilters(sp);
  const supabase = await createClient();
  const role = (r: string) => supabase.rpc('has_admin_role', { p_role: r }).then((x) => x.data === true);
  const [isSuper, isFinance, isSupport, isTs, { data: sportRows }] = await Promise.all([
    role('super_admin'), role('finance'), role('support'), role('trust_safety'),
    supabase.from('sports').select('id, name_es').eq('active', true).order('name_es'),
  ]);
  const sports = (sportRows ?? []).map((s) => ({ id: s.id, name: s.name_es }));
  const aviso = typeof sp.aviso === 'string' ? sp.aviso.slice(0, 300) : null;

  let overview: Load<GlobalOverview> | undefined;
  let revenue: Load<RevenueRaw> | undefined;
  let users: UsersPanel | undefined;

  if (tab === 'resumen') {
    if (!isSuper) overview = { ok: false, reason: 'forbidden' };
    else {
      const { data, error } = await supabase.rpc('admin_global_overview', {
        p_from: filters.from, p_to: filters.to, p_country: filters.country ?? undefined, p_sport: filters.sport ?? undefined, p_role: filters.role ?? undefined,
      });
      overview = error || !data ? { ok: false, reason: forbidden(error?.message) ? 'forbidden' : 'error' } : { ok: true, data: data as unknown as GlobalOverview };
    }
  } else if (tab === 'ingresos') {
    if (!isFinance) revenue = { ok: false, reason: 'forbidden' };
    else {
      const { data, error } = await supabase.rpc('admin_revenue_overview', { p_from: filters.from, p_to: filters.to });
      revenue = error || !data ? { ok: false, reason: forbidden(error?.message) ? 'forbidden' : 'error' } : { ok: true, data: data as unknown as RevenueRaw };
    }
  } else {
    const query = (typeof sp.q === 'string' ? sp.q : '').trim().slice(0, 120);
    users = { canSearch: isSupport || isTs, canSuspend: isTs, query, rows: null, error: null };
    if (users.canSearch && query.length >= 3) {
      const { data, error } = await supabase.rpc('admin_user_lookup', { p_query: query });
      if (error) users.error = forbidden(error.message) ? 'Buscar cuentas requiere el rol de soporte o de Trust & Safety.' : 'No se ha podido buscar. Vuelve a intentarlo.';
      else users.rows = (data ?? []) as unknown as AdminUserRow[];
    } else if (users.canSearch && query.length > 0) {
      users.error = 'Escribe al menos 3 letras.';
    }
  }

  return <GlobalView tab={tab} filters={filters} sports={sports} overview={overview} revenue={revenue} users={users} aviso={aviso} />;
}
