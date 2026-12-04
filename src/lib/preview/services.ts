/**
 * Probador · «Estado de servicios» con variables FICTICIAS (solo nombres con valores de ejemplo, nunca claves reales).
 * `full`: todo configurado (remitente de pruebas de Resend → aviso). Si no: como el staging de hoy, sin secretos.
 */
export function previewServiceEnv(full: boolean): Record<string, string | undefined> {
  const base = {
    NEXT_PUBLIC_SUPABASE_URL: 'https://ejemplo.supabase.co',
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'ejemplo',
    NEXT_PUBLIC_SITE_URL: 'https://the-gala-alliance.gala-camarena.workers.dev',
    EMAIL_FROM: 'The Gala Alliance <onboarding@resend.dev>',
    STRIPE_MODE: 'test',
  };
  if (!full) return base;
  return { ...base, SUPABASE_SECRET_KEY: 'ejemplo', STRIPE_SECRET_KEY: 'ejemplo', STRIPE_WEBHOOK_SECRET: 'ejemplo', RESEND_API_KEY: 'ejemplo', ANTHROPIC_API_KEY: 'ejemplo', COLLEGE_SCORECARD_API_KEY: 'ejemplo', NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'ejemplo' };
}
