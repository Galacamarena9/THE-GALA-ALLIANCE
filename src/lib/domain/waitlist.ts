import { z } from 'zod';

/**
 * Lista de espera de agencias (embudo de lanzamiento). Lógica pura: validación, tokens, correo y CSV.
 * La base de datos vuelve a validar todo (waitlist_submit) y es la única que emite y consume tokens.
 */

/** Versión del texto de consentimiento que se muestra junto a la casilla (se guarda con cada lead). */
export const WAITLIST_CONSENT_VERSION = '2026-11-waitlist-v1';

export const WAITLIST_SPORTS = ['basketball', 'football', 'tennis'] as const;
export type WaitlistSport = (typeof WAITLIST_SPORTS)[number];
export const WAITLIST_SPORT_LABEL: Record<WaitlistSport, string> = { basketball: 'Baloncesto', football: 'Fútbol', tennis: 'Tenis' };

export const ATHLETE_BANDS = ['1-5', '6-15', '16-50', '51+'] as const;
export type AthleteBand = (typeof ATHLETE_BANDS)[number];
export const ATHLETE_BAND_LABEL: Record<AthleteBand, string> = { '1-5': 'De 1 a 5', '6-15': 'De 6 a 15', '16-50': 'De 16 a 50', '51+': 'Más de 50' };

export const WAITLIST_STATUSES = ['pending', 'confirmed', 'unsubscribed'] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];
export const WAITLIST_STATUS_LABEL: Record<WaitlistStatus, string> = { pending: 'Pendiente de confirmar', confirmed: 'Confirmado', unsubscribed: 'Baja' };
export const EMAIL_STATUS_LABEL: Record<string, string> = {
  not_sent: 'Email pendiente de configurar', not_configured: 'Email pendiente de configurar', sent: 'Enviado', failed: 'Falló el envío',
};

/** Cookie (estrictamente necesaria: la pide el propio usuario) con su acceso a la guía tras confirmar. */
export const GUIDE_COOKIE = 'tga_guide';

/** Token de los enlaces: 32 bytes aleatorios en hexadecimal (lo genera la base de datos). */
export const isWaitlistToken = (t: unknown): t is string => typeof t === 'string' && /^[a-f0-9]{64}$/.test(t);

const req = (msg: string) => z.string({ error: msg }).trim();

export const waitlistSchema = z.object({
  full_name: req('Escribe tu nombre').min(2, 'Escribe tu nombre').max(120, 'Máximo 120 caracteres'),
  email: req('Escribe tu email').toLowerCase().max(254, 'Email demasiado largo').pipe(z.email('Revisa el email')),
  agency: req('Escribe el nombre de tu agencia').min(2, 'Escribe el nombre de tu agencia').max(160, 'Máximo 160 caracteres'),
  country: z.string({ error: 'Elige el país' }).regex(/^[A-Z]{2}$/, 'Elige el país'),
  athletes: z.enum(ATHLETE_BANDS, { error: 'Elige cuántos atletas lleváis' }),
  sports: z.array(z.enum(WAITLIST_SPORTS)).min(1, 'Elige al menos un deporte del piloto').max(3),
  consent: z.literal('yes', { error: 'Para apuntarte tienes que aceptar que te escribamos sobre la lista de espera' }),
});
export type WaitlistInput = z.infer<typeof waitlistSchema>;

/** Lee el formulario. El honeypot («website») relleno = bot: se descarta en silencio. */
export function parseWaitlistForm(fd: { get(k: string): unknown; getAll(k: string): unknown[] }) {
  const honeypot = fd.get('website');
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return { bot: true as const };
  const parsed = waitlistSchema.safeParse({
    full_name: fd.get('full_name') ?? undefined, email: fd.get('email') ?? undefined, agency: fd.get('agency') ?? undefined,
    country: fd.get('country') ?? undefined, athletes: fd.get('athletes') ?? undefined,
    sports: [...new Set(fd.getAll('sports').filter((s): s is string => typeof s === 'string'))],
    consent: fd.get('consent') ?? undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) { const k = String(i.path[0] ?? 'form'); if (!fieldErrors[k]) fieldErrors[k] = i.message; }
    return { bot: false as const, fieldErrors };
  }
  return { bot: false as const, data: parsed.data };
}

