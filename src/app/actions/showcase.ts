'use server';

import { must } from '@/lib/supabase/must';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { requireSession } from '@/lib/session';
import { requireAdmin } from '@/lib/admin-guard';

const entry = z.object({ event_id: z.string().uuid(), athlete_id: z.string().uuid() });

/** A un menor lo inscribe su madre, padre o tutor verificado (lo impone la base de datos: showcase_can_enter). */
export async function joinShowcase(formData: FormData) {
  const session = await requireSession();
  const p = entry.safeParse(Object.fromEntries(formData));
  if (!p.success) return;
  const supabase = await createClient();
  const res = await supabase.from('showcase_entries').upsert(p.data, { onConflict: 'event_id,athlete_id', ignoreDuplicates: true });
  if (res.error?.code === '42501') {
    const { data: allowed } = await supabase.rpc('showcase_can_enter', { p_athlete: p.data.athlete_id });
    // El familiar que aún no ha confirmado que es el tutor va a confirmarlo, en vez de a una pantalla de error.
    if (allowed === false && session.roles.includes('parent') && p.data.athlete_id !== session.userId) redirect(`/app/family?child=${p.data.athlete_id}&verificar=1`);
    // Puede inscribirle, así que la jornada acaba de terminar: al recargar deja de salir en la lista.
    if (allowed === true) return revalidatePath('/app/showcase');
  }
  must(res, 'showcase_entries.upsert');
  revalidatePath('/app/showcase');
}

export async function leaveShowcase(formData: FormData) {
  await requireSession();
  const p = entry.safeParse(Object.fromEntries(formData));
  if (!p.success) return;
  const supabase = await createClient();
  must(await supabase.from('showcase_entries').delete().eq('event_id', p.data.event_id).eq('athlete_id', p.data.athlete_id), 'showcase_entries.delete');
  revalidatePath('/app/showcase');
}

const event = z.object({
  title: z.string().trim().min(4).max(120),
  sport_id: z.string().trim().max(40).optional(),
  starts_at: z.string().min(10),
  ends_at: z.string().min(10),
});

/** Solo administración (lo impone también la base de datos). */
export async function createShowcaseEvent(formData: FormData) {
  await requireAdmin('/app/showcase');
  const p = event.safeParse(Object.fromEntries(formData));
  if (!p.success) return;
  const supabase = await createClient();
  must(await supabase.from('showcase_events').insert({ ...p.data, sport_id: p.data.sport_id || null, starts_at: new Date(p.data.starts_at).toISOString(), ends_at: new Date(p.data.ends_at).toISOString() }), 'showcase_events.insert');
  revalidatePath('/app/showcase');
}
