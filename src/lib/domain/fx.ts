/**
 * Tipos de cambio de referencia del Banco Central Europeo (BCE).
 * El BCE publica cada día hábil cuántos dólares y libras vale 1 euro. Son orientativos: el banco de cada familia
 * aplicará su propio cambio y comisiones. Si no hay datos, la interfaz se queda en dólares.
 */
export type Currency = 'USD' | 'EUR' | 'GBP';
export const CURRENCIES: Currency[] = ['USD', 'EUR', 'GBP'];

export interface FxRates {
  /** Fecha de publicación del BCE (AAAA-MM-DD). */
  date: string;
  usdPerEur: number;
  gbpPerEur: number;
}

export const ECB_DAILY_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';

const rateOf = (xml: string, currency: string) => {
  const m = xml.match(new RegExp(`currency=['"]${currency}['"]\\s+rate=['"]([0-9.]+)['"]`));
  const n = m ? Number(m[1]) : NaN;
  return Number.isFinite(n) && n > 0 && n < 1000 ? n : null;
};

/** Lee el XML diario del BCE. Devuelve null si falta algo: nunca se inventa un tipo de cambio. */
export function parseEcbDaily(xml: string): FxRates | null {
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const usd = rateOf(xml, 'USD');
  const gbp = rateOf(xml, 'GBP');
  if (!date || usd == null || gbp == null) return null;
  return { date, usdPerEur: usd, gbpPerEur: gbp };
}

/** Convierte un importe en dólares a la moneda elegida. Sin tipos de cambio, solo dólares. */
export function fromUsd(amount: number, to: Currency, rates: FxRates | null): number | null {
  if (to === 'USD') return amount;
  if (!rates) return null;
  const eur = amount / rates.usdPerEur;
  return Math.round(to === 'EUR' ? eur : eur * rates.gbpPerEur);
}

/** Valida lo que devuelve /api/fx antes de usarlo en el navegador. */
export function isFxRates(v: unknown): v is FxRates {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  return typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date)
    && typeof r.usdPerEur === 'number' && r.usdPerEur > 0 && typeof r.gbpPerEur === 'number' && r.gbpPerEur > 0;
}
