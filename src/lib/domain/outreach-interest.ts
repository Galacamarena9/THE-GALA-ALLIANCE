/**
 * Interés de los programas · reglas puras (revisión funcional de diciembre de 2026).
 * La agencia ve, de todos sus envíos a coaches, quién ha abierto el enlace privado al Passport y a quién conviene
 * hacer seguimiento. Los datos salen de agency_outreach_interest() (solo procesos que la persona puede ver).
 * Solo se cuentan aperturas del enlace: no hay píxel de seguimiento en el correo (sale del buzón de la agencia).
 */
export interface OutreachInterestRow {
  id: string;
  case_id: string;
  athlete_id: string;
  institution_name: string;
  stage: string;
  to_email: string;
  status: string;
  sent_at: string | null;
  replied_at: string | null;
  created_at: string;
  views: number;
  last_viewed_at: string | null;
  link_active: boolean;
}

/** Qué pide cada envío. `follow_up`: lo abrieron y no hay respuesta; `not_opened`: enviado y sin abrir. */
export type InterestSignal = 'replied' | 'follow_up' | 'not_opened' | 'bounced' | 'draft';

export function interestSignal(r: Pick<OutreachInterestRow, 'status' | 'views'>): InterestSignal {
  if (r.status === 'replied') return 'replied';
  if (r.status === 'bounced') return 'bounced';
  if (r.views > 0) return 'follow_up';
  if (r.status === 'draft') return 'draft';
  return 'not_opened';
}

export const SIGNAL_TEXT: Record<InterestSignal, string> = {
  follow_up: 'Lo han abierto: haz seguimiento',
  not_opened: 'Enviado, sin abrir',
  replied: 'Ha respondido',
  bounced: 'Rebotado',
  draft: 'Borrador sin enviar',
};

export const SIGNAL_TONE: Record<InterestSignal, 'brass' | 'neutral' | 'ok' | 'danger' | 'warn'> = {
  follow_up: 'brass', not_opened: 'neutral', replied: 'ok', bounced: 'danger', draft: 'warn',
};

const ORDER: InterestSignal[] = ['follow_up', 'not_opened', 'replied', 'bounced', 'draft'];
const time = (s: string | null) => (s ? Date.parse(s) : 0);

/**
 * Orden de trabajo: primero lo abierto sin respuesta (la apertura más reciente arriba), después lo enviado sin abrir
 * (lo más antiguo arriba: es lo que más tiempo lleva esperando), y al final respondidos, rebotados y borradores.
 */
export function sortInterest<T extends OutreachInterestRow>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => {
    const sa = ORDER.indexOf(interestSignal(a));
    const sb = ORDER.indexOf(interestSignal(b));
    if (sa !== sb) return sa - sb;
    if (interestSignal(a) === 'follow_up') return time(b.last_viewed_at) - time(a.last_viewed_at);
    if (interestSignal(a) === 'not_opened') return time(a.sent_at ?? a.created_at) - time(b.sent_at ?? b.created_at);
    return time(b.sent_at ?? b.created_at) - time(a.sent_at ?? a.created_at);
  });
}

/** Tope de filas de agency_outreach_interest() (misma cifra que la migración). La pantalla avisa si se alcanza. */
export const INTEREST_LIMIT = 500;

export interface InterestSummary { sent: number; opened: number; followUp: number; replied: number; notOpened: number }

/**
 * Cifras de cabecera. «Enviados»: todo lo que no es un borrador sin abrir (un borrador que alguien abrió se envió,
 * aunque no se marcara). «Abiertos»: envíos con al menos una apertura. Así «abiertos sin respuesta» ≤ «abiertos».
 */
export function summarizeInterest(rows: readonly OutreachInterestRow[]): InterestSummary {
  const sent = rows.filter((r) => r.status !== 'draft' || r.views > 0);
  return {
    sent: sent.length,
    opened: sent.filter((r) => r.views > 0).length,
    followUp: rows.filter((r) => interestSignal(r) === 'follow_up').length,
    replied: rows.filter((r) => r.status === 'replied').length,
    notOpened: rows.filter((r) => interestSignal(r) === 'not_opened').length,
  };
}

/** «Hoy», «ayer» o «hace N días», contando días naturales en UTC. */
export function daysAgoText(iso: string, now: Date = new Date()): string {
  const day = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const days = Math.max(0, Math.round((day(now) - day(new Date(iso))) / 86_400_000));
  return days === 0 ? 'hoy' : days === 1 ? 'ayer' : `hace ${days} días`;
}

/** Texto de aperturas: «Sin abrir» o «Abierto 3 veces · la última, hace 2 días». */
export function viewsText(r: Pick<OutreachInterestRow, 'views' | 'last_viewed_at'>, now: Date = new Date()): string {
  if (!r.views) return 'Sin abrir';
  const times = r.views === 1 ? 'Abierto 1 vez' : `Abierto ${r.views} veces`;
  return r.last_viewed_at ? `${times} · la última, ${daysAgoText(r.last_viewed_at, now)}` : times;
}
