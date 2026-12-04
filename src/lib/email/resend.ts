import { log } from '../observability/log.ts';
import { warnNotConfigured } from '../integrations.ts';

export type SendResult = 'sent' | 'not_configured' | 'failed';
export interface EmailMessage { to: string; subject: string; html: string; text?: string; replyTo?: string; headers?: Record<string, string>; tag?: string }

/**
 * Envía un correo con Resend. Nunca lanza y nunca finge un envío:
 * - sin RESEND_API_KEY o EMAIL_FROM → 'not_configured' (aviso en el log, una vez);
 * - error del proveedor o de red → 'failed' con el motivo en el log (sin destinatario ni contenido).
 * Con el remitente de pruebas (…@resend.dev) Resend solo entrega a la dueña de la cuenta: devuelve 403 y lo registramos así.
 */
export async function sendViaResend(
  m: EmailMessage,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  const key = env.RESEND_API_KEY;
  const from = env.EMAIL_FROM;
  if (!key || !from) {
    warnNotConfigured('email', m.tag);
    return 'not_configured';
  }
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [m.to], subject: m.subject, html: m.html,
        ...(m.text ? { text: m.text } : {}),
        ...(m.replyTo ? { reply_to: m.replyTo } : {}),
        // Cabeceras extra (p. ej. List-Unsubscribe de un clic, RFC 8058).
        ...(m.headers ? { headers: m.headers } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return 'sent';
    const sandbox = res.status === 403 && from.toLowerCase().includes('@resend.dev');
    log('warn', 'email.send_failed', { feature: m.tag, status: res.status, outcome: sandbox ? 'resend_sandbox_only_owner' : 'provider_error' });
    return 'failed';
  } catch {
    log('warn', 'email.send_failed', { feature: m.tag, outcome: 'network' });
    return 'failed';
  }
}
