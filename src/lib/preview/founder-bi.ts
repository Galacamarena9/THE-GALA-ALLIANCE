import type { AdminUserRow, GlobalFilters, GlobalOverview, RevenueRaw } from '@/lib/domain/founder-bi';

/** EJEMPLO para /preview: cifras ficticias del panel global. Nunca se usan en producción. */
export const previewGlobalFilters = (segmented = false): GlobalFilters => ({
  from: '2026-11-04', to: '2026-12-03', country: segmented ? 'PT' : null, sport: null, role: segmented ? 'coach' : null,
});

export function previewGlobalOverview(segmented = false): GlobalOverview {
  return {
    range: { from: '2026-11-04', to: '2026-12-03' },
    filters: { country: segmented ? 'PT' : null, sport: null, role: segmented ? 'coach' : null },
    segmented,
    users: segmented ? { total: null, new: null, active: null } : { total: 1284, new: 212, active: 486 },
    by_role: segmented
      ? { athlete: 0, parent: 0, coach: null, university: 0, agent: 0, brand: 0 }
      : { athlete: 903, parent: 188, coach: 74, university: 41, agent: 62, brand: 16 },
    organizations: {
      agency: { total: 38, verified: 29, pending: 4 }, club: { total: 22, verified: 15, pending: 3 },
      academy: { total: 11, verified: 8, pending: 1 }, university: { total: 57, verified: 51, pending: 2 }, brand: { total: 9, verified: 6, pending: 0 },
    },
    opportunities: { active: 143, expired: 37, pending_review: 6, new: 41 },
    processes: segmented ? { open: 0, new: 0, applications: 0 } : { open: 318, new: 64, applications: 529 },
    messages: segmented ? null : 2417,
    reports: { open: 5, child_safety_open: 1, new: 9 },
    by_country: segmented ? { rows: [], hidden_groups: 1 } : {
      rows: [{ country: 'ES', users: 612 }, { country: 'US', users: 241 }, { country: 'MX', users: 118 }, { country: 'AR', users: 77 }, { country: 'IT', users: 31 }],
      hidden_groups: 3,
    },
    by_sport: segmented ? [] : [
      { sport: 'basketball', name: 'Baloncesto', athletes: 341, opportunities: 52 },
      { sport: 'soccer', name: 'Fútbol', athletes: 298, opportunities: 61 },
      { sport: 'tennis', name: 'Tenis', athletes: 104, opportunities: 18 },
      { sport: 'golf', name: 'Golf', athletes: null, opportunities: 0 },
    ],
  };
}

export function previewRevenue(empty = false): RevenueRaw {
  const base: RevenueRaw = {
    range: { from: '2026-11-04', to: '2026-12-03' },
    source: { events_total: empty ? 0 : 184, events_in_range: empty ? 0 : 47, unprocessed: 0, last_event_at: empty ? null : '2026-12-02T18:42:00Z' },
    subscriptions: [], paying_agencies: 0, trials: { ended: 0, converted: 0 }, trialing_now: 0, canceled_in_range: 0,
    past_due_now: 0, payment_failed_in_range: 0, ledger: {},
  };
  if (empty) return base;
  return {
    ...base,
    subscriptions: [
      { plan: 'agent_team', name: 'Agencia', audience: 'agent', interval: 'month', price_cents: 9900, currency: 'EUR', status: 'active', agency: true, count: 14, quantity: 14 },
      { plan: 'agent_solo', name: 'Agente', audience: 'agent', interval: 'month', price_cents: 3900, currency: 'EUR', status: 'active', agency: true, count: 9, quantity: 9 },
      { plan: 'agent_team', name: 'Agencia', audience: 'agent', interval: 'month', price_cents: 9900, currency: 'EUR', status: 'past_due', agency: true, count: 1, quantity: 1 },
      { plan: 'agent_team', name: 'Agencia', audience: 'agent', interval: 'month', price_cents: 9900, currency: 'EUR', status: 'trialing', agency: true, count: 6, quantity: 6 },
      { plan: 'agent_solo', name: 'Agente', audience: 'agent', interval: 'month', price_cents: 3900, currency: 'EUR', status: 'canceled', agency: true, count: 2, quantity: 2 },
    ],
    paying_agencies: 24, trials: { ended: 10, converted: 4 }, trialing_now: 6, canceled_in_range: 2, past_due_now: 1, payment_failed_in_range: 2,
    ledger: { EUR: { charges: 214500, refunds: -9900, disputes: 0, net: 204600 } },
  };
}

export const previewUsers = (): AdminUserRow[] => [
  { user_id: '00000000-0000-4000-8000-0000000000a1', display_name: 'Marta Ejemplo', roles: ['agent'], country: 'ES', is_minor: false, created_at: '2026-09-14T10:00:00Z',
    email_confirmed: true, verification: 'verified', consents: { terms: true, privacy_notice: true, marketing_email: false }, suspended: false, suspended_since: null, suspension_reason: null },
  { user_id: '00000000-0000-4000-8000-0000000000a2', display_name: 'Atleta Ficticio', roles: ['athlete'], country: null, is_minor: true, created_at: '2026-10-02T10:00:00Z',
    email_confirmed: true, verification: 'none', consents: { terms: true, privacy_notice: true }, suspended: false, suspended_since: null, suspension_reason: null },
  { user_id: '00000000-0000-4000-8000-0000000000a3', display_name: 'Cuenta Suspendida (ejemplo)', roles: ['coach'], country: 'PT', is_minor: false, created_at: '2026-08-21T10:00:00Z',
    email_confirmed: false, verification: 'pending', consents: { terms: true }, suspended: true, suspended_since: '2026-11-28T09:00:00Z', suspension_reason: 'Suplantación de un club real confirmada con documentos' },
];
