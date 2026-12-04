import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/domain/safe-path';
import { callbackErrorKind } from '@/lib/domain/auth-flow';
import { isSupabaseConfigured } from '@/lib/env';
import { log } from '@/lib/observability/log';

export const dynamic = 'force-dynamic';

const OTP_TYPES: readonly EmailOtpType[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'];

/**
 * Recibe el enlace de los correos de Supabase (confirmar cuenta, nueva contraseña, invitación) y crea la sesión.
 * - `?code=` (PKCE): funciona en el mismo navegador donde se pidió el correo.
 * - `?token_hash=&type=`: funciona en cualquier dispositivo (plantillas de correo recomendadas, ver docs/ops/SERVICIOS.md).
 * - `?error_code=`: Supabase avisa de un enlace caducado o ya usado → la pantalla de entrada lo explica.
 * Las redirecciones son a la MISMA dirección de la visita (las cookies de sesión se acaban de guardar en ella).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const fallback = type === 'recovery' ? '/reset-password' : '/app';
  const next = safeRedirectPath(searchParams.get('next'), fallback);
  const to = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.nextUrl.origin));
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };
  const fail = (kind: string, codeForLog: string) => {
    log('warn', 'auth.callback_failed', { code: codeForLog, outcome: kind });
    return to(`/login?error=${kind}`);
  };

  const errorCode = searchParams.get('error_code') ?? searchParams.get('error');
  if (errorCode) return fail(callbackErrorKind(errorCode, searchParams.get('error_description')), errorCode.slice(0, 60));
  if (!isSupabaseConfigured()) return fail('link', 'not_configured');

  try {
    const supabase = await createClient();
    if (tokenHash && type && OTP_TYPES.includes(type)) {
      const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (!error) return to(next);
      return fail(callbackErrorKind(error.code ?? null, error.message), error.code ?? 'verify_failed');
    }
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return to(next);
      return fail(callbackErrorKind(error.code ?? null, error.message), error.code ?? 'exchange_failed');
    }
  } catch {
    return fail('link', 'exception');
  }
  return fail('link', 'missing_code');
}
