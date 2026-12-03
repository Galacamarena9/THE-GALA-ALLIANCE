/**
 * Addendum §1/§3 · Panel global de la fundadora: tipos de lo que devuelven las RPC agregadas, filtros validados y
 * cálculos de ingresos. Puro (sin red ni BD) para poder probarlo en unit.
 *
 * Reglas:
 *  - «Medido» = cifras que escribió el webhook firmado de Stripe (libro contable, eventos, estados de suscripción).
 *  - «Estimado» = MRR/ARR a precio de catálogo × suscripciones vivas: no descuenta cupones, impuestos ni prorrateos.
 *  - Grupos de 1 a 4 personas se ocultan (k = 5); la BD ya los manda como null y aquí se pintan como «<5».
 */

export const K_MIN = 5;

/** Misma regla que `admin_k_suppress` en la BD: 1-4 → null; 0 y ≥5 se enseñan. */
export function suppressSmall(n: number | null | undefined, k = K_MIN): number | null {
  if (n == null || !Number.isFinite(n)) return null;
  return n > 0 && n < k ? null : n;
}

/** Texto de un recuento que puede venir suprimido. */
export const countLabel = (n: number | null | undefined) => (n == null ? '<5' : n.toLocaleString('es-ES'));

// ------------------------------------------------------------------------------------------- Filtros
export const SEGMENT_ROLES = ['athlete', 'parent', 'coach', 'university', 'agent', 'brand'] as const;
export type SegmentRole = (typeof SEGMENT_ROLES)[number];
export const ROLE_LABEL: Record<SegmentRole, string> = {
  athlete: 'Atletas', parent: 'Familias', coach: 'Coaches', university: 'Universidades', agent: 'Agentes', brand: 'Marcas',
};
export const ORG_KINDS = ['agency', 'club', 'academy', 'university', 'brand'] as const;
export type OrgKind = (typeof ORG_KINDS)[number];
export const ORG_KIND_LABEL: Record<OrgKind, string> = { agency: 'Agencias', club: 'Clubes', academy: 'Academias', university: 'Universidades', brand: 'Marcas' };

export const GLOBAL_TABS = ['resumen', 'ingresos', 'usuarios'] as const;
export type GlobalTab = (typeof GLOBAL_TABS)[number];

export interface GlobalFilters { from: string; to: string; country: string | null; sport: string | null; role: SegmentRole | null }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const validDate = (s: unknown): s is string => typeof s === 'string' && ISO_DATE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Filtros de la URL, siempre válidos: fechas ISO (por defecto últimos 30 días, máx. 730), país ISO-2, rol de la lista. */
export function parseGlobalFilters(sp: Record<string, string | string[] | undefined>, now = new Date()): GlobalFilters {
  const today = isoDay(now);
  let to = one(sp.hasta);
  let from = one(sp.desde);
  if (!validDate(to) || to > today) to = today;
  if (!validDate(from)) from = isoDay(new Date(Date.parse(`${to}T00:00:00Z`) - 29 * 86_400_000));
  if (from > to) from = to;
  const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
  if (span > 730) from = isoDay(new Date(Date.parse(`${to}T00:00:00Z`) - 730 * 86_400_000));
  const c = (one(sp.pais) ?? '').trim().toUpperCase();
  const s = (one(sp.deporte) ?? '').trim();
  const r = (one(sp.rol) ?? '').trim();
  return {
    from, to,
    country: /^[A-Z]{2}$/.test(c) ? c : null,
    sport: /^[a-z_]{2,40}$/.test(s) ? s : null,
    role: (SEGMENT_ROLES as readonly string[]).includes(r) ? (r as SegmentRole) : null,
  };
}

export const parseGlobalTab = (v: string | string[] | undefined): GlobalTab => {
  const t = one(v);
  return (GLOBAL_TABS as readonly string[]).includes(t ?? '') ? (t as GlobalTab) : 'resumen';
};

/** Query string de los filtros (para enlaces entre pestañas sin perderlos). */
export function filtersQuery(f: GlobalFilters, extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ desde: f.from, hasta: f.to, ...extra });
  if (f.country) q.set('pais', f.country);
  if (f.sport) q.set('deporte', f.sport);
  if (f.role) q.set('rol', f.role);
  return q.toString();
}

