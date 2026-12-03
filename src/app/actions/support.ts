'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { logEvent } from '@/lib/events';
import { createClient } from '@/lib/supabase/server';
import { requireSession } from '@/lib/session';
import { requireAdmin } from '@/lib/admin-guard';
import { SUPPORT_CATEGORIES, SUPPORT_PRIORITIES, SUPPORT_STATUSES, USER_PRIORITIES, supportErrorMessage } from '@/lib/domain/support';
import type { FormState } from './auth';

/**
 * §9 Soporte. La persona abre tickets y responde en los suyos; el equipo responde, deja notas internas, cambia estado y
 * prioridad y escala. La base de datos decide quién puede qué (RLS + support_case_*); aquí solo validamos la entrada.
 */

/** Lado del usuario: abrir un ticket (tema, prioridad y descripción). El estado y «urgente» los pone Gala. */
export async function openSupportCase(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSession();
  const p = z.object({
    subject: z.string().trim().min(3, 'Pon un asunto').max(200),
    body: z.string().trim().min(10, 'Cuéntanos qué pasa (mínimo 10 caracteres)').max(4000),
    category: z.enum(SUPPORT_CATEGORIES),
    priority: z.enum(USER_PRIORITIES).default('normal'),
  }).safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Revisa los campos.' };
  const supabase = await createClient();
  const { error } = await supabase.from('support_cases').insert({ ...p.data, requester_id: session.userId });
  if (error) return { error: error.message.includes('rate_limited') ? 'Has alcanzado el límite de hoy. Inténtalo mañana.' : 'No se ha podido enviar.' };
  revalidatePath('/app/support');
  await logEvent('support_case_opened', { category: p.data.category });
  return { ok: true, message: 'Recibido. Te responderemos aquí y te avisaremos.' };
}

/** Lado del usuario: responder en su propio ticket. */
export async function replySupportCase(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSession();
  const p = z.object({ id: z.string().uuid(), body: z.string().trim().min(2, 'Escribe tu respuesta').max(4000) }).safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0]?.message ?? 'Revisa los campos.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('support_case_reply', { p_case: p.data.id, p_body: p.data.body });
  if (error) return { error: supportErrorMessage(error.message) };
  revalidatePath('/app/support');
  return { ok: true, message: 'Respuesta enviada.' };
}

// ── Equipo de soporte ─────────────────────────────────────────────────────────────────────────────────────────
const QUEUE = '/app/admin/soporte';
/** Vuelve a la cola conservando los filtros y con un aviso (como el resto de colas de admin). */
function back(formData: FormData, aviso: string): never {
  const raw = String(formData.get('return') ?? '');
  const qs = new URLSearchParams(/^[a-z_=&0-9-]*$/i.test(raw) ? raw : '');
  qs.set('aviso', aviso);
  const id = String(formData.get('id') ?? '');
  redirect(`${QUEUE}?${qs.toString()}${/^[0-9a-f-]{36}$/i.test(id) ? `#caso-${id}` : ''}`);
}

/** Responder (visible para la persona) o dejar una nota interna, y a la vez cambiar el estado. */
export async function supportAdminUpdate(formData: FormData) {
  await requireAdmin(QUEUE);
  const p = z.object({
    id: z.string().uuid(),
    status: z.enum(SUPPORT_STATUSES),
    note: z.string().trim().max(4000).optional(),
    visibility: z.enum(['public', 'internal']).default('internal'),
  }).safeParse(Object.fromEntries(formData));
  if (!p.success) back(formData, 'Solicitud no válida.');
  const d = p.data!;
  if (d.visibility === 'public' && !d.note) back(formData, 'Escribe la respuesta para la persona.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('support_case_update', { p_case: d.id, p_status: d.status, p_note: d.note || undefined, p_public: d.visibility === 'public' });
  if (error) back(formData, supportErrorMessage(error.message));
  revalidatePath(QUEUE);
  back(formData, d.note ? (d.visibility === 'public' ? 'Respuesta enviada y caso actualizado.' : 'Nota interna guardada.') : 'Estado actualizado.');
}

export async function supportSetPriority(formData: FormData) {
  await requireAdmin(QUEUE);
  const p = z.object({ id: z.string().uuid(), priority: z.enum(SUPPORT_PRIORITIES) }).safeParse(Object.fromEntries(formData));
  if (!p.success) back(formData, 'Solicitud no válida.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('support_case_set_priority', { p_case: p.data!.id, p_priority: p.data!.priority });
  if (error) back(formData, supportErrorMessage(error.message));
  revalidatePath(QUEUE);
  back(formData, 'Prioridad actualizada.');
}

export async function supportEscalate(formData: FormData) {
  await requireAdmin(QUEUE);
  const p = z.object({ id: z.string().uuid(), reason: z.string().trim().min(10, 'Explica el motivo (mínimo 10 caracteres).').max(1000) }).safeParse(Object.fromEntries(formData));
  if (!p.success) back(formData, p.error.issues[0]?.message ?? 'Solicitud no válida.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('support_case_escalate', { p_case: p.data!.id, p_reason: p.data!.reason });
  if (error) back(formData, supportErrorMessage(error.message));
  revalidatePath(QUEUE);
  back(formData, 'Caso escalado. El motivo queda en las notas internas y en la auditoría.');
}
