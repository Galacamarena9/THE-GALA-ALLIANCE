/**
 * «Empieza aquí»: primeros pasos de la agencia y del coach o la universidad (spec TGA A.1, D.1, Addendum §4).
 * Lógica pura: cada paso está HECHO según datos reales (los cuenta la capa de datos con la sesión del usuario,
 * bajo RLS); aquí nunca hay casillas manuales. Los textos son claves en castellano (se traducen con tx()).
 */
export type ChecklistKind = 'agency' | 'recruit';
export type OrgVerification = 'unverified' | 'submitted' | 'verified' | 'rejected';

export interface ChecklistStep {
  key: string;
  title: string;
  why: string;
  /** Pantalla exacta donde se hace el paso (ruta interna). */
  href: string;
  required: boolean;
  done: boolean;
  /** Estado intermedio que conviene enseñar (p. ej. «En revisión»). */
  status?: string;
}

export interface AgencyFacts {
  org: { name: string; country: string | null; website: string | null; verification: OrgVerification } | null;
  /** Miembros de la agencia (incluido quien mira) e invitaciones al equipo creadas. */
  members: number; invitations: number;
  /** Atletas en cartera: representaciones (cualquier estado) + invitaciones de la importación. */
  athletes: number;
  /** Procesos (recruiting_cases) de la agencia. */
  cases: number;
  /** Categorías de avisos que la persona ha guardado alguna vez. */
  notificationPrefs: number;
  /** Plan contratado (no la prueba gratuita). */
  subscribed: boolean;
}

export interface RecruitFacts {
  org: { website: string | null; verification: OrgVerification } | null;
  programs: number; needs: number; savedSearches: number;
  members: number; invitations: number;
  /** Atletas ya en una shortlist o en la lista de candidatos de la organización. */
  candidates: number;
  /** Oportunidades publicadas o enviadas a revisión. */
  opportunities: number;
}

const filled = (v: string | null | undefined) => !!v && v.trim().length > 0;
const sent = (v: OrgVerification | undefined) => v === 'submitted' || v === 'verified';

export const VERIFICATION_STEP_STATUS: Record<OrgVerification, string | undefined> = {
  unverified: undefined,
  submitted: 'En revisión',
  verified: 'Verificada',
  rejected: 'Rechazada: revisa los datos y vuelve a enviarla',
};

export function agencySteps(f: AgencyFacts): ChecklistStep[] {
  const o = f.org;
  return [
    { key: 'profile', title: 'Completa el perfil de la agencia', why: 'Nombre oficial, país y web: es lo primero que ven atletas y coaches.', href: '/app/organization', required: true,
      done: !!o && (o.name ?? '').trim().length >= 2 && filled(o.country) && filled(o.website) },
    { key: 'verification', title: 'Envía la verificación de la agencia', why: 'Sin verificar, los atletas no ven tus propuestas.', href: '/app/organization', required: true,
      done: sent(o?.verification), status: o ? VERIFICATION_STEP_STATUS[o.verification] : undefined },
    { key: 'team', title: 'Invita a tu equipo', why: 'Cada persona con su rol y sus permisos, sin compartir contraseñas.', href: '/app/organization#equipo', required: false,
      done: f.members > 1 || f.invitations > 0 },
    { key: 'import', title: 'Importa a tus atletas', why: 'Sube tu lista en CSV: cada atleta recibe una invitación y decide si acepta.', href: '/app/portfolio#importar', required: true,
      done: f.athletes > 0 },
    { key: 'process', title: 'Abre tu primer proceso', why: 'Un atleta con una universidad: fases, tareas y fechas en un solo sitio.', href: '/app/pipeline#nuevo-proceso', required: true,
      done: f.cases > 0 },
    { key: 'alerts', title: 'Elige qué avisos recibir', why: 'Decide qué te llega: mensajes, plazos y candidaturas.', href: '/app/notifications#avisos', required: false,
      done: f.notificationPrefs > 0 },
    { key: 'plan', title: 'Elige tu plan', why: 'Al acabar la prueba conservas todo; el plan te deja seguir añadiendo atletas y equipo.', href: '/app/billing', required: false,
      done: f.subscribed },
  ];
}

