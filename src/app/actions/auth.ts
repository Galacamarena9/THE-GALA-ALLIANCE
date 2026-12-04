'use server';

import { afterSignupPath } from '@/lib/domain/safe-path';
import { logEvent } from '@/lib/events';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { checkAge } from '@/lib/domain/age';
import { requestSiteUrl } from '@/lib/site-url';
import { checkNewPassword } from '@/lib/domain/password';
import { captchaToken } from '@/lib/captcha';
import { headers } from 'next/headers';
import { MSG, RateLimiter, authErrorMessage, clientIp, postLoginPath, type AuthAction } from '@/lib/domain/auth-flow';
import { log } from '@/lib/observability/log';
import { isSupabaseConfigured } from '@/lib/env';
import { warnNotConfigured } from '@/lib/integrations';

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean; message?: string } | undefined;

const ROLES = ['athlete', 'parent', 'coach', 'agent', 'brand'] as const;

/**
 * Límite de intentos por conexión (primera barrera, en memoria). Las llamadas a Supabase Auth salen del servidor,
 * así que Supabase ve la IP de Cloudflare y no la de cada persona: sin esto, un bot podría probar contraseñas sin freno.
 */
const LIMITS: Record<AuthAction, RateLimiter> = {
  signin: new RateLimiter(10, 5 * 60_000),
  signup: new RateLimiter(5, 10 * 60_000),
  reset: new RateLimiter(5, 15 * 60_000),
  resend: new RateLimiter(5, 15 * 60_000),
};
async function allowed(action: AuthAction, email?: string) {
  const h = await headers();
  const ip = clientIp((n) => h.get(n));
  const ok = LIMITS[action].hit(`ip:${ip}`) && (!email || LIMITS[action].hit(`email:${email}`));
  if (!ok) log('warn', 'auth.rate_limited', { type: action });
  return ok;
}

/** Fallo del servicio de cuentas sin datos de la persona (solo código y estado). */
function logAuthError(action: AuthAction, error: { code?: string; status?: number }) {
  log((error.status ?? 0) >= 500 ? 'error' : 'warn', 'auth.error', { type: action, code: error.code ?? 'unknown', status: error.status ?? 0 });
}

function notConfigured(): FormState {
  warnNotConfigured('supabase', 'auth');
  return { error: MSG.unavailable };
}

const signupSchema = z.object({
  displayName: z.string().trim().min(2, 'Escribe tu nombre').max(120),
  email: z.string().trim().toLowerCase().email('Email no válido'),
  password: z.string().min(10, 'Mínimo 10 caracteres').max(72),
  dateOfBirth: z.string(),
  role: z.enum(ROLES).optional(),
  acceptTerms: z.literal('on', { message: 'Debes aceptar los términos y la política de privacidad' }),
});

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { fieldErrors };
  }
  const { displayName, email, password, dateOfBirth, role } = parsed.data;
  // A dónde volver al terminar (p. ej. la invitación de una agencia): solo rutas internas de la lista.
  const after = afterSignupPath(String(formData.get('next') ?? ''));
  const qs = new URLSearchParams();
  if (role) qs.set('role', role);
  if (after) qs.set('next', after);
  const onboardingUrl = `/onboarding${qs.size ? `?${qs.toString()}` : ''}`;
  const pw = checkNewPassword(password, password);
  if (!pw.ok) return { error: pw.error, fieldErrors: { password: pw.error } };

  // COPPA: se comprueba ANTES de crear nada. La base de datos lo vuelve a exigir.
  const age = checkAge(dateOfBirth);
  if (!age.ok) {
    if (age.reason === 'under_13') {
      return {
        error:
          'Para crear una cuenta hay que tener al menos 13 años. Si eres menor de 13, pide a tu familia que se registre como "Familia".',
      };
    }
    return { fieldErrors: { dateOfBirth: 'Fecha de nacimiento no válida' } };
  }
  if (role && role !== 'athlete' && age.isMinor) {
    return { error: 'Las cuentas de familia, universidad, agente y marca son solo para mayores de edad.' };
  }

  if (!isSupabaseConfigured()) return notConfigured();
  if (!(await allowed('signup', email))) return { error: MSG.tooMany };
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      captchaToken: captchaToken(formData),
      emailRedirectTo: `${await requestSiteUrl()}/auth/callback?next=${encodeURIComponent(onboardingUrl)}`,
      data: { display_name: displayName, date_of_birth: dateOfBirth, signup_role: role ?? null },
    },
  });

  if (error) {
    logAuthError('signup', error);
    // No revelamos si un email ya existe (evita enumeración de cuentas): authErrorMessage devuelve un texto genérico.
    return { error: authErrorMessage('signup', error) ?? MSG.signupGeneric };
  }

  const { data } = await supabase.auth.getUser();
  if (data.user) await logEvent('signup_completed');
  if (data.user) redirect(onboardingUrl);
  return { ok: true, message: email };
}

