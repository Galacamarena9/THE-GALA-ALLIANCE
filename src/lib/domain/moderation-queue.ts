/**
 * §1 Cola de moderación única: tipo de denuncia, gravedad y orden. Lógica pura para probarla en unit.
 * Quién ve la cola y si algo afecta a un menor lo decide la base de datos (moderation_queue, rol Trust & Safety).
 */

export const MODERATION_KINDS = [
  'child_safety', 'fake_opportunity', 'misleading_scholarship', 'fraudulent_org', 'inappropriate_message', 'fake_profile', 'suspicious_behavior',
] as const;
export type ModerationKind = (typeof MODERATION_KINDS)[number];
export const MODERATION_KIND_LABEL: Record<ModerationKind, string> = {
  child_safety: 'Seguridad de menores',
  fake_opportunity: 'Oportunidad falsa',
  misleading_scholarship: 'Cifras de beca engañosas',
  fraudulent_org: 'Organización fraudulenta',
  inappropriate_message: 'Mensaje inapropiado',
  fake_profile: 'Perfil falso',
  suspicious_behavior: 'Comportamiento sospechoso',
};

export const SEVERITIES = ['critical', 'high', 'medium', 'low'] as const;
export type Severity = (typeof SEVERITIES)[number];
export const SEVERITY_LABEL: Record<Severity, string> = { critical: 'Crítica', high: 'Alta', medium: 'Media', low: 'Baja' };

export const REPORT_REASON_LABEL: Record<string, string> = {
  child_safety: 'Seguridad infantil', harassment: 'Acoso', fake_or_misleading: 'Falso o engañoso', spam: 'Spam',
  illegal_content: 'Contenido ilegal', privacy: 'Privacidad', other: 'Otro', impersonation: 'Suplantación',
  unauthorized_representation: 'Representación no autorizada', misleading_fees: 'Honorarios engañosos',
  payment_request: 'Pago sospechoso', unauthorized_document_use: 'Uso no autorizado de documentos',
  false_guarantee: 'Garantía falsa', incorrect_cost: 'Coste incorrecto',
};
export const ENTITY_LABEL: Record<string, string> = {
  athlete_profile: 'Perfil de atleta', opportunity: 'Oportunidad', campaign: 'Campaña', organization: 'Organización',
  contact_request: 'Conversación', news_post: 'Publicación', institution: 'Institución', athlete_update: 'Novedad de atleta',
};
export const REPORT_STATUS_LABEL: Record<string, string> = { open: 'Pendiente', reviewing: 'En revisión', actioned: 'Actuada', dismissed: 'Desestimada' };

const COST_REASONS = new Set(['incorrect_cost', 'misleading_fees']);
const FRAUD_REASONS = new Set(['fake_or_misleading', 'impersonation', 'payment_request', 'misleading_fees', 'false_guarantee', 'unauthorized_representation', 'illegal_content']);

/** Clasifica una denuncia existente (entidad + motivo) en uno de los tipos de la cola. */
export function classifyReport(entityType: string, reason: string): ModerationKind {
  if (reason === 'child_safety') return 'child_safety';
  switch (entityType) {
    case 'contact_request':
      return 'inappropriate_message';
    case 'opportunity':
    case 'campaign':
      if (COST_REASONS.has(reason)) return 'misleading_scholarship';
      return reason === 'spam' || reason === 'harassment' ? 'suspicious_behavior' : 'fake_opportunity';
    case 'organization':
    case 'institution':
      return FRAUD_REASONS.has(reason) || COST_REASONS.has(reason) ? 'fraudulent_org' : 'suspicious_behavior';
    case 'athlete_profile':
    case 'athlete_update':
      if (reason === 'impersonation' || reason === 'fake_or_misleading') return 'fake_profile';
      return reason === 'harassment' ? 'inappropriate_message' : 'suspicious_behavior';
    case 'news_post':
      return reason === 'harassment' ? 'inappropriate_message' : 'suspicious_behavior';
    default:
      return 'suspicious_behavior';
  }
}

export type QueueEvent = { kind: string; body: string; at: string };
export type QueueRow = {
  id: string;
  entity_type: string;
  entity_id: string;
  reason: string;
  details: string | null;
  status: string;
  priority: number;
  created_at: string;
  decided_at: string | null;
  decision_reason: string | null;
  case_id: string | null;
  case_status: string | null;
  involves_minor: boolean;
  same_entity_reports: number;
  events: QueueEvent[];
};

/**
 * Gravedad: crítica si afecta a un menor o es contenido ilegal; alta si la BD ya la priorizó (acoso, cobros,
 * suplantación…) o si hay 3+ denuncias sobre lo mismo; baja si es spam aislado; media en el resto.
 */