// ------------------------------------------------------------------------------------------- Resumen
export interface GlobalOverview {
  range: { from: string; to: string };
  filters: { country: string | null; sport: string | null; role: string | null };
  segmented: boolean;
  users: { total: number | null; new: number | null; active: number | null };
  by_role: Record<SegmentRole, number | null>;
  organizations: Record<OrgKind, { total: number; verified: number; pending: number }>;
  opportunities: { active: number; expired: number; pending_review: number; new: number };
  processes: { open: number | null; new: number | null; applications: number | null };
  messages: number | null;
  reports: { open: number; child_safety_open: number; new: number };
  by_country: { rows: { country: string; users: number }[]; hidden_groups: number };
  by_sport: { sport: string; name: string; athletes: number | null; opportunities: number }[];
}

/** Porcentaje de activos sobre el total; null si alguno está oculto o el total es 0. */
export const activeShare = (u: GlobalOverview['users']) => (u.total && u.active != null ? Math.round((u.active / u.total) * 1000) / 10 : null);

// ------------------------------------------------------------------------------------------- Ingresos
export type SubStatus = 'trialing' | 'active' | 'past_due' | 'unpaid' | 'canceled' | 'incomplete' | 'incomplete_expired' | 'paused';
export interface SubscriptionGroup {
  plan: string; name: string; audience: string; interval: 'free' | 'one_time' | 'month' | 'year';
  price_cents: number | null; currency: string; status: SubStatus; agency: boolean; count: number; quantity: number;
}
export interface RevenueRaw {
  range: { from: string; to: string };
  source: { events_total: number; events_in_range: number; unprocessed: number; last_event_at: string | null };
  subscriptions: SubscriptionGroup[];
  paying_agencies: number;
  trials: { ended: number; converted: number };
  trialing_now: number;
  canceled_in_range: number;
  past_due_now: number;
  payment_failed_in_range: number;
  ledger: Record<string, { charges: number | null; refunds: number; disputes: number; net: number }>;
}

/** Estados que cuentan como ingreso recurrente: al día o en el periodo de gracia del cobro fallido. */
export const PAYING_STATUSES: readonly SubStatus[] = ['active', 'past_due'];

/** Ingreso mensual en céntimos de una línea de suscripción (Stripe: precio unitario × cantidad). */
export function monthlyCents(priceCents: number | null, interval: SubscriptionGroup['interval'], quantity = 1): number | null {
  if (priceCents == null) return null;           // precio «a medida»: no se puede estimar
  const q = Math.max(1, quantity);
  if (interval === 'month') return priceCents * q;
  if (interval === 'year') return Math.round((priceCents * q) / 12);
  return 0;                                      // gratis o pago único: no es recurrente
}

/** Conversión de prueba a pago: null si ninguna prueba ha terminado (no hay base para un porcentaje). */
export const conversionRate = (ended: number, converted: number) => (ended > 0 ? Math.round((Math.min(converted, ended) / ended) * 1000) / 10 : null);

/** Abandono del periodo ≈ cancelaciones / (de pago ahora + cancelaciones del periodo). Aproximado: no reconstruye la base inicial. */
export const churnRate = (canceled: number, payingNow: number) => (canceled + payingNow > 0 ? Math.round((canceled / (canceled + payingNow)) * 1000) / 10 : null);

export interface RevenueByCurrency { currency: string; mrrCents: number; arrCents: number; agencyMrrCents: number }
export interface RevenueSummary {
  /** Hay alguna suscripción de pago viva o algún cobro en el libro. */
  hasPaid: boolean;
  /** Estimado: MRR/ARR a precio de catálogo, por moneda. */
  estimated: RevenueByCurrency[];
  /** Suscripciones de pago vivas cuyo precio es «a medida» (no entran en el MRR estimado). */
  unpricedPaying: number;
  payingSubscriptions: number;
  payingAgencies: number;
  /** Estimado: ingreso medio mensual por agencia de pago (por moneda); null sin agencias de pago. */
  arpaAgency: { currency: string; cents: number }[] | null;
  trialingNow: number;
  conversion: number | null;
  trialsEnded: number;
  trialsConverted: number;
  churn: number | null;
  canceledInRange: number;
  pastDueNow: number;
  paymentFailedInRange: number;
  /** Medido: libro contable del periodo (cobros, reembolsos, disputas y neto) por moneda. */
  measured: { currency: string; charges: number; refunds: number; disputes: number; net: number }[];
}

