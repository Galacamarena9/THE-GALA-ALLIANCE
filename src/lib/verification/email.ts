import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { sendEmail } from '@/lib/email/transport';
import { verificationEmail } from '@/lib/email/templates';
import { log } from '@/lib/observability/log';
import { warnNotConfigured } from '@/lib/integrations';

export type SendResult = 'sent' | 'not_configured' | 'failed';

/**
 * Envía el enlace de verificación del correo institucional.
 * El token lo genera la base de datos (email_verification_issue, solo con la clave secreta) y únicamente viaja en el correo:
 * nunca se devuelve al navegador. Sin SUPABASE_SECRET_KEY, RESEND_API_KEY y EMAIL_FROM, no se envía nada
 * y la verificación queda en revisión manual (no se finge un envío).
 */
export async function sendVerificationEmail(verificationId: string, to: string, siteUrl: string): Promise<SendResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!url || !secret || !resendKey || !from) {
    warnNotConfigured(!url || !secret ? 'supabaseAdmin' : 'email', 'verification.email');
    return 'not_configured';
  }
  try {
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: token, error } = await admin.rpc('email_verification_issue', { p_id: verificationId });
    if (error || typeof token !== 'string') {
      log('error', 'verification.issue_failed', { code: error?.code ?? 'no_token' });
      return 'failed';
    }
    const link = `${siteUrl}/app/verify/email?id=${verificationId}&t=${token}`;
    return await sendEmail({ to, tag: 'verification', ...verificationEmail({ link }) });
  } catch {
    log('error', 'verification.send_failed', { outcome: 'exception' });
    return 'failed';
  }
}
