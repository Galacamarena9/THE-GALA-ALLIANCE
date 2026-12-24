import 'server-only';

import type { SendResult } from '@/lib/email/resend';
import { sendEmail as sendThroughTransport } from '@/lib/email/transport';

export type { SendResult };

/**
 * Envía un correo por el transporte común (src/lib/email/transport.ts): Resend en producción y uno falso, sin red,
 * fuera de producción si hay una clave real. Sin RESEND_API_KEY y EMAIL_FROM no se envía nada y se devuelve
 * `not_configured`: en producción nunca se finge un envío.
 */
export async function sendEmail(p: { to: string; subject: string; html: string; text: string; replyTo?: string; headers?: Record<string, string>; tag?: string }): Promise<SendResult> {
  return sendThroughTransport({ ...p, tag: p.tag ?? 'email' });
}

/** Correo al que se avisa a Gala cuando una organización responde (además del aviso dentro de la app). */
export const outreachNotifyEmail = () => process.env.OUTREACH_NOTIFY_EMAIL || null;
export const outreachReplyTo = () => process.env.OUTREACH_REPLY_TO || process.env.OUTREACH_NOTIFY_EMAIL || undefined;
export const outreachSenderName = () => process.env.OUTREACH_SENDER_NAME || 'Gala';
