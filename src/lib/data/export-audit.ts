import 'server-only';
import type { createClient } from '@/lib/supabase/server';
import type { ExportKind } from '@/lib/domain/export-policy';

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Auditoría Spec v3 (H4): registra una exportación en audit_logs (y en org_activity si es de una organización)
 * con la sesión del usuario. Se llama ANTES de entregar el archivo: si devuelve false, la ruta no entrega nada.
 * La base de datos (log_export) comprueba el alcance; aquí no se decide ningún permiso.
 */
export async function auditExport(
  supabase: Client,
  kind: ExportKind,
  rows: number,
  opts: { org?: string | null; entityId?: string | null; purpose?: string | null } = {},
): Promise<boolean> {
  const { error } = await supabase.rpc('log_export', {
    p_kind: kind,
    p_rows: rows,
    p_org: opts.org ?? null,
    p_entity_id: opts.entityId ?? null,
    p_purpose: opts.purpose ?? null,
  });
  return !error;
}
