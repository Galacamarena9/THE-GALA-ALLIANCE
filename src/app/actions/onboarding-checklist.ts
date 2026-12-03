'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { must } from '@/lib/supabase/must';
import { createClient } from '@/lib/supabase/server';
import { requireSession } from '@/lib/session';

/**
 * Ocultar o volver a mostrar la lista «Empieza aquí». Solo cambia la fila propia (RLS: user_id = auth.uid());
 * los pasos siguen calculándose con datos reales, así que la lista se puede retomar donde se dejó.
 */
export async function setChecklistHidden(formData: FormData) {
  const parsed = z.object({ kind: z.enum(['agency', 'recruit']), hidden: z.enum(['1', '0']) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { kind, hidden } = parsed.data;
  const session = await requireSession(kind === 'agency' ? ['agent'] : ['coach', 'university']);
  const supabase = await createClient();
  must(await supabase.from('onboarding_checklist_state').upsert(
    { user_id: session.userId, kind, hidden_at: hidden === '1' ? new Date().toISOString() : null, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,kind' },
  ), 'onboarding_checklist_state.upsert');
  revalidatePath(kind === 'agency' ? '/app' : '/app/recruit');
}
