/**
 * Transactional email templates kept in the repo (E2), not in the provider's dashboard.
 * Each returns { subject, html, text }; every variable value is escaped in the HTML.
 * Outreach and waitlist emails keep their own builders in src/lib/domain.
 */

export type EmailContent = { subject: string; html: string; text: string };

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Link to confirm an institutional email address. Same wording as before; the link is now escaped in the href. */
export function verificationEmail(d: { link: string }): EmailContent {
  return {
    subject: 'Confirma tu correo institucional · The Gala Alliance',
    html: `<p>Pulsa para confirmar que este correo es tuyo. El enlace caduca en 30 minutos y solo funciona una vez, con tu sesión iniciada.</p><p><a href="${escapeHtml(d.link)}">Confirmar correo</a></p><p>Si no lo has pedido tú, ignora este mensaje.</p>`,
    text: `Confirma que este correo es tuyo (caduca en 30 minutos, un solo uso, con tu sesión iniciada): ${d.link}\n\nSi no lo has pedido tú, ignora este mensaje.`,
  };
}
