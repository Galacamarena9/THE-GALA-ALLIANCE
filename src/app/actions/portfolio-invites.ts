'use server';

import { must } from '@/lib/supabase/must';
import { revalidatePath } from 'next/cache';
import { planLimitMessage } from '@/lib/domain/plan-limits';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { logEvent } from '@/lib/events';
import { requestSiteUrl } from '@/lib/site-url';
import { parseCsv } from '@/lib/domain/csv-import';
import { DUPLICATE_LABEL, findDuplicates, importable, parsePortfolioTable, type ColumnMap, type ExistingAthlete, type ReportLine } from '@/lib/domain/portfolio-import';
import { loadAgentSources } from '@/lib/data/agent-home';

export interface InviteLink { id: string; name: string; email: string | null; link: string }
export interface ImportState { error?: string; created?: InviteLink[]; errors?: { line: number; message: string }[]; report?: ReportLine[] }

/** Enlace de invitación con la dirección pública (o la de la visita si no está configurada). */
const linkFor = (base: string, token: string) => `${base}/invite/agencia/${token}`;

const mapField = z.union([z.literal(''), z.coerce.number().int().min(-1).max(200)]).optional().transform((v) => (v === '' || v == null ? undefined : v));

/**
 * Lo que la agencia ya tiene: invitaciones abiertas o reclamadas y atletas en su cartera (solo con su sesión y RLS).
 * null si no se ha podido leer: sin esa lista no se pueden detectar duplicados, así que no se importa.
 */
async function existingFor(userId: string, agencyId: string): Promise<ExistingAthlete[] | null> {
  const supabase = await createClient();
  const { data: inv, error } = await supabase.from('agency_athlete_invites').select('full_name, email, graduation_year, status')
    .eq('agency_id', agencyId).neq('status', 'revoked').limit(2000);
  if (error) return null;
  const out: ExistingAthlete[] = ((inv ?? []) as { full_name: string; email: string | null; graduation_year: number | null }[])
    .map((i) => ({ full_name: i.full_name, email: i.email, graduation_year: i.graduation_year }));
  let src: Awaited<ReturnType<typeof loadAgentSources>>;
  try {
    src = await loadAgentSources(userId);
  } catch {
    return null; // la cartera no se ha podido leer (loadAgentSources lanza): no se sabe quién está ya
  }
  if (src?.agency.id === agencyId) for (const e of src.entries) out.push({ full_name: e.name, email: null, graduation_year: e.graduationYear ?? null });
  return out;
}

/**
 * Importa la cartera (Excel leído en el navegador o CSV) y devuelve un enlace personal por atleta, mostrado una sola vez.
 * Nunca sobrescribe a nadie: solo crea invitaciones. Los duplicados seguros se saltan siempre; los posibles, salvo que la agencia los confirme.
 * Devuelve un informe por línea: importado, duplicado, con errores o sin importar.
 */
