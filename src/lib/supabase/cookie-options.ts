/**
 * Cookies de sesión de Supabase: Secure en producción (solo HTTPS), SameSite=Lax y path=/.
 * No pueden ser HttpOnly: el cliente del navegador las lee para el doble factor (MfaChallenge, TwoFactorCard),
 * la subida de archivos y el chat en tiempo real. La CSP y la ausencia de scripts de terceros reducen ese riesgo.
 */
export const SUPABASE_COOKIE_OPTIONS = {
  path: '/',
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
};