export function recruitSteps(f: RecruitFacts): ChecklistStep[] {
  const o = f.org;
  return [
    { key: 'organization', title: 'Organización y dominio oficial', why: 'La web oficial confirma que el correo de tu equipo es de la institución.', href: '/app/organization', required: true,
      done: !!o && filled(o.website) },
    { key: 'verification', title: 'Envía la verificación', why: 'Hasta entonces no puedes buscar ni contactar atletas.', href: '/app/organization', required: true,
      done: sent(o?.verification), status: o ? VERIFICATION_STEP_STATUS[o.verification] : undefined },
    { key: 'program', title: 'Crea tu deporte y programa', why: 'Por ejemplo, Women’s Basketball: ordena necesidades, listas y permisos.', href: '/app/organization#programas', required: true,
      done: f.programs > 0 },
    { key: 'needs', title: 'Define qué perfiles necesitas', why: 'Posición, promoción y requisitos. Gala te enseña quién encaja, sin publicarlo.', href: '/app/recruit/needs', required: true,
      done: f.needs > 0 },
    { key: 'search', title: 'Guarda tus preferencias de búsqueda', why: 'Guarda los filtros que más usas y lánzalos con un clic.', href: '/app/recruit/discover', required: false,
      done: f.savedSearches > 0 },
    { key: 'team', title: 'Invita a tus colegas', why: 'Notas, tareas y asignaciones compartidas con tu staff.', href: '/app/organization#equipo', required: false,
      done: f.members > 1 || f.invitations > 0 },
    { key: 'first_list', title: 'Haz tu primera lista de candidatos', why: 'Busca atletas y añade a una shortlist a quienes quieras seguir.', href: '/app/recruit/discover', required: true,
      done: f.candidates > 0 },
    { key: 'opportunity', title: 'Publica tu primera oportunidad', why: 'Beca, plaza o trial: los atletas que encajan se presentan.', href: '/app/opportunities/new', required: false,
      done: f.opportunities > 0 },
  ];
}

export interface ChecklistSummary {
  done: number; total: number;
  requiredDone: number; requiredTotal: number;
  /** Todos los obligatorios hechos: la organización está activada. */
  activated: boolean;
  /** Todos los pasos hechos (también los opcionales). */
  complete: boolean;
  /** Siguiente paso pendiente: primero los obligatorios, en orden. */
  next: ChecklistStep | null;
}

export function summarize(steps: ChecklistStep[]): ChecklistSummary {
  const req = steps.filter((s) => s.required);
  const done = steps.filter((s) => s.done).length;
  const requiredDone = req.filter((s) => s.done).length;
  return {
    done, total: steps.length, requiredDone, requiredTotal: req.length,
    activated: requiredDone === req.length, complete: done === steps.length,
    next: steps.find((s) => s.required && !s.done) ?? steps.find((s) => !s.done) ?? null,
  };
}

export interface ChecklistState { hiddenAt: string | null; completedAt: string | null; loggedSteps: string[] }
export const EMPTY_STATE: ChecklistState = { hiddenAt: null, completedAt: null, loggedSteps: [] };

/** Días que se ve el «Todo listo» tras completar la lista (después desaparece sola). */
export const DONE_VISIBLE_DAYS = 7;

/**
 * Qué se enseña en el inicio:
 * - list: la lista (pasos pendientes);
 * - hidden: la persona la ocultó sin terminarla → solo un botón para volver a mostrarla (reanudable);
 * - done: todo hecho → un «Todo listo» breve que se puede ocultar;
 * - gone: nada.
 */
export function checklistMode(s: ChecklistSummary, st: ChecklistState, now: Date = new Date()): 'list' | 'hidden' | 'done' | 'gone' {
  if (s.complete) {
    if (st.hiddenAt) return 'gone';
    if (st.completedAt && now.getTime() - Date.parse(st.completedAt) > DONE_VISIBLE_DAYS * 86_400_000) return 'gone';
    return 'done';
  }
  return st.hiddenAt ? 'hidden' : 'list';
}

/** Clave de idempotencia de cada evento (≤ 80 caracteres, única por usuario en product_events). */
export const stepEventKey = (kind: ChecklistKind, key: string) => `onb:${kind}:${key}`;
export const completedEventKey = (kind: ChecklistKind) => `onb:${kind}:completed`;

/**
 * Qué medir ahora: pasos hechos que aún no se habían registrado y si la activación (todos los obligatorios)
 * acaba de ocurrir. Un paso que vuelve a estar pendiente no se registra dos veces.
 */
export function progressDelta(steps: ChecklistStep[], st: ChecklistState) {
  const logged = new Set(st.loggedSteps);
  const newSteps = steps.filter((s) => s.done && !logged.has(s.key)).map((s) => s.key);
  const activatedNow = summarize(steps).activated && !st.completedAt;
  return { newSteps, activatedNow, loggedSteps: [...new Set([...st.loggedSteps, ...newSteps])].sort() };
}

/** Todos los textos que la lista puede enseñar (para la prueba de traducción). */
export function checklistTexts(): string[] {
  const empty = { members: 0, invitations: 0 };
  const a = agencySteps({ org: null, ...empty, athletes: 0, cases: 0, notificationPrefs: 0, subscribed: false });
  const r = recruitSteps({ org: null, ...empty, programs: 0, needs: 0, savedSearches: 0, candidates: 0, opportunities: 0 });
  return [...new Set([...a, ...r].flatMap((s) => [s.title, s.why]).concat(Object.values(VERIFICATION_STEP_STATUS).filter((x): x is string => !!x)))];
}