export function severityOf(r: Pick<QueueRow, 'involves_minor' | 'reason' | 'priority' | 'same_entity_reports'>): Severity {
  if (r.involves_minor || r.reason === 'child_safety' || r.reason === 'illegal_content') return 'critical';
  if (r.priority <= 1 || r.same_entity_reports >= 3) return 'high';
  if (r.reason === 'spam' && r.same_entity_reports < 2) return 'low';
  return r.priority >= 3 ? 'low' : 'medium';
}

export const isPending = (status: string) => status === 'open' || status === 'reviewing';

const SEV_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };

/** Orden de la cola: pendientes antes que decididas; dentro, menores SIEMPRE primero, luego gravedad y antigüedad. */
export function sortModerationQueue<T extends QueueRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    Number(isPending(b.status)) - Number(isPending(a.status))
    || Number(b.involves_minor) - Number(a.involves_minor)
    || SEV_RANK[severityOf(a)] - SEV_RANK[severityOf(b)]
    || a.created_at.localeCompare(b.created_at));
}

export type ModerationFilters = { state: 'pending' | 'decided' | 'all'; kind: ModerationKind | 'all'; minors: boolean };
export const DEFAULT_MODERATION_FILTERS: ModerationFilters = { state: 'pending', kind: 'all', minors: false };

export function parseModerationFilters(sp: Record<string, string | string[] | undefined>): ModerationFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) as string | undefined;
  const st = one('estado');
  const k = one('tipo');
  return {
    state: st === 'decided' || st === 'all' ? st : 'pending',
    kind: typeof k === 'string' && (MODERATION_KINDS as readonly string[]).includes(k) ? (k as ModerationKind) : 'all',
    minors: one('menores') === '1',
  };
}

export function filterModerationQueue<T extends QueueRow>(rows: T[], f: ModerationFilters): T[] {
  return rows.filter((r) =>
    (f.state === 'all' || (f.state === 'pending' ? isPending(r.status) : !isPending(r.status)))
    && (f.kind === 'all' || classifyReport(r.entity_type, r.reason) === f.kind)
    && (!f.minors || r.involves_minor));
}

/** Recuento por tipo de lo pendiente (para las pestañas de filtro). */
export function pendingByKind(rows: QueueRow[]): Record<ModerationKind, number> {
  const out = Object.fromEntries(MODERATION_KINDS.map((k) => [k, 0])) as Record<ModerationKind, number>;
  for (const r of rows) if (isPending(r.status)) out[classifyReport(r.entity_type, r.reason)]++;
  return out;
}

/** Categoría de caso de Trust & Safety al escalar una denuncia. */
export function caseCategoryFor(r: Pick<QueueRow, 'involves_minor' | 'entity_type' | 'reason'>): 'minor' | 'fraud' | 'payment' | 'organization' | 'messaging' | 'impersonation' | 'privacy' | 'other' {
  if (r.involves_minor || r.reason === 'child_safety') return 'minor';
  if (r.reason === 'payment_request') return 'payment';
  if (r.reason === 'impersonation') return 'impersonation';
  if (r.reason === 'privacy' || r.reason === 'unauthorized_document_use') return 'privacy';
  switch (classifyReport(r.entity_type, r.reason)) {
    case 'inappropriate_message': return 'messaging';
    case 'fraudulent_org': return 'organization';
    case 'fake_opportunity': case 'misleading_scholarship': case 'fake_profile': return 'fraud';
    default: return 'other';
  }
}

/** Prioridad del caso al escalar: menores siempre crítica. */
export function casePriorityFor(r: Pick<QueueRow, 'involves_minor' | 'reason' | 'priority' | 'same_entity_reports'>): Severity {
  return severityOf(r);
}

export const EVENT_LABEL: Record<string, string> = {
  created: 'Recibida', status: 'Estado', decision: 'Decisión', note: 'Nota', evidence: 'Evidencia', escalated: 'Escalada',
};

export function moderationErrorMessage(message: string): string {
  if (message.includes('admin_only')) return 'Necesitas el rol de Trust & Safety.';
  if (message.includes('decision_reason_required')) return 'Explica el motivo de la decisión (mínimo 10 caracteres).';
  if (message.includes('already_decided')) return 'Esta denuncia ya tiene una decisión.';
  if (message.includes('cannot_moderate_self')) return 'No puedes sancionarte a ti mismo.';
  if (message.includes('invalid_body')) return 'Escribe al menos 3 caracteres.';
  return 'No se ha podido completar.';
}
