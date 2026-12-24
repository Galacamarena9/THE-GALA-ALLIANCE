import { ECB_DAILY_URL, parseEcbDaily, type FxRates } from '@/lib/domain/fx';

/**
 * Tipo de cambio de referencia del BCE para el simulador financiero (dólares a euros y libras).
 * Público y sin datos personales: solo reenvía la cifra oficial del día. Se guarda 6 horas en memoria y en la CDN
 * para no llamar al BCE en cada visita. Si el BCE no responde, 503 y la calculadora sigue en dólares.
 */
export const dynamic = 'force-dynamic';

const TTL_MS = 6 * 60 * 60 * 1000;
let cached: { rates: FxRates; at: number } | null = null;

export async function GET() {
  if (!cached || Date.now() - cached.at > TTL_MS) {
    try {
      const res = await fetch(ECB_DAILY_URL, { signal: AbortSignal.timeout(4000), headers: { accept: 'application/xml' } });
      const rates = res.ok ? parseEcbDaily(await res.text()) : null;
      if (rates) cached = { rates, at: Date.now() };
    } catch {
      // Sin red o sin respuesta del BCE: se usa lo último que haya en memoria, si lo hay.
    }
  }
  if (!cached) return Response.json({ error: 'fx_unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  return Response.json(cached.rates, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=21600' } });
}
