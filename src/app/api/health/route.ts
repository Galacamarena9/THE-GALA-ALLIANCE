import { createClient } from '@supabase/supabase-js';
import { createClient as createSessionClient } from '@/lib/supabase/server';
import { log } from '@/lib/observability/log';
import { integrationFlags } from '@/lib/integrations';
import { healthHttpStatus, type HealthDb } from '@/lib/observability/health';

/**
 * Prompt 19 · Comprobación de salud para monitores externos (UptimeRobot, Better Stack…).
 * Sin datos ni secretos: solo si la app responde, si la base de datos contesta y cuánto tarda.
 * `?detalle=1` con sesión de admin (is_admin() en la BD) añade qué integraciones están configuradas (booleans,
 * nunca valores). Para cualquier otra persona la respuesta es la misma que sin el parámetro.
 */
export const dynamic = 'force-dynamic';

async function isAdminRequest(): Promise<boolean> {
  try {
    const supabase = await createSessionClient();
    const { data } = await supabase.rpc('is_admin');
    return data === true;
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const started = Date.now();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let db: HealthDb = 'not_configured';
  if (url && key) {
    try {
      const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error } = await supabase.rpc('flag_enabled', { p_key: 'gala_ai' }).abortSignal(AbortSignal.timeout(3000));
      db = error ? 'down' : 'ok';
    } catch { db = 'down'; }
  }
  const status = healthHttpStatus(db);
  const durationMs = Date.now() - started;
  if (status !== 200) log('error', 'health_degraded', { status, durationMs });
  const wantsDetail = new URL(request.url).searchParams.get('detalle') === '1';
  const integrations = wantsDetail && db === 'ok' && (await isAdminRequest()) ? integrationFlags() : undefined;
  return Response.json(
    {
      status: status === 200 ? 'ok' : 'degraded', db, durationMs,
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.COMMIT_REF?.slice(0, 7) ?? 'local',
      ...(integrations ? { integrations } : {}),
    },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}
