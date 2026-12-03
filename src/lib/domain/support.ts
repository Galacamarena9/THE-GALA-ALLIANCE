/**
 * §9 Soporte: temas, prioridades, estados y orden de la cola. Lógica pura (sin BD) para probarla en unit.
 * La autorización vive en la base de datos (RLS + funciones support_case_*); esto solo ordena y filtra lo que ya se ve.
 */

/** Temas que la persona puede elegir al abrir un ticket (en este orden). */
export const SUPPORT_CATEGORIES = ['account', 'billing', 'verification', 'platform', 'onboarding', 'other'] as const;
/** Temas antiguos: siguen siendo válidos para los casos ya abiertos, pero no se ofrecen al abrir uno nuevo. */
export const LEGACY_SUPPORT_CATEGORIES = ['safety', 'bug', 'data'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number] | (typeof LEGACY_SUPPORT_CATEGORIES)[number];

export const SUPPORT_CATEGORY_LABEL: Record<SupportCategory, string> = {
  account: 'Mi cuenta',
  billing: 'Pagos y facturas',
  verification: 'Verificación',
  platform: 'Uso de la plataforma',
  onboarding: 'Ayuda para empezar (agencias)',
  other: 'Otro',
  safety: 'Seguridad',
  bug: 'Algo no funciona',
  data: 'Mis datos',
};

export const SUPPORT_PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];
/** Prioridades que puede elegir la persona: «urgente» lo decide el equipo (la BD lo rebaja a «alta»). */
export const USER_PRIORITIES = ['low', 'normal', 'high'] as const;
export const SUPPORT_PRIORITY_LABEL: Record<SupportPriority, string> = { urgent: 'Urgente', high: 'Alta', normal: 'Normal', low: 'Baja' };

export const SUPPORT_STATUSES = ['open', 'in_progress', 'waiting_user', 'resolved', 'closed'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
/** Cómo lo ve el equipo. */
export const SUPPORT_STATUS_LABEL: Record<SupportStatus, string> = {
  open: 'Abierto', in_progress: 'En curso', waiting_user: 'Esperando al usuario', resolved: 'Resuelto', closed: 'Cerrado',
};
/** Cómo lo ve la persona que abrió el ticket. */
export const SUPPORT_STATUS_USER_LABEL: Record<SupportStatus, string> = {
  open: 'Recibido', in_progress: 'En curso', waiting_user: 'Te hemos respondido', resolved: 'Resuelto', closed: 'Cerrado',
};
export const ACTIVE_STATUSES: readonly SupportStatus[] = ['open', 'in_progress', 'waiting_user'];

export const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

export type SupportFilters = {
  /** 'active' = abiertos, en curso y esperando; 'all' = todos; o un estado concreto. */
  status: 'active' | 'all' | SupportStatus;
  category: SupportCategory | 'all';
  priority: SupportPriority | 'all';
  escalated: boolean;
};
export const DEFAULT_SUPPORT_FILTERS: SupportFilters = { status: 'active', category: 'all', priority: 'all', escalated: false };

const ALL_CATEGORIES = [...SUPPORT_CATEGORIES, ...LEGACY_SUPPORT_CATEGORIES] as const;

/** Filtros desde la URL: cualquier valor desconocido vuelve al de por defecto (nunca rompe la pantalla). */
export function parseSupportFilters(sp: Record<string, string | string[] | undefined>): SupportFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) as string | undefined;
  const st = one('estado');
  const cat = one('tema');
  const pr = one('prioridad');
  return {
    status: st === 'all' || st === 'active' ? st : isOneOf(SUPPORT_STATUSES, st) ? st : 'active',
    category: isOneOf(ALL_CATEGORIES, cat) ? cat : 'all',
    priority: isOneOf(SUPPORT_PRIORITIES, pr) ? pr : 'all',
    escalated: one('escalados') === '1',
  };
}

export type SupportCaseRow = {
  id: string;
  subject: string;
  body: string;
  category: string;
  status: string;
  priority: string;
  escalated_at: string | null;
  created_at: string;
  updated_at: string;
};

