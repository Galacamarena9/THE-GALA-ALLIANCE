'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createHash, randomBytes } from 'node:crypto';
import { consentIpSalt } from '@/lib/consent-salt';
import { z } from 'zod';
import type { FormState } from '@/app/actions/auth';
import { createClient } from '@/lib/supabase/server';
import { must } from '@/lib/supabase/must';
import { isSupabaseConfigured } from '@/lib/env';
import { requireAdmin } from '@/lib/admin-guard';
import { CONSENT_COOKIE, CONSENT_VERSION } from '@/lib/consent';
import { getT } from '@/lib/i18n/server-t';
import { log } from '@/lib/observability/log';
import { warnNotConfigured } from '@/lib/integrations';
import { GUIDE_COOKIE, WAITLIST_CONSENT_VERSION, analyticsAllowed, isWaitlistToken, parseWaitlistForm } from '@/lib/domain/waitlist';
import { sendWaitlistConfirmation } from '@/lib/waitlist/send';

/**
 * Sin CONSENT_IP_SALT ni SUPABASE_SECRET_KEY: una sal aleatoria de este proceso. Nada es reversible, pero el límite
 * de 5 intentos por hora solo cuenta dentro de cada instancia, así que se avisa en los logs. Se crea al primer uso:
 * Cloudflare Workers no permite generar números aleatorios al cargar el módulo, fuera de una petición.
 */
let ephemeralSalt: string | undefined;
function fallbackSalt() {
  if (!ephemeralSalt) {
    ephemeralSalt = randomBytes(32).toString('hex');
    warnNotConfigured('consent_ip_salt', 'waitlist');
  }
  return ephemeralSalt;
}

async function ipHash() {
  const h = await headers();
  const ip = h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? 'unknown';
  // Nunca se guarda la IP en claro: solo un hash con sal (el mismo esquema que el registro de cookies) durante 24 h.
  const salt = consentIpSalt() ?? fallbackSalt();
  return createHash('sha256').update(`${salt}:waitlist:${ip}`).digest('hex');
}

async function analyticsConsent() {
  return analyticsAllowed((await cookies()).get(CONSENT_COOKIE)?.value, CONSENT_VERSION);
}

/** Alta en la lista de espera (formulario público de /lista-de-espera y /para/agentes). */
export async function joinWaitlist(_prev: FormState, formData: FormData): Promise<FormState> {
  const tx = await getT();
  const parsed = parseWaitlistForm(formData);
  // Honeypot: respondemos como si todo fuera bien, sin guardar nada.
  if (parsed.bot) return { ok: true, message: tx('Solicitud recibida. Revisa tu correo para confirmarla.') };
  if (!parsed.data) {
    const fieldErrors = Object.fromEntries(Object.entries(parsed.fieldErrors).map(([k, v]) => [k, tx(v)]));
    return { error: tx('Revisa los campos marcados.'), fieldErrors };
  }
  if (!isSupabaseConfigured()) return { error: tx('No se ha podido guardar ahora. Inténtalo de nuevo en unos minutos.') };
  const d = parsed.data;
  const supabase = await createClient();
  const { data: leadId, error } = await supabase.rpc('waitlist_submit', {
    p_email: d.email, p_full_name: d.full_name, p_agency: d.agency, p_country: d.country, p_athletes: d.athletes, p_sports: d.sports,
    p_locale: tx.locale, p_consent: true, p_consent_version: WAITLIST_CONSENT_VERSION, p_ip_hash: await ipHash(),
    p_analytics: await analyticsConsent(),
  });
  if (error || typeof leadId !== 'string') {
    if (error?.message.includes('rate_limited')) return { error: tx('Demasiados intentos desde esta conexión. Vuelve a intentarlo en una hora.') };
    if (error?.message.includes('consent_required')) return { error: tx('Para apuntarte tienes que aceptar que te escribamos sobre la lista de espera') };
    if (error?.message.includes('invalid_input')) return { error: tx('Revisa los campos marcados.') };
    log('error', 'waitlist.submit_failed', { code: error?.code ?? 'unknown' });
    return { error: tx('No se ha podido guardar ahora. Inténtalo de nuevo en unos minutos.') };
  }
  const sent = await sendWaitlistConfirmation(leadId);
  // Mensajes honestos: nunca decimos que hemos enviado un correo que no ha salido.
  if (sent === 'not_configured') {
    return { ok: true, message: tx('Hemos guardado tu solicitud, pero el envío del correo de confirmación aún no está activo. Te lo enviaremos en cuanto lo esté; hasta que no lo confirmes no te escribiremos nada más.') };
  }
  if (sent === 'failed') {
    return { ok: true, message: tx('Hemos guardado tu solicitud, pero no hemos podido enviar ahora el correo de confirmación. Te lo reenviaremos; hasta que no lo confirmes no te escribiremos nada más.') };
  }
  return { ok: true, message: tx('Solicitud recibida. Si este correo aún no estaba confirmado, te hemos enviado un enlace para confirmarlo (caduca en 48 horas). Revisa también la carpeta de spam.') };
}

