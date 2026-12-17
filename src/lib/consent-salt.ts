import { createHmac } from 'node:crypto';

type Env = Record<string, string | undefined>;

/**
 * Sal para el hash de la IP (registro de cookies y límite de la lista de espera). La IP nunca se guarda en claro.
 * - CONSENT_IP_SALT si existe (Gala la pega en el panel de Cloudflare).
 * - Si falta, una sal derivada de SUPABASE_SECRET_KEY, que es secreta y solo vive en el servidor. Antes la sal por
 *   defecto era «tga», que está en el código público: con ella, una IPv4 se recupera de su hash probando todas.
 * - Sin ninguna de las dos (desarrollo local), null: quien la usa decide qué hacer sin sal secreta.
 */
export function consentIpSalt(env: Env = process.env): string | null {
  const own = env.CONSENT_IP_SALT?.trim();
  if (own) return own;
  const secret = env.SUPABASE_SECRET_KEY?.trim();
  if (secret) return createHmac('sha256', secret).update('tga:consent-ip-salt:v1').digest('hex');
  return null;
}