export function filterSupportCases<T extends SupportCaseRow>(rows: T[], f: SupportFilters): T[] {
  return rows.filter((r) =>
    (f.status === 'all' || (f.status === 'active' ? (ACTIVE_STATUSES as readonly string[]).includes(r.status) : r.status === f.status))
    && (f.category === 'all' || r.category === f.category)
    && (f.priority === 'all' || r.priority === f.priority)
    && (!f.escalated || r.escalated_at !== null));
}

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
/** Lo que espera a Gala va antes que lo que espera a la persona; lo cerrado, al final. */
const STATUS_RANK: Record<string, number> = { open: 0, in_progress: 0, waiting_user: 1, resolved: 2, closed: 3 };

/**
 * Orden de la cola: primero lo que nos toca mover (no lo que espera respuesta de la persona), luego escalados,
 * prioridad y, a igualdad, lo más antiguo primero (nadie se queda al fondo para siempre).
 */
export function sortSupportQueue<T extends SupportCaseRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9)
    || Number(b.escalated_at !== null) - Number(a.escalated_at !== null)
    || (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9)
    || a.created_at.localeCompare(b.created_at));
}

/** Horas desde la última actividad (para «sin movimiento desde…»). */
export function hoursSince(iso: string, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 3_600_000));
}

/** Resumen para la cabecera de la cola (sobre los datos reales que llegan, nunca inventados). */
export function supportSummary(rows: SupportCaseRow[]) {
  const active = rows.filter((r) => (ACTIVE_STATUSES as readonly string[]).includes(r.status));
  return {
    active: active.length,
    waitingUs: active.filter((r) => r.status !== 'waiting_user').length,
    escalated: active.filter((r) => r.escalated_at !== null).length,
    urgent: active.filter((r) => r.priority === 'urgent' || r.priority === 'high').length,
  };
}

/** Convierte el error de la BD en un aviso claro (sin jerga). */
export function supportErrorMessage(message: string): string {
  if (message.includes('admin_only')) return 'No tienes el rol de soporte.';
  if (message.includes('reason_required')) return 'Explica el motivo (mínimo 10 caracteres).';
  if (message.includes('case_closed')) return 'Este caso está cerrado. Abre uno nuevo si lo necesitas.';
  if (message.includes('rate_limited')) return 'Has alcanzado el límite de hoy. Inténtalo mañana.';
  if (message.includes('not_found')) return 'No encontramos ese caso.';
  return 'No se ha podido completar.';
}

/**
 * Avisos de la pantalla Ayuda tras una acción. Viajan en la URL como código (nunca como texto libre: así nadie puede
 * fabricar un enlace que muestre un mensaje falso «del equipo de Gala»).
 */
export const SUPPORT_NOTICES = {
  sent: { ok: true, text: 'Recibido. Te responderemos aquí y te avisaremos.' },
  replied: { ok: true, text: 'Respuesta enviada.' },
  invalid: { ok: false, text: 'Revisa los campos.' },
  limit: { ok: false, text: 'Has alcanzado el límite de hoy. Inténtalo mañana.' },
  closed: { ok: false, text: 'Este caso está cerrado. Abre uno nuevo si lo necesitas.' },
  failed: { ok: false, text: 'No se ha podido enviar.' },
} as const;
export type SupportNotice = keyof typeof SUPPORT_NOTICES;
export function supportNoticeFor(code: unknown): (typeof SUPPORT_NOTICES)[SupportNotice] | null {
  return typeof code === 'string' && Object.hasOwn(SUPPORT_NOTICES, code) ? SUPPORT_NOTICES[code as SupportNotice] : null;
}
/** Código de aviso para un error de la base de datos al abrir o responder un ticket. */
export function supportNoticeCode(message: string): SupportNotice {
  if (message.includes('rate_limited')) return 'limit';
  if (message.includes('case_closed')) return 'closed';
  if (message.includes('invalid_body')) return 'invalid';
  return 'failed';
}
