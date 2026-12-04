/** Avisos de /precios tras volver del pago (?pago=…). Texto corto, sin jerga. */
export const PAYMENT_NOTICE: Record<string, { tone: 'ok' | 'warn' | 'danger'; text: string }> = {
  error: { tone: 'danger', text: 'No hemos podido abrir el pago ahora mismo. No se ha cobrado nada. Inténtalo de nuevo en unos minutos.' },
  cancelado: { tone: 'warn', text: 'Has cancelado el pago. No se ha cobrado nada.' },
  consentimiento: { tone: 'warn', text: 'Para pagar, marca la casilla de inicio inmediato del servicio.' },
};
export const paymentNotice = (v: unknown) => (typeof v === 'string' && Object.hasOwn(PAYMENT_NOTICE, v) ? PAYMENT_NOTICE[v] : null);