export function summarizeRevenue(r: RevenueRaw): RevenueSummary {
  const by = new Map<string, RevenueByCurrency>();
  let unpriced = 0;
  let paying = 0;
  for (const g of r.subscriptions) {
    if (!PAYING_STATUSES.includes(g.status)) continue;
    const unit = monthlyCents(g.price_cents, g.interval, 1);
    if (unit == null) { unpriced += g.count; continue; }
    if (unit === 0) continue;
    paying += g.count;
    // quantity es la suma de cantidades del grupo (cada suscripción ≥ 1): ingreso = precio unitario × cantidades.
    const groupMonthly = unit * Math.max(g.quantity, g.count);
    const cur = by.get(g.currency) ?? { currency: g.currency, mrrCents: 0, arrCents: 0, agencyMrrCents: 0 };
    cur.mrrCents += groupMonthly;
    if (g.agency) cur.agencyMrrCents += groupMonthly;
    by.set(g.currency, cur);
  }
  const estimated = [...by.values()].map((c) => ({ ...c, arrCents: c.mrrCents * 12 })).sort((a, b) => b.mrrCents - a.mrrCents);
  const measured = Object.entries(r.ledger ?? {}).map(([currency, l]) => ({
    currency, charges: Number(l.charges ?? 0), refunds: Number(l.refunds ?? 0), disputes: Number(l.disputes ?? 0), net: Number(l.net ?? 0),
  }));
  const arpaAgency = r.paying_agencies > 0
    ? estimated.filter((c) => c.agencyMrrCents > 0).map((c) => ({ currency: c.currency, cents: Math.round(c.agencyMrrCents / r.paying_agencies) }))
    : null;
  return {
    hasPaid: paying + unpriced > 0 || measured.some((m) => m.charges > 0),
    estimated, unpricedPaying: unpriced, payingSubscriptions: paying + unpriced, payingAgencies: r.paying_agencies,
    arpaAgency: arpaAgency && arpaAgency.length ? arpaAgency : null,
    trialingNow: r.trialing_now,
    conversion: conversionRate(r.trials.ended, r.trials.converted), trialsEnded: r.trials.ended, trialsConverted: r.trials.converted,
    churn: churnRate(r.canceled_in_range, paying + unpriced), canceledInRange: r.canceled_in_range,
    pastDueNow: r.past_due_now, paymentFailedInRange: r.payment_failed_in_range,
    measured,
  };
}

export const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency, maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

// ------------------------------------------------------------------------------------------- Usuarios
export interface AdminUserRow {
  user_id: string; display_name: string; roles: string[]; country: string | null; is_minor: boolean; created_at: string;
  email_confirmed: boolean | null; verification: 'verified' | 'pending' | 'none'; consents: Record<string, boolean>;
  suspended: boolean; suspended_since: string | null; suspension_reason: string | null;
}
export const CONSENT_LABEL: Record<string, string> = {
  terms: 'Condiciones', privacy_notice: 'Privacidad', guardian_consent: 'Consentimiento familiar', profile_discoverable: 'Perfil visible', marketing_email: 'Emails comerciales',
};
export const VERIFICATION_LABEL: Record<AdminUserRow['verification'], string> = { verified: 'Verificada', pending: 'En revisión', none: 'Sin verificar' };

/** Lo que falta en una cuenta (para que soporte lo vea de un vistazo). Un menor sin consentimiento familiar es lo primero. */
export function accountWarnings(u: Pick<AdminUserRow, 'is_minor' | 'consents' | 'email_confirmed'>): string[] {
  const w: string[] = [];
  if (u.is_minor && u.consents.guardian_consent !== true) w.push('Menor sin consentimiento familiar');
  if (u.consents.terms !== true) w.push('Sin aceptar condiciones');
  if (u.email_confirmed === false) w.push('Email sin confirmar');
  return w;
}