/** Reenvía el correo de confirmación. Misma respuesta exista o no la cuenta (sin enumeración). */
export async function resendConfirmation(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = z.string().email().safeParse(formData.get('email'));
  if (!email.success) return { error: 'Email no válido.' };
  if (!isSupabaseConfigured()) return notConfigured();
  if (!(await allowed('resend', email.data.toLowerCase()))) return { error: MSG.tooMany };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.data, options: { emailRedirectTo: `${await requestSiteUrl()}/auth/callback?next=/onboarding` } });
  if (error) {
    logAuthError('resend', error);
    const msg = authErrorMessage('resend', error);
    if (msg) return { error: msg };
  }
  return { ok: true, message: 'Listo. Si la cuenta está pendiente de confirmar, te llegará un correo nuevo en unos minutos.' };
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email no válido'),
  password: z.string().min(1, 'Escribe tu contraseña'),
  next: z.string().optional(),
});


export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (!isSupabaseConfigured()) return notConfigured();
  if (!(await allowed('signin', parsed.data.email))) return { error: MSG.tooMany };
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password, options: { captchaToken: captchaToken(formData) } });
  if (error) {
    if (error.code !== 'invalid_credentials') logAuthError('signin', error);
    return { error: authErrorMessage('signin', error) ?? MSG.badCredentials };
  }
  // Destino por rol si no se pidió una ruta concreta (admin → panel; el resto → /app, que reparte por rol).
  let roles: string[] = [];
  if (!parsed.data.next && auth.user) {
    const { data } = await supabase.from('user_roles').select('role').eq('user_id', auth.user.id);
    roles = (data ?? []).map((r) => r.role as string);
  }
  const dest = postLoginPath(parsed.data.next, roles);
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === 'aal1' && aal?.nextLevel === 'aal2') redirect(`/mfa?next=${encodeURIComponent(dest)}`);
  redirect(dest);
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    // Aunque Supabase no responda, las cookies de sesión se borran en local (scope local) y se sale igualmente.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) logAuthError('signin', error);
  }
  redirect('/');
}

/**
 * "¿Olvidaste tu contraseña?". Responde siempre lo mismo, exista o no la cuenta,
 * para no revelar qué emails están registrados.
 */
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ email: z.string().trim().toLowerCase().email('Email no válido') }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (!isSupabaseConfigured()) return notConfigured();
  if (!(await allowed('reset', parsed.data.email))) return { error: MSG.tooMany };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    captchaToken: captchaToken(formData),
    redirectTo: `${await requestSiteUrl()}/auth/callback?next=${encodeURIComponent('/reset-password')}`,
  });
  if (error) {
    logAuthError('reset', error);
    const msg = authErrorMessage('reset', error);
    if (msg) return { error: msg };
  }
  return { ok: true, message: 'Si hay una cuenta con ese email, te hemos enviado un enlace para crear una contraseña nueva. Caduca en 1 hora.' };
}

/** Guarda la contraseña nueva (requiere la sesión que crea el enlace del email) y cierra las demás sesiones. */
export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const check = checkNewPassword(password, confirm);
  if (!check.ok) return { error: check.error };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: 'El enlace ha caducado. Pide uno nuevo.' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === 'same_password') return { error: 'La contraseña nueva tiene que ser distinta de la anterior.' };
  if (error) return { error: 'No se pudo guardar. Prueba otra contraseña o pide un enlace nuevo.' };
  await supabase.auth.signOut({ scope: 'others' });
  redirect('/app/settings?password=updated');
}
