import 'server-only';
import { bestEffort } from '@/lib/supabase/must';
import { createClient as createAdminClient, type SupabaseClient } from '@supabase/supabase-js';
import { sendEmail, outreachReplyTo } from '@/lib/outreach/send';
import { requestSiteUrl } from '@/lib/site-url';
import { log } from '@/lib/observability/log';
import { waitlistConfirmationEmail } from '@/lib/domain/waitlist';

export type WaitlistSendResult = 'sent' | 'not_configured' | 'failed' | 'too_soon' | 'nothing_to_send';

export const waitlistEmailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/**
 * Emite el enlace de confirmación (48 h, un solo uso) y lo envía por Resend.
 * - Alta pública: el token lo emite la BD SOLO con la clave secreta (SUPABASE_SECRET_KEY), que nunca sale del servidor.
 * - Reenvío desde el panel: `client` es el cliente del admin (la BD comprueba is_admin()).
 * Sin clave de Resend/EMAIL_FROM (o sin clave secreta) NO se envía nada: el lead queda «pending» con el correo pendiente
 * de configurar, se registra en el log y el admin lo reenvía después. Nunca se marca «sent» sin respuesta OK del proveedor.
 */
export async function sendWaitlistConfirmation(leadId: string, client?: SupabaseClient): Promise<WaitlistSendResult> {
  let db = client ?? null;
  if (!db) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secret) {
      log('warn', 'waitlist.email_not_configured', { outcome: 'no_secret_key' });
      return 'not_configured';
    }
    db = createAdminClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  if (!waitlistEmailReady()) {
    bestEffort(await db.rpc('waitlist_mark_email', { p_lead: leadId, p_status: 'not_configured' }), 'rpc.waitlist_mark_email');
    log('warn', 'waitlist.email_not_configured', { outcome: 'no_resend' });
    return 'not_configured';
  }
  const { data, error } = await db.rpc('waitlist_issue_tokens', { p_lead: leadId });
  if (error) {
    if (error.message.includes('too_soon')) return 'too_soon';
    log('error', 'waitlist.issue_failed', { code: error.code ?? 'unknown' });
    return 'failed';
  }
  const row = (data as { confirm_token: string; unsubscribe_token: string; email: string; full_name: string; locale: string }[] | null)?.[0];
  if (!row) return 'nothing_to_send'; // ya confirmado o dado de baja
  const mail = waitlistConfirmationEmail({
    siteUrl: await requestSiteUrl(), name: row.full_name, locale: row.locale === 'en' ? 'en' : 'es',
    confirmToken: row.confirm_token, unsubscribeToken: row.unsubscribe_token,
  });
  const res = await sendEmail({ to: row.email, subject: mail.subject, html: mail.html, text: mail.text, headers: mail.headers, replyTo: outreachReplyTo() });
  const status = res === 'sent' ? 'sent' : res === 'not_configured' ? 'not_configured' : 'failed';
  bestEffort(await db.rpc('waitlist_mark_email', { p_lead: leadId, p_status: status }), 'rpc.waitlist_mark_email');
  log(status === 'sent' ? 'info' : 'warn', 'waitlist.confirmation_email', { outcome: status });
  return status;
}
