/**
 * Motor de automatizaciones (Addendum §5). La ejecución vive en la base de datos (public.automation_run(), cada hora
 * con pg_cron); aquí está el espejo puro de sus reglas para la interfaz y las pruebas unitarias.
 * Si cambias una regla en SQL (supabase/migrations/20270103000100_automation_engine.sql), cámbiala también aquí.
 */

export type AutomationRule = 'deadline' | 'offer_recorded' | 'document_expiry' | 'passport_incomplete';

export const AUTOMATION_RULES: { key: AutomationRule; label: string; who: string; agencyToggle: boolean }[] = [
  { key: 'deadline', label: 'Plazos a 7 y 2 días', who: 'Atleta, familia con permiso y agentes asignados', agencyToggle: true },
  { key: 'offer_recorded', label: 'Oferta registrada', who: 'Atleta y agentes asignados; tarea de revisión para la agencia', agencyToggle: true },
  { key: 'document_expiry', label: 'Documento que caduca', who: 'Atleta y familia con permiso de documentos', agencyToggle: false },
  { key: 'passport_incomplete', label: 'Passport incompleto', who: 'Solo el atleta, una vez', agencyToggle: false },
];

export const RULE_LABEL: Record<string, string> = {
  all: 'Todas', ...Object.fromEntries(AUTOMATION_RULES.map((r) => [r.key, r.label])),
};

/** Días que avisan antes de un plazo. */
export const DEADLINE_DAYS = [7, 2] as const;
/** Días antes de la caducidad de un documento en que se pide la versión nueva. */
export const DOCUMENT_NOTICE_DAYS = 30;

const DAY = 864e5;
const utc = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);

/** Ventana de aviso de un plazo: «d7:2027-01-10», «d2:…» o null si hoy no toca. Cambiar la fecha abre otra ventana. */
export function deadlineWindow(today: string, deadline: string | null): string | null {
  if (!deadline) return null;
  const left = daysBetween(today, deadline);
  return (DEADLINE_DAYS as readonly number[]).includes(left) ? `d${left}:${deadline.slice(0, 10)}` : null;
}

/** Estado de caducidad de un documento: caducado (pasada la fecha), por caducar (≤ 30 días) o nada. */
export function documentExpiryState(today: string, expiresOn: string | null): 'expired' | 'expiring' | null {
  if (!expiresOn) return null;
  const left = daysBetween(today, expiresOn);
  if (left < 0) return 'expired';
  return left <= DOCUMENT_NOTICE_DAYS ? 'expiring' : null;
}

/** Clave de deduplicación: regla + objeto + ventana + destinatario (null = acción sin destinatario, p. ej. una tarea). */
export function dispatchKey(rule: string, objectId: string, window: string, recipient: string | null): string {
  return [rule, objectId, window, recipient ?? '-'].join('|');
}

export interface PassportEssentials {
  sport_id?: string | null;
  primary_position_id?: number | null;
  graduation_year?: number | null;
  current_team?: string | null;
  competitive_level?: string | null;
  highlight_video_url?: string | null;
  hasGrade: boolean;
  hasHighlight: boolean;
}

/** Lo esencial que falta del Passport (espejo de public.automation_passport_missing). */
export function passportMissing(p: PassportEssentials): string[] {
  return [
    !(p.sport_id && p.primary_position_id) && 'deporte y posición',
    !p.graduation_year && 'año de graduación',
    !(p.current_team && p.competitive_level) && 'equipo y nivel actual',
    !p.hasGrade && 'nota media',
    !(p.highlight_video_url || p.hasHighlight) && 'Highlight Reel',
  ].filter((x): x is string => Boolean(x));
}

/** ¿Toca el aviso de Passport incompleto? Entre el día 7 y el 30 tras el alta, si falta algo. */
export function passportNoticeDue(createdAt: string, now: string, missing: string[]): boolean {
  const age = (Date.parse(now) - Date.parse(createdAt)) / DAY;
  return missing.length > 0 && age >= 7 && age < 30;
}

export interface AutomationRunRow {
  id: number;
  rule: string;
  status: 'running' | 'ok' | 'error' | 'skipped';
  notices: number;
  tasks: number;
  flagged: number;
  error: string | null;
  started_at: string;
  finished_at: string | null;
}

/** Resumen para el panel de admins: última ejecución, totales de las últimas 24 h y errores. */
export function summarizeRuns(rows: AutomationRunRow[], now = new Date().toISOString()) {
  const since = Date.parse(now) - DAY;
  const recent = rows.filter((r) => Date.parse(r.started_at) >= since);
  const last = [...rows].sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null;
  return {
    lastRunAt: last?.started_at ?? null,
    notices24h: recent.reduce((s, r) => s + r.notices, 0),
    tasks24h: recent.reduce((s, r) => s + r.tasks, 0),
    flagged24h: recent.reduce((s, r) => s + r.flagged, 0),
    errors24h: recent.filter((r) => r.status === 'error').length,
    stale: !last || Date.parse(now) - Date.parse(last.started_at) > 3 * 3600e3,
  };
}
