'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/admin-guard';

/**
 * Addendum §1 · Suspender o reactivar una cuenta desde el panel global. Doble comprobación: aquí (sesión admin con
 * doble factor y rol interno de Trust & Safety) y en la base de datos (admin_set_user_suspension), que reutiliza la
 * moderación existente (aviso a la persona, apelación) y deja auditoría con el motivo.
 */
const ERR: Record<string, string> = {
  admin_only: 'Suspender o reactivar requiere el rol de Trust & Safety.',
  reason_required: 'Explica el motivo (mínimo 10 caracteres).',
  cannot_moderate_self: 'No puedes suspender tu propia cuenta.',
  cannot_suspend_admin: 'A una persona del equipo se le retira el rol (con doble aprobación), no se la suspende desde aquí.',
  not_found: 'No encontramos esa cuenta.',
};
const DONE: Record<string, string> = {
  suspended: 'Cuenta suspendida. La persona ha recibido un aviso y puede apelar. Queda en el registro de auditoría.',
  already_suspended: 'La cuenta ya estaba suspendida.',
  reactivated: 'Cuenta reactivada. Queda en el registro de auditoría.',
  not_suspended: 'La cuenta no tenía ninguna suspensión activa.',
};

export async function setUserSuspension(formData: FormData) {
  await requireAdmin('/app/admin/global?tab=usuarios');
  const q = String(formData.get('q') ?? '').slice(0, 120);
  const back = (m: string): never => redirect(`/app/admin/global?tab=usuarios&q=${encodeURIComponent(q)}&aviso=${encodeURIComponent(m)}`);
  const p = z.object({
    user_id: z.string().uuid(),
    suspend: z.enum(['true', 'false']),
    reason: z.string().trim().min(10, ERR.reason_required).max(2000),
    confirm: z.literal('on', { message: 'Marca la casilla para confirmar.' }),
  }).safeParse(Object.fromEntries(formData));
  if (!p.success) back(p.error.issues[0]?.message ?? 'Revisa los campos.');
  const supabase = await createClient();
  const { data: canTs } = await supabase.rpc('has_admin_role', { p_role: 'trust_safety' });
  if (canTs !== true) back(ERR.admin_only);
  const { data, error } = await supabase.rpc('admin_set_user_suspension', {
    p_user: p.data!.user_id, p_suspend: p.data!.suspend === 'true', p_reason: p.data!.reason,
  });
  if (error) back(Object.entries(ERR).find(([k]) => error.message.includes(k))?.[1] ?? 'No se ha podido completar. Vuelve a intentarlo.');
  revalidatePath('/app/admin/global');
  back(DONE[String(data)] ?? 'Hecho.');
}