// ------------------------------------------------------------------ Correo de confirmación
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const WAITLIST_EMAIL_COPY = {
  es: {
    subject: 'Confirma tu email · Lista de espera de The Gala Alliance',
    hello: (n: string) => `Hola, ${n}:`,
    why: 'Has pedido entrar en la lista de espera de agencias de The Gala Alliance. Usaremos este email solo para avisarte del lanzamiento, de tu plaza en el piloto y para enviarte la guía para agencias.',
    cta: 'Confirmar mi email',
    expiry: 'El enlace caduca en 48 horas y solo funciona una vez. Si no lo confirmas, borraremos tu solicitud.',
    ignore: 'Si no lo has pedido tú, ignora este mensaje: no volveremos a escribirte.',
    unsub: 'Darme de baja',
    footer: 'The Gala Alliance · Puedes darte de baja en cualquier momento con un clic:',
  },
  en: {
    subject: 'Confirm your email · The Gala Alliance waitlist',
    hello: (n: string) => `Hi ${n},`,
    why: 'You asked to join The Gala Alliance agency waitlist. We will only use this email to tell you about the launch, your place in the pilot and to send you the agency guide.',
    cta: 'Confirm my email',
    expiry: 'The link expires in 48 hours and only works once. If you don’t confirm it, we will delete your request.',
    ignore: 'If you didn’t ask for this, just ignore this message: we won’t write to you again.',
    unsub: 'Unsubscribe',
    footer: 'The Gala Alliance · You can unsubscribe at any time with one click:',
  },
} as const;

export function waitlistConfirmationEmail(p: { siteUrl: string; name: string; locale: 'es' | 'en'; confirmToken: string; unsubscribeToken: string }) {
  const c = WAITLIST_EMAIL_COPY[p.locale] ?? WAITLIST_EMAIL_COPY.es;
  const confirm = `${p.siteUrl}/lista-de-espera/confirmar?token=${p.confirmToken}`;
  const unsubscribe = `${p.siteUrl}/baja?token=${p.unsubscribeToken}`;
  // One-click (RFC 8058): el gestor de correo hace POST a esta URL.
  const oneClick = `${p.siteUrl}/api/lista-de-espera/baja?token=${p.unsubscribeToken}`;
  const text = [c.hello(p.name), '', c.why, '', `${c.cta}: ${confirm}`, '', c.expiry, c.ignore, '', `${c.footer} ${unsubscribe}`].join('\n');
  const html = `<p>${esc(c.hello(p.name))}</p><p>${esc(c.why)}</p>
<p><a href="${esc(confirm)}" style="display:inline-block;background:#0f5132;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">${esc(c.cta)}</a></p>
<p style="color:#444;font-size:14px">${esc(c.expiry)}<br>${esc(c.ignore)}</p>
<p style="color:#666;font-size:12px">${esc(c.footer)} <a href="${esc(unsubscribe)}">${esc(c.unsub)}</a></p>`;
  return {
    subject: c.subject, text, html, links: { confirm, unsubscribe, oneClick },
    headers: { 'List-Unsubscribe': `<${oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}

// ------------------------------------------------------------------ Exportación CSV (admin)
export interface WaitlistLeadRow {
  id: string; status: WaitlistStatus; email: string | null; full_name: string | null; agency_name: string | null; country: string | null;
  athletes_band: string | null; sports: string[] | null; locale: string; email_status: string; consent_version: string;
  consented_at: string; confirmed_at: string | null; created_at: string; confirmation_send_count: number;
}

export const WAITLIST_LEAD_COLUMNS = 'id, status, email, full_name, agency_name, country, athletes_band, sports, locale, email_status, consent_version, consented_at, confirmed_at, created_at, confirmation_send_count';

const csvCell = (v: string) => {
  // Neutraliza fórmulas al abrir en Excel (CSV injection) y escapa comillas.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** CSV de los leads CONFIRMADOS (los únicos con consentimiento completo). */
export function confirmedLeadsCsv(rows: WaitlistLeadRow[]) {
  const head = ['nombre', 'email', 'agencia', 'pais', 'atletas', 'deportes', 'idioma', 'consentimiento', 'consentido', 'confirmado'];
  const lines = rows.filter((r) => r.status === 'confirmed').map((r) => [
    r.full_name ?? '', r.email ?? '', r.agency_name ?? '', r.country ?? '', r.athletes_band ?? '', (r.sports ?? []).join(' '),
    r.locale, r.consent_version, r.consented_at, r.confirmed_at ?? '',
  ].map((v) => csvCell(String(v))).join(','));
  return [head.join(','), ...lines].join('\r\n');
}

export function waitlistCounts(rows: Pick<WaitlistLeadRow, 'status' | 'email_status'>[]) {
  const c = { pending: 0, confirmed: 0, unsubscribed: 0, emailPending: 0 };
  for (const r of rows) {
    c[r.status]++;
    if (r.status === 'pending' && r.email_status !== 'sent') c.emailPending++;
  }
  return c;
}

/** ¿Tiene consentimiento de analítica la cookie del banner? (texto crudo de la cookie tga_consent). */
export function analyticsAllowed(raw: string | undefined, version: string): boolean {
  if (!raw) return false;
  try {
    const v = JSON.parse(decodeURIComponent(raw)) as { analytics?: unknown; version?: unknown };
    return v.version === version && v.analytics === true;
  } catch {
    return false;
  }
}
