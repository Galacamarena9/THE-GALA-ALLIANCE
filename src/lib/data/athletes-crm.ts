import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { loadAgentSources, type AgentSources } from '@/lib/data/agent-home';
import { buildAttention } from '@/lib/domain/agent-home';
import { crmRows, type CrmRow, type CrmVerification } from '@/lib/domain/athletes-crm';

export interface CrmData {
  state: 'ok' | 'no_agency';
  agency: AgentSources['agency'] | null;
  partial: string[];
  rows: CrmRow[];
}

/**
 * Proyección de «Mis atletas» con la sesión del agente (RLS de su agencia y permisos de representación).
 * La comparten la página y la exportación CSV: lo exportado es exactamente lo que se ve. Lanza si falla la cartera.
 */
export async function loadCrm(userId: string, now: Date = new Date()): Promise<CrmData> {
  const src = await loadAgentSources(userId, now);
  if (!src) return { state: 'no_agency', agency: null, partial: [], rows: [] };
  const ids = [...new Set(src.entries.map((e) => e.athleteId))];
  // Resumen de verificación desde el directorio: cada bloque sale NULL/false si el atleta no lo comparte.
  const { data: dir } = ids.length
    ? await (await createClient()).from('athlete_directory').select('user_id, has_verified_stats, has_video').in('user_id', ids.slice(0, 1000))
    : { data: [] };
  const verification: CrmVerification[] = ((dir ?? []) as { user_id: string; has_verified_stats: boolean | null; has_video: boolean | null }[])
    .map((d) => ({ athleteId: d.user_id, verifiedStats: !!d.has_verified_stats, video: !!d.has_video }));
  return { state: 'ok', agency: src.agency, partial: src.partial, rows: crmRows(src.entries, src.input, buildAttention(src.input, now), verification, now) };
}