/** Confirmación del doble opt-in: se hace por POST (botón), así los escáneres de enlaces del correo no la consumen. */
export async function confirmWaitlist(formData: FormData) {
  const token = formData.get('token');
  if (!isWaitlistToken(token) || !isSupabaseConfigured()) redirect('/lista-de-espera/confirmar?estado=invalid');
  const supabase = await createClient();
  // Si la base de datos falla, pantalla de error («no se ha guardado, vuelve a intentarlo»), no «enlace no válido».
  const { data } = must(await supabase.rpc('waitlist_confirm', { p_token: token, p_analytics: await analyticsConsent() }), 'rpc.waitlist_confirm');
  const row = (data as { status: string; guide_token: string | null }[] | null)?.[0];
  const status = row?.status ?? 'invalid';
  if (status === 'confirmed' && row?.guide_token) {
    (await cookies()).set(GUIDE_COOKIE, row.guide_token, {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/guia-agencias', maxAge: 60 * 60 * 24 * 180,
    });
    redirect(`/lista-de-espera/confirmar?estado=confirmed&acceso=${row.guide_token}`);
  }
  redirect(`/lista-de-espera/confirmar?estado=${encodeURIComponent(status)}`);
}

/** Baja de un clic desde /baja (también la hace POST /api/lista-de-espera/baja para List-Unsubscribe). */
export async function unsubscribeWaitlist(formData: FormData) {
  const token = formData.get('token');
  if (!isWaitlistToken(token) || !isSupabaseConfigured()) redirect('/baja?estado=invalid');
  const supabase = await createClient();
  // Una baja que no se guarda no puede parecer un enlace no válido: se ve el error y se puede reintentar.
  const { data } = must(await supabase.rpc('waitlist_unsubscribe', { p_token: token }), 'rpc.waitlist_unsubscribe');
  (await cookies()).delete({ name: GUIDE_COOKIE, path: '/guia-agencias' });
  redirect(`/baja?estado=${encodeURIComponent(typeof data === 'string' ? data : 'invalid')}`);
}

/** Panel: reenviar la confirmación a un lead pendiente (admin con MFA). */
export async function resendWaitlistConfirmation(formData: FormData) {
  await requireAdmin('/app/admin/lista-de-espera');
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return;
  const supabase = await createClient();
  const res = await sendWaitlistConfirmation(id.data, supabase);
  const msg = {
    sent: 'Confirmación reenviada.',
    not_configured: 'No se ha enviado: falta configurar el proveedor de correo y el remitente. El lead sigue pendiente.',
    failed: 'El proveedor de correo ha fallado. Inténtalo más tarde.',
    too_soon: 'Espera unos minutos antes de reenviar.',
    nothing_to_send: 'Este lead ya no está pendiente.',
  }[res];
  revalidatePath('/app/admin/lista-de-espera');
  redirect(`/app/admin/lista-de-espera?aviso=${encodeURIComponent(msg)}`);
}
