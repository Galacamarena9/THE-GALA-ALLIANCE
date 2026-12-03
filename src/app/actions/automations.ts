'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireSession } from '@/lib/session';

const BACK = '/app/organization/automatizaciones';

/**
 * Guarda los avisos automáticos de una agencia. Se comprueba aquí (owner/admin de ESA agencia) y otra vez en la base
 * de datos (RLS de automation_settings); el cambio queda en audit_logs por trigger.
 */
export async function saveAutomationSettings(formData: FormData) {
  await requireSession(['agent']);
  const p = z.object({ agency_id: z.string().uuid() }).safeParse({ agency_id: formData.get('agency_id') });
  if (!p.success) redirect(`${BACK}?guardado=error`);
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc('automation_agency_admin', { p_agency: p.data!.agency_id });
  if (isAdmin !== true) redirect(`${BACK}?guardado=error`);
  const { error } = await supabase.from('automation_settings').upsert({
    agency_id: p.data!.agency_id,
    deadline_alerts: formData.get('deadline_alerts') === 'on',
    offer_review: formData.get('offer_review') === 'on',
  });
  if (error) {
    console.error(`[write-failed] automation_settings.upsert: ${error.code ?? ''} ${error.message}`);
    redirect(`${BACK}?guardado=error`);
  }
  revalidatePath(BACK);
  redirect(`${BACK}?guardado=ok`);
}
