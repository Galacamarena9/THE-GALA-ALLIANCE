import { log } from './observability/log.ts';

/**
 * Estado de las integraciones externas a partir de las variables de entorno.
 * Solo dice SI están configuradas (booleans y NOMBRES de variables que faltan), nunca sus valores.
 * Lo usan /api/health (solo admins ven el detalle) y la tarjeta «Estado de servicios» de Operaciones Gala.
 */
export type IntegrationKey = 'supabase' | 'supabaseAdmin' | 'siteUrl' | 'stripe' | 'stripeWebhook' | 'email' | 'ai' | 'scorecard' | 'captcha';

export interface IntegrationStatus {
  key: IntegrationKey;
  label: string;
  configured: boolean;
  /** Qué deja de funcionar (o cómo se degrada) si falta. */
  affects: string;
  /** Nombres de las variables que faltan (nunca valores). */
  missing: string[];
  /** Aviso sin secretos: modo de Stripe, remitente de pruebas de Resend, URL local… */
  note?: string;
}

type Env = Record<string, string | undefined>;

const has = (env: Env, k: string) => Boolean(env[k] && String(env[k]).trim());
const missingOf = (env: Env, keys: string[]) => keys.filter((k) => !has(env, k));
const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\/?$/i;

export function integrationStatus(env: Env = process.env): IntegrationStatus[] {
  const supabaseMissing = has(env, 'NEXT_PUBLIC_SUPABASE_URL') && (has(env, 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') || has(env, 'NEXT_PUBLIC_SUPABASE_ANON_KEY'))
    ? [] : missingOf(env, ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY']);
  const site = (env.NEXT_PUBLIC_SITE_URL ?? '').trim();
  const from = (env.EMAIL_FROM ?? '').toLowerCase();
  const stripeLive = env.STRIPE_MODE === 'live';
  return [
    { key: 'supabase', label: 'Base de datos y cuentas (Supabase)', configured: !supabaseMissing.length, missing: supabaseMissing, affects: 'Sin esto no funciona nada: ni entrar ni registrarse.' },
    { key: 'supabaseAdmin', label: 'Clave secreta de Supabase', configured: has(env, 'SUPABASE_SECRET_KEY'), missing: missingOf(env, ['SUPABASE_SECRET_KEY']), affects: 'Webhook de Stripe (activar planes), lista de espera pública y verificación de correo institucional.' },
    {
      key: 'siteUrl', label: 'Dirección pública de la web', configured: Boolean(site) && !LOCAL_URL.test(site), missing: site ? [] : ['NEXT_PUBLIC_SITE_URL'],
      affects: 'Enlaces de los correos (confirmar cuenta, contraseña, invitaciones). Si falta, se usa la dirección desde la que llega cada visita.',
      note: site && LOCAL_URL.test(site) ? 'Apunta a localhost: en la web publicada los enlaces de los correos se calculan con la dirección de la visita.' : undefined,
    },
    { key: 'stripe', label: 'Pagos (Stripe)', configured: has(env, 'STRIPE_SECRET_KEY'), missing: missingOf(env, ['STRIPE_SECRET_KEY']), affects: 'Pago con tarjeta y portal de facturación. Sin la clave, los planes se solicitan en vez de pagarse.', note: has(env, 'STRIPE_SECRET_KEY') ? stripeNote(env, stripeLive) : undefined },
    { key: 'stripeWebhook', label: 'Webhook de Stripe', configured: has(env, 'STRIPE_WEBHOOK_SECRET') && has(env, 'SUPABASE_SECRET_KEY'), missing: missingOf(env, ['STRIPE_WEBHOOK_SECRET', 'SUPABASE_SECRET_KEY']), affects: 'Activar o retirar planes solos tras un pago, reembolso o baja.' },
    {
      key: 'email', label: 'Correo (Resend)', configured: has(env, 'RESEND_API_KEY') && has(env, 'EMAIL_FROM'), missing: missingOf(env, ['RESEND_API_KEY', 'EMAIL_FROM']),
      affects: 'Lista de espera, verificación de correo institucional, difusión e invitaciones por correo. Sin esto no se envía nada (y la app lo dice).',
      note: from.includes('@resend.dev') ? 'Remitente de pruebas (resend.dev): Resend solo entrega a la dueña de la cuenta hasta verificar un dominio propio.' : undefined,
    },
    { key: 'ai', label: 'Gala IA (Anthropic)', configured: has(env, 'ANTHROPIC_API_KEY'), missing: missingOf(env, ['ANTHROPIC_API_KEY']), affects: 'Respuestas redactadas por IA y búsqueda en lenguaje natural. Sin clave, Gala IA responde solo con datos (sin redactar).' },
    { key: 'scorecard', label: 'Universidades de EE. UU. (College Scorecard)', configured: has(env, 'COLLEGE_SCORECARD_API_KEY'), missing: missingOf(env, ['COLLEGE_SCORECARD_API_KEY']), affects: 'Importar universidades con datos oficiales desde el panel.' },
    { key: 'captcha', label: 'Captcha (Cloudflare Turnstile)', configured: has(env, 'NEXT_PUBLIC_TURNSTILE_SITE_KEY'), missing: missingOf(env, ['NEXT_PUBLIC_TURNSTILE_SITE_KEY']), affects: 'Opcional. Frena bots en registro y entrada (también hay que activarlo en Supabase).' },
  ];
}

/** Resumen de booleans para /api/health (sin valores ni nombres de variables). */
export function integrationFlags(env: Env = process.env): Record<IntegrationKey, boolean> {
  return Object.fromEntries(integrationStatus(env).map((i) => [i.key, i.configured])) as Record<IntegrationKey, boolean>;
}

/** Un aviso por integración y proceso: deja rastro en los logs sin inundarlos ni revelar nada. */
const warned = new Set<string>();
export function warnNotConfigured(feature: IntegrationKey | string, route?: string) {
  if (warned.has(feature)) return;
  warned.add(feature);
  log('warn', 'integration_not_configured', { feature, route });
}

/**
 * ¿Se puede ofrecer el pago online? Hace falta la clave de Stripe Y el webhook que activa el plan tras pagar
 * (su secreto y la clave secreta de Supabase con la que escribe), y que STRIPE_MODE coincida con la clave: el webhook
 * ignora (sin reintentos) los eventos de otro modo. Con solo la clave, o con el modo cruzado, se cobraría sin activar nada:
 * en ese caso los planes se solicitan en vez de pagarse. Única regla para /precios, /app/billing y las acciones.
 */
export function paymentsReady(env: Env = process.env): boolean {
  return has(env, 'STRIPE_SECRET_KEY') && has(env, 'STRIPE_WEBHOOK_SECRET') && has(env, 'SUPABASE_SECRET_KEY') && stripeModeMatchesKey(env);
}

/** STRIPE_MODE=live solo con una clave live (sk_live_ o rk_live_); cualquier otro valor, solo con una clave de prueba. */
export function stripeModeMatchesKey(env: Env = process.env): boolean {
  const liveKey = /^(sk|rk)_live_/.test(String(env.STRIPE_SECRET_KEY ?? '').trim());
  return (env.STRIPE_MODE === 'live') === liveKey;
}

/** Avisa en los logs de qué pieza del pago falta (sin valores). */
export function warnPaymentsNotReady(route: string, env: Env = process.env) {
  warnNotConfigured(!has(env, 'STRIPE_SECRET_KEY') ? 'stripe' : !stripeModeMatchesKey(env) ? 'stripeMode' : 'stripeWebhook', route);
}

/** Nota de la tarjeta de Stripe: el modo y, si no se puede cobrar todavía, por qué (sin valores). */
function stripeNote(env: Env, live: boolean): string {
  const mode = live ? 'Modo real (live).' : 'Modo de prueba (test).';
  if (!stripeModeMatchesKey(env)) return `${mode} STRIPE_MODE no coincide con el tipo de clave: no se ofrece pagar (el webhook ignoraría los pagos).`;
  if (!paymentsReady(env)) return `${mode} No se ofrece pagar hasta que el webhook esté listo.`;
  return mode;
}
