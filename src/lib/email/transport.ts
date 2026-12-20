import { sendViaResend, type EmailMessage, type SendResult } from './resend.ts';
import { log } from '../observability/log.ts';

/**
 * Single entry point for app email (E2, see docs in the Gala workspace: E1 §8.2). The app calls `sendEmail` and never
 * the provider directly. Two transports:
 *  - `resend`: the existing HTTP adapter (src/lib/email/resend.ts). Never throws, never fakes a send.
 *  - `fake`: keeps copies in memory and sends nothing. For tests, and for dev machines that hold a real key.
 *
 * Which one (`pickTransport`):
 *  1. `EMAIL_TRANSPORT=resend|fake` wins.
 *  2. Otherwise production (`NODE_ENV=production`) uses Resend.
 *  3. Otherwise, if RESEND_API_KEY is set, the fake one: a dev machine with a real key never sends by accident.
 *  4. Otherwise Resend, which answers `not_configured` as before (nothing is sent and nothing is faked).
 * A staging deployment runs with NODE_ENV=production: it must set EMAIL_TRANSPORT=fake until it has its own key and
 * sending subdomain (E3).
 */

export type EmailTransportName = 'resend' | 'fake';
export interface EmailTransport {
  readonly name: EmailTransportName;
  send(m: EmailMessage): Promise<SendResult>;
}
type Env = Record<string, string | undefined>;

export function resendTransport(env: Env = process.env, fetchImpl: typeof fetch = fetch): EmailTransport {
  return { name: 'resend', send: (m) => sendViaResend(m, env, fetchImpl) };
}

export function fakeTransport(): EmailTransport & { readonly outbox: EmailMessage[] } {
  const outbox: EmailMessage[] = [];
  return {
    name: 'fake',
    outbox,
    async send(m) {
      outbox.push(structuredClone(m));
      // No recipient or content in the log; the log module also masks emails.
      log('info', 'email.simulated', { feature: m.tag });
      return 'sent';
    },
  };
}

export function pickTransport(env: Env = process.env, fetchImpl: typeof fetch = fetch): EmailTransport {
  // Case and surrounding spaces don't matter; a blank value counts as unset.
  const explicit = env.EMAIL_TRANSPORT?.trim().toLowerCase() || undefined;
  const name = explicit ?? (env.NODE_ENV === 'production' ? 'resend' : env.RESEND_API_KEY ? 'fake' : 'resend');
  if (name === 'resend') return resendTransport(env, fetchImpl);
  if (name === 'fake') return fakeTransport();
  throw new Error(`EMAIL_TRANSPORT is not valid: "${name}" (use resend or fake)`);
}

export async function sendEmail(m: EmailMessage, env: Env = process.env, fetchImpl: typeof fetch = fetch): Promise<SendResult> {
  let transport: EmailTransport;
  try {
    transport = pickTransport(env, fetchImpl);
  } catch (e) {
    // A bad EMAIL_TRANSPORT must not break the flow that sends (signup, waitlist, outreach): it fails like a provider error.
    // `message` is one of the fields the logger keeps (redacted); other keys are written as [omitted].
    log('error', 'email.config_invalid', { feature: m.tag, message: (e as Error).message });
    return 'failed';
  }
  return transport.send(m);
}
