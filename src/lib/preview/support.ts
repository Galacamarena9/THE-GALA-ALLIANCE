/**
 * Datos FICTICIOS para revisar las pantallas de soporte y moderación en /preview (nunca en producción).
 * Fechas relativas a «ahora» para que las antigüedades se lean igual cualquier día.
 */
import type { UserTicket } from '@/components/support/SupportCenter';
import type { AdminTicket } from '@/components/support/SupportQueueView';
import type { QueueRow } from '@/lib/domain/moderation-queue';

const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export function previewUserTickets(): UserTicket[] {
  return [
    {
      id: id(101), subject: 'No puedo invitar a un atleta', body: 'Al pegar su correo me sale un error. Somos una agencia de ejemplo.', category: 'platform', status: 'waiting_user', created_at: ago(30),
      messages: [
        { id: id(1011), body: 'Hola. ¿Nos dices qué texto sale exactamente en el error?', from: 'staff', created_at: ago(20) },
      ],
    },
    {
      id: id(102), subject: 'Sesión guiada para empezar', body: 'Queremos que alguien nos ayude a dar de alta a nuestros 15 atletas.', category: 'onboarding', status: 'open', created_at: ago(3),
      messages: [],
    },
    {
      id: id(103), subject: 'Factura de noviembre', body: 'Necesito la factura con el CIF de la agencia.', category: 'billing', status: 'closed', created_at: ago(400),
      messages: [
        { id: id(1031), body: 'Te la hemos enviado por correo. ¡Gracias!', from: 'staff', created_at: ago(380) },
        { id: id(1032), body: 'Recibida, gracias.', from: 'me', created_at: ago(370) },
      ],
    },
  ];
}

export function previewAdminTickets(): AdminTicket[] {
  const base = { updated_at: ago(1) };
  return [
    { ...base, id: id(201), subject: 'Sesión guiada para empezar', body: 'Agencia de ejemplo con 40 atletas: queremos ayuda para el alta.', category: 'onboarding', status: 'in_progress', priority: 'high', escalated_at: ago(2), created_at: ago(26), organization: 'Agencia Ejemplo (ficticia)',
      notes: [
        { id: id(2011), body: 'Escalado: agencia grande, lo lleva customer success.', internal: true, author_kind: 'staff', created_at: ago(2) },
      ] },
    { ...base, id: id(202), subject: 'Cobro duplicado', body: 'Me habéis cobrado dos veces el plan Familia.', category: 'billing', status: 'open', priority: 'urgent', escalated_at: null, created_at: ago(5), organization: null, notes: [] },
    { ...base, id: id(203), subject: 'No encuentro dónde verificar mi club', body: 'He subido el documento pero no veo el estado.', category: 'verification', status: 'waiting_user', priority: 'normal', escalated_at: null, created_at: ago(50), organization: 'Club Ficticio',
      notes: [
        { id: id(2031), body: 'Documento correcto; falta el CIF.', internal: true, author_kind: 'staff', created_at: ago(40) },
        { id: id(2032), body: '¿Puedes subir también el CIF del club?', internal: false, author_kind: 'staff', created_at: ago(39) },
      ] },
    { ...base, id: id(204), subject: 'Cambiar mi correo', body: 'Quiero usar otro correo para entrar.', category: 'account', status: 'open', priority: 'low', escalated_at: null, created_at: ago(70), organization: null, notes: [] },
  ];
}

export function previewModerationQueue(): QueueRow[] {
  const ev = (h: number, kind: string, body: string) => ({ kind, body, at: ago(h) });
  const row = (o: Partial<QueueRow> & { id: string }): QueueRow => ({
    entity_type: 'opportunity', entity_id: id(999), reason: 'fake_or_misleading', details: null, status: 'open', priority: 2, created_at: ago(10),
    decided_at: null, decision_reason: null, case_id: null, case_status: null, involves_minor: false, same_entity_reports: 1, events: [ev(10, 'created', 'Denuncia recibida')], ...o,
  });
  return [
    row({ id: id(301), entity_type: 'opportunity', reason: 'incorrect_cost', details: 'Anuncian beca completa pero la web oficial dice 12.000 USD.', priority: 2, created_at: ago(30), same_entity_reports: 3,
      events: [ev(30, 'created', 'Denuncia recibida'), ev(20, 'status', 'En revisión'), ev(19, 'evidence', 'Captura de la web oficial: coste neto distinto')], status: 'reviewing' }),
    row({ id: id(302), entity_type: 'contact_request', reason: 'harassment', details: '«Esto me incomoda» (botón del atleta)', involves_minor: true, priority: 1, created_at: ago(1) }),
    row({ id: id(303), entity_type: 'organization', reason: 'payment_request', details: 'Piden 500 € por adelantado para «asegurar» la beca.', priority: 1, created_at: ago(6) }),
    row({ id: id(304), entity_type: 'athlete_profile', reason: 'impersonation', details: 'Usa fotos de otra jugadora.', created_at: ago(48) }),
    row({ id: id(305), entity_type: 'news_post', reason: 'spam', created_at: ago(72) }),
    row({ id: id(306), entity_type: 'opportunity', reason: 'fake_or_misleading', status: 'dismissed', decided_at: ago(100), decision_reason: 'Oferta revisada con la universidad: es correcta.', created_at: ago(120),
      events: [ev(120, 'created', 'Denuncia recibida'), ev(100, 'decision', 'Desestimada: Oferta revisada con la universidad: es correcta.')] }),
  ];
}
