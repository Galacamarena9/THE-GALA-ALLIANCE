import { safeRedirectPath } from './safe-path.ts';

/**
 * Lógica pura del flujo de cuentas: mensajes de error claros (sin revelar si un email existe),
 * destino tras entrar según el rol y límite de intentos por conexión.
 */
export type AuthAction = 'signin' | 'signup' | 'reset' | 'resend';
export interface AuthErrorLike { code?: string | null; status?: number | null; message?: string | null }

export const MSG = {
  tooMany: 'Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.',
  captcha: 'No hemos podido comprobar que no eres un robot. Recarga la página y vuelve a intentarlo.',
  emailSend: 'Ahora mismo no podemos enviar el correo de confirmación. Inténtalo más tarde o escríbenos a soporte.',
  notConfirmed: 'Tu cuenta aún no está confirmada. Abre el enlace que te enviamos por correo o pide uno nuevo desde «Crear cuenta».',
  badCredentials: 'Email o contraseña incorrectos.',
  signupGeneric: 'No hemos podido crear la cuenta. Revisa los datos e inténtalo de nuevo.',
  signupClosed: 'El registro está cerrado temporalmente. Apúntate a la lista de espera y te avisamos.',
  unavailable: 'El servicio de cuentas no responde ahora mismo. Inténtalo de nuevo en unos minutos.',
} as const;

const RATE_CODES = new Set(['over_request_rate_limit', 'over_email_send_rate_limit', 'over_sms_send_rate_limit']);

/** Traduce un error de Supabase Auth a un mensaje corto. `null` = el flujo debe responder como si hubiera ido bien. */
export function authErrorMessage(action: AuthAction, err: AuthErrorLike): string | null {
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  if (err.status === 429 || RATE_CODES.has(code)) return MSG.tooMany;
  if (code === 'captcha_failed' || msg.includes('captcha')) return MSG.captcha;
  // Envío de correo: SMTP por defecto de Supabase (solo direcciones del equipo) o proveedor caído.
  if (code === 'email_address_not_authorized' || msg.includes('error sending') || msg.includes('sending confirmation') || msg.includes('sending recovery')) {
    return action === 'signin' ? MSG.unavailable : MSG.emailSend;
  }
  if (action === 'signin') {
    // Supabase solo dice «sin confirmar» si la contraseña es correcta: no revela si el email existe.
    if (code === 'email_not_confirmed') return MSG.notConfirmed;
    if ((err.status ?? 0) >= 500 || code === 'unexpected_failure') return MSG.unavailable;
    return MSG.badCredentials;
  }
  if (action === 'signup') {
    if (code === 'signup_disabled' || code === 'email_provider_disabled') return MSG.signupClosed;
    if ((err.status ?? 0) >= 500 || code === 'unexpected_failure') return MSG.unavailable;
    // user_already_exists y demás: genérico (sin enumeración de cuentas).
    return MSG.signupGeneric;
  }
  // reset / resend: misma respuesta exista o no la cuenta; solo se avisa de fallos que la persona puede resolver.
  if ((err.status ?? 0) >= 500) return MSG.emailSend;
  return null;
}

/** Destino tras entrar: el `next` pedido (si es interno) o la portada de su rol. Admin → panel (allí se exige el doble factor). */
export function postLoginPath(next: string | null | undefined, roles: readonly string[]): string {
  const wanted = safeRedirectPath(next, '');
  if (wanted) return wanted;
  return roles.includes('admin') ? '/app/admin' : '/app';
}

/** Mensaje de la pantalla de entrada para `?error=` del enlace del correo. */
export function loginNotice(error: string | null | undefined): string | null {
  switch (error) {
    case 'link': return 'El enlace no es válido o ya se usó. Entra con tu email y contraseña o pide un enlace nuevo.';
    case 'link_expired': return 'El enlace ha caducado. Pide uno nuevo: en «¿Olvidaste tu contraseña?» o volviendo a «Crear cuenta».';
    case 'other_device': return 'Abre el enlace en el mismo navegador donde creaste la cuenta, o entra con tu email y contraseña.';
    case 'session': return 'Tu sesión ha caducado. Vuelve a entrar.';
    default: return null;
  }
}

/** Clasifica los errores que Supabase devuelve en la URL del enlace (error_code/error_description). */
export function callbackErrorKind(errorCode: string | null, description: string | null): 'link_expired' | 'link' | 'other_device' {
  const d = (description ?? '').toLowerCase();
  if (errorCode === 'otp_expired' || d.includes('expired')) return 'link_expired';
  if (errorCode === 'bad_code_verifier' || d.includes('code verifier') || d.includes('code_verifier')) return 'other_device';
  return 'link';
}

/**
 * Límite de intentos en memoria (ventana deslizante). En Cloudflare cada instancia tiene su propia memoria,
 * así que es una primera barrera barata: la protección fuerte son los límites de Supabase Auth y el captcha.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private max: number;
  private windowMs: number;
  private maxKeys: number;
  constructor(max: number, windowMs: number, maxKeys = 5000) {
    this.max = max; this.windowMs = windowMs; this.maxKeys = maxKeys;
  }
  /** true si se permite el intento (y lo cuenta). */
  hit(key: string, now = Date.now()): boolean {
    const from = now - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((t) => t > from);
    if (list.length >= this.max) { this.hits.set(key, list); return false; }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > this.maxKeys) this.prune(now);
    return true;
  }
  private prune(now: number) {
    const from = now - this.windowMs;
    for (const [k, v] of this.hits) if (!v.some((t) => t > from)) this.hits.delete(k);
    // Si sigue lleno (ataque con muchas IPs), se vacía: mejor perder memoria que tumbar la instancia.
    if (this.hits.size > this.maxKeys) this.hits.clear();
  }
}

/** IP del cliente tras Cloudflare (cf-connecting-ip) o un proxy estándar. Solo para limitar; nunca se guarda en claro. */
export function clientIp(get: (name: string) => string | null): string {
  return (get('cf-connecting-ip') ?? get('x-real-ip') ?? get('x-forwarded-for')?.split(',')[0] ?? 'unknown').trim().slice(0, 64) || 'unknown';
}
