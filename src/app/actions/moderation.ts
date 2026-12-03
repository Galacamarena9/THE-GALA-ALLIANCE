'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/admin-guard';
import { REPORT_MEASURES } from '@/lib/domain/moderation-measures';
import { type QueueRow, caseCategoryFor, casePriorityFor, moderationErrorMessage, ENTITY_LABEL, MODERATION_KIND_LABEL, classifyReport } from '@/lib/domain/moderation-queue';
import { reportSubject } from '@/lib/moderation/report-subject';

/**
 * §1 Cola de moderación única. Cada decisión pasa por una función de la base de datos que exige el rol de
 * Trust & Safety, motivo y deja auditoría (content_report_decide / content_report_note / moderation_act / safety_case_open).
 */
const QUEUE = '/app/admin/moderacion';
function back(formData: FormData, aviso: string): never {
  const raw = String(formData.get('return') ?? '');
  const qs = new URLSearchParams(/^[a-z_=&0-9-]*$/i.test(raw) ? raw : '');
  qs.set('aviso', aviso);
  const id = String(formData.get('id') ?? '');
  redirect(`${QUEUE}?${qs.toString()}${/^[0-9a-f-]{36}$/i.test(id) ? `#denuncia-${id}` : ''}`);
}
const done = (formData: FormData, aviso: string): never => {
  revalidatePath(QUEUE);
  revalidatePath('/app/admin/safety');
  back(formData, aviso);
};

/** Tomar la denuncia: pasa a «en revisión» (queda en el historial y en la auditoría). */
export async function moderationTake(formData: FormData) {
  await requireAdmin(QUEUE);
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) back(formData, 'Solicitud no válida.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('content_report_decide', { p_report: id.data!, p_status: 'reviewing' });
  if (error) back(formData, moderationErrorMessage(error.message));
  done(formData, 'Denuncia en revisión.');
}

/** Añadir una nota o una evidencia (qué se ha comprobado y dónde). */
export async function moderationNote(formData: FormData) {
  await requireAdmin(QUEUE);
  const p = z.object({ id: z.string().uuid(), kind: z.enum(['note', 'evidence']), body: z.string().trim().min(3).max(2000) }).safeParse(Object.fromEntries(formData));
  if (!p.success) back(formData, 'Escribe al menos 3 caracteres.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('content_report_note', { p_report: p.data!.id, p_kind: p.data!.kind, p_body: p.data!.body });
  if (error) back(formData, moderationErrorMessage(error.message));
  done(formData, p.data!.kind === 'evidence' ? 'Evidencia añadida al historial.' : 'Nota añadida al historial.');
}

/**
 * Decidir: desestimar (motivo) o actuar. Actuar con medida la aplica a la persona u organización responsable con
 * `moderation_act` (aviso y posibilidad de apelar); sin medida, se registra como actuada (p. ej., ya corregido).
 */
export async function moderationDecide(formData: FormData) {
  await requireAdmin(QUEUE);
  const p = z.object({
    id: z.string().uuid(),
    decision: z.enum(['dismissed', 'actioned']),
    reason: z.string().trim().max(2000),
    measure: z.enum(REPORT_MEASURES).optional().or(z.literal('')),
  }).safeParse(Object.fromEntries(formData));
  if (!p.success) back(formData, 'Solicitud no válida.');
  const d = p.data!;
  if (d.reason.length < 10) back(formData, 'Explica el motivo de la decisión (mínimo 10 caracteres).');
  const supabase = await createClient();
  if (d.decision === 'dismissed' || !d.measure) {
    const { error } = await supabase.rpc('content_report_decide', { p_report: d.id, p_status: d.decision, p_reason: d.reason });
    if (error) back(formData, moderationErrorMessage(error.message));
    done(formData, d.decision === 'dismissed' ? 'Denuncia desestimada con motivo.' : 'Denuncia marcada como actuada.');
  }
  const { data: report } = await supabase.from('content_reports').select('entity_type, entity_id, status').eq('id', d.id).maybeSingle();
  if (!report) back(formData, 'No se ha encontrado la denuncia.');
  if (report!.status === 'actioned' || report!.status === 'dismissed') back(formData, 'Esta denuncia ya tiene una decisión.');
  const subject = await reportSubject(supabase, report!.entity_type, report!.entity_id);
  if (!subject.user && !subject.org) back(formData, 'No se sabe a quién aplicar la medida: escálala a un caso de Trust & Safety.');
  const { error } = await supabase.rpc('moderation_act', {
    p_action: d.measure!, p_reason: d.reason, p_subject_user: subject.user ?? undefined, p_subject_org: subject.org ?? undefined,
    p_scopes: [], p_report: d.id,
  });
  if (error) back(formData, moderationErrorMessage(error.message));
  done(formData, 'Medida aplicada, registrada y notificada. La denuncia queda como actuada.');
}

/** Escalar a un caso de Trust & Safety (lo de menores abre caso «minor» y crítico). */
export async function moderationEscalate(formData: FormData) {
  await requireAdmin(QUEUE);
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) back(formData, 'Solicitud no válida.');
  const supabase = await createClient();
  const { data: rows, error: qe } = await supabase.rpc('moderation_queue', { p_open_only: true, p_limit: 500 });
  if (qe) back(formData, moderationErrorMessage(qe.message));
  const r = ((rows ?? []) as unknown as Omit<QueueRow, 'events'>[]).find((x) => x.id === id.data);
  if (!r) back(formData, 'Solo se escalan denuncias pendientes.');
  if (r!.case_id) back(formData, 'Ya está en un caso de Trust & Safety.');
  const subject = await reportSubject(supabase, r!.entity_type, r!.entity_id);
  const title = `${MODERATION_KIND_LABEL[classifyReport(r!.entity_type, r!.reason)]} · ${ENTITY_LABEL[r!.entity_type] ?? r!.entity_type}`;
  const { error } = await supabase.rpc('safety_case_open', {
    p_title: title, p_category: caseCategoryFor(r!), p_priority: casePriorityFor(r!),
    p_subject_user: subject.user ?? undefined, p_subject_org: subject.org ?? undefined, p_reports: [r!.id],
  });
  if (error) back(formData, moderationErrorMessage(error.message));
  done(formData, 'Caso de Trust & Safety abierto y denuncia vinculada.');
}
