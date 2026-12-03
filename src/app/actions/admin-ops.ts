'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/admin-guard';
import type { FormState } from './auth';

/** 16 · Operaciones de Gala. Cada acción la valida la base de datos (rol interno, motivo, doble aprobación). */
const fail = (m: string) => ({ error: m.includes('admin_only') ? 'No tienes el rol interno necesario.' : m.includes('reason_required') ? 'Explica el motivo (mínimo 10 caracteres).' : m.includes('second_approver') ? 'La aprueba otra persona distinta de quien la pidió.' : 'No se ha podido completar.' });

export async function setFlag(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin('/app/admin/ops');
  const p = z.object({ key: z.string().regex(/^[a-z][a-z0-9_]{2,60}$/), enabled: z.enum(['yes', 'no']), reason: z.string().trim().max(500) }).safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: 'Solicitud no válida.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('flag_set', { p_key: p.data.key, p_enabled: p.data.enabled === 'yes', p_reason: p.data.reason });
  if (error) return fail(error.message);
  revalidatePath('/app/admin/ops');
  return { ok: true, message: p.data.enabled === 'yes' ? 'Funcionalidad activada.' : 'Funcionalidad desactivada para todos.' };
}

const opsBack = (aviso: string): never => redirect(`/app/admin/ops?aviso=${encodeURIComponent(aviso)}`);

/**
 * Doble aprobación. Para aprobar el borrado de una organización hay que escribir su nombre exacto: el segundo
 * aprobador ve qué organización se borra (nombre, tipo, miembros, oportunidades) y no firma a ciegas.
 */
export async function decideApproval(formData: FormData) {
  await requireAdmin('/app/admin/ops');
  const p = z.object({ id: z.string().uuid(), decision: z.enum(['approve', 'reject']), confirm_name: z.string().trim().max(300).optional() }).safeParse(Object.fromEntries(formData));
  if (!p.success) redirect('/app/admin/ops?aprobacion=error');
  const supabase = await createClient();
  if (p.data!.decision === 'approve') {
    const { data: a } = await supabase.from('admin_approvals').select('action, payload').eq('id', p.data!.id).maybeSingle();
    if (a?.action === 'organization_delete') {
      const orgId = (a.payload as { organization_id?: string } | null)?.organization_id;
      const { data: org } = orgId ? await supabase.from('organizations').select('name').eq('id', orgId).maybeSingle() : { data: null };
      if (!org || (p.data!.confirm_name ?? '').toLowerCase() !== String(org.name).trim().toLowerCase()) redirect('/app/admin/ops?aprobacion=confirmar_nombre');
    }
  }
  const { error } = await supabase.rpc('admin_approve', { p_approval: p.data!.id, p_approve: p.data!.decision === 'approve' });
  redirect(`/app/admin/ops?aprobacion=${error ? (error.message.includes('second_approver') ? 'misma_persona' : 'error') : 'ok'}`);
}

export async function resolveConflict(formData: FormData) {
  await requireAdmin('/app/admin/ops');
  const p = z.object({ id: z.string().uuid(), resolution: z.string().trim().min(10).max(1000), activate: z.string().uuid().optional().or(z.literal('')) }).safeParse(Object.fromEntries(formData));
  if (!p.success) opsBack('Explica la resolución (mínimo 10 caracteres).');
  const supabase = await createClient();
  const { error } = await supabase.rpc('representation_conflict_resolve', { p_conflict: p.data!.id, p_resolution: p.data!.resolution, p_activate: p.data!.activate || null });
  if (error) opsBack(fail(error.message).error);
  revalidatePath('/app/admin/ops');
  opsBack('Conflicto resuelto.');
}
