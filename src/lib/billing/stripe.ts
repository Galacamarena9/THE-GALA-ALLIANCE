import { createHmac, timingSafeEqual } from 'node:crypto';
import { log } from '../observability/log.ts';

/**
 * Stripe sin SDK (cabe en el Worker de Cloudflare): firma del webhook y llamadas a la API que nunca lanzan.
 * Ninguna función registra claves, importes ni datos de clientes: solo el tipo de fallo.
 */
export const STRIPE_API = 'https://api.stripe.com/v1';
export const SIGNATURE_TOLERANCE_SECONDS = 300;

/** Verifica la cabecera Stripe-Signature (t=…,v1=…) con HMAC-SHA256 y tolerancia de 5 minutos. */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSeconds = Date.now() / 1000): boolean {
  if (!header || !secret) return false;
  const parts = header.split(',').map((kv) => kv.trim());
  const t = Number(parts.find((kv) => kv.startsWith('t='))?.slice(2));
  const v1 = parts.filter((kv) => kv.startsWith('v1=')).map((kv) => kv.slice(3));
  if (!Number.isFinite(t) || t <= 0 || !v1.length || Math.abs(nowSeconds - t) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest();
  return v1.some((sig) => {
    if (!/^[0-9a-f]+$/i.test(sig)) return false;
    const got = Buffer.from(sig, 'hex');
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

/** Firma de prueba (tests): misma construcción que Stripe. */
export function signStripePayload(payload: string, secret: string, t = Math.floor(Date.now() / 1000)): string {
  return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`;
}

export type StripeResult<T> = { ok: true; data: T } | { ok: false; reason: 'network' | 'api' | 'bad_response'; status?: number; code?: string };

/** POST/GET a Stripe con tiempo límite. Nunca lanza: devuelve ok=false y lo deja en el log (sin secretos). */
export async function stripeRequest<T = Record<string, unknown>>(
  path: string,
  key: string,
  opts: { method?: 'GET' | 'POST'; body?: URLSearchParams; idempotencyKey?: string; timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<StripeResult<T>> {
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (opts.body) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  // Reintentos seguros: si la misma creación se repite, Stripe devuelve el mismo objeto en vez de duplicarlo.
  if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
  let res: Response;
  try {
    res = await (opts.fetchImpl ?? fetch)(`${STRIPE_API}${path}`, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'), headers, body: opts.body, cache: 'no-store',
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
    });
  } catch {
    log('error', 'stripe.request_failed', { route: path.split('?')[0], outcome: 'network' });
    return { ok: false, reason: 'network' };
  }
  let json: (T & { error?: { code?: string; type?: string } }) | null = null;
  try { json = (await res.json()) as T & { error?: { code?: string; type?: string } }; } catch { json = null; }
  if (!res.ok || !json || json.error) {
    const code = json?.error?.code ?? json?.error?.type;
    log('error', 'stripe.request_failed', { route: path.split('?')[0], status: res.status, code: code ?? 'unknown', outcome: json ? 'api' : 'bad_response' });
    return { ok: false, reason: json ? 'api' : 'bad_response', status: res.status, code };
  }
  return { ok: true, data: json };
}