export async function importPortfolio(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const session = await requireSession(['agent']);
  const parsed = z.object({
    agency_id: z.string().uuid(), csv: z.string().min(1).max(500_000),
    map_full_name: mapField, map_email: mapField, map_sport: mapField, map_graduation_year: mapField,
    include_possible: z.literal('on').optional(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Sube tu Excel o pega un CSV con al menos la columna «Nombre».' };
  const d = parsed.data;
  const map: Partial<ColumnMap> = { full_name: d.map_full_name, email: d.map_email, sport: d.map_sport, graduation_year: d.map_graduation_year };
  for (const k of Object.keys(map) as (keyof ColumnMap)[]) if (map[k] === undefined) delete map[k];
  const result = parsePortfolioTable(parseCsv(d.csv), map);
  const report: ReportLine[] = result.errors.map((e) => ({ line: e.line, name: '', status: 'invalid', detail: e.message }));
  if (result.fatal && !result.rows.length) return { error: result.fatal, errors: result.errors, report };
  if (!result.rows.length) return { error: 'No hay ninguna fila válida que importar.', errors: result.errors, report };

  const existing = await existingFor(session.userId, d.agency_id);
  if (!existing) return { error: 'No hemos podido comprobar tu cartera para evitar duplicados. Vuelve a intentarlo en unos segundos.', errors: result.errors, report };
  const dups = findDuplicates(result.rows, existing);
  const take = importable(dups, d.include_possible === 'on');
  const supabase = await createClient();
  const created: InviteLink[] = [];
  const site = await requestSiteUrl();
  const lineOf = (i: number) => result.lines?.[i] ?? i + 2;
  let stop: string | null = null;
  for (const [i, r] of result.rows.entries()) {
    if (stop) { report.push({ line: lineOf(i), name: r.full_name, status: 'skipped', detail: 'No se llegó a importar.' }); continue; }
    if (!take[i]) { report.push({ line: lineOf(i), name: r.full_name, status: 'duplicate', detail: `${DUPLICATE_LABEL[dups[i]!.kind]} (${dups[i]!.match}).` }); continue; }
    const { data, error } = await supabase.rpc('agency_invite_create', {
      p_agency: d.agency_id, p_name: r.full_name, p_email: r.email ?? undefined, p_sport: r.sport ?? undefined, p_year: r.graduation_year ?? undefined,
    });
    if (error) {
      if (error.message.includes('not_allowed')) return { error: 'No tienes permiso para importar en esta agencia.' };
      const limit = planLimitMessage(error.message);
      stop = limit ? `${limit} Se han creado ${created.length} invitaciones.`
        : error.message.includes('too_many_open_invites') ? 'Tienes 500 invitaciones abiertas: espera a que las reclamen o cancela alguna.'
        : 'No se ha podido terminar la importación. Lo creado hasta ahora se conserva.';
      report.push({ line: lineOf(i), name: r.full_name, status: 'skipped', detail: 'No se llegó a importar.' });
      continue;
    }
    const row = (data as { id: string; token: string }[] | null)?.[0];
    if (row) {
      created.push({ id: row.id, name: r.full_name, email: r.email, link: linkFor(site, row.token) });
      report.push({ line: lineOf(i), name: r.full_name, status: 'imported', detail: '' });
    }
  }
  await logEvent('athlete_invited', { count: created.length, source: 'portfolio_import', duplicates: report.filter((l) => l.status === 'duplicate').length });
  revalidatePath('/app/portfolio');
  return { created, errors: result.errors, report, ...(stop ? { error: stop } : {}) };
}

/** Enlace nuevo para una invitación pendiente (el anterior deja de valer). */
export async function reissueInvite(_prev: { link?: string; error?: string }, formData: FormData): Promise<{ link?: string; error?: string }> {
  await requireSession(['agent']);
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return { error: 'Invitación no válida.' };
  const { data, error } = await (await createClient()).rpc('agency_invite_reissue', { p_id: id.data });
  if (error || !data) return { error: 'No se ha podido generar el enlace.' };
  return { link: linkFor(await requestSiteUrl(), data as string) };
}

export async function revokeInvite(formData: FormData) {
  await requireSession(['agent']);
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;
  must(await (await createClient()).rpc('agency_invite_revoke', { p_id: id.data }), 'rpc.agency_invite_revoke');
  revalidatePath('/app/portfolio');
}

/** Lado del atleta: reclamar la invitación con su cuenta. */
export async function claimAgencyInvite(formData: FormData) {
  await requireSession(['athlete']);
  const token = String(formData.get('token') ?? '');
  if (!/^[a-f0-9]{64}$/.test(token)) redirect(`/invite/agencia/${token}?error=invalid`);
  const { error } = await (await createClient()).rpc('agency_invite_claim', { p_token: token });
  if (error) redirect(`/invite/agencia/${token}?error=${error.message.includes('blocked') ? 'blocked' : 'invalid'}`);
  await logEvent('athlete_claimed', { source: 'agency_invite' });
  redirect('/app/agents?invitacion=aceptada');
}
