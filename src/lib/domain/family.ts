/** Siguiente mejor acción de la familia. Pura y determinista: el orden refleja seguridad → plazos → decisiones. */
export type ApprovalKind = 'contact' | 'document' | 'participation';
export interface FamilyApproval {
  kind: ApprovalKind; athleteName: string; what: string; href: string;
  /** Para decidir desde la bandeja: id de la inscripción o matrícula (solo participaciones). */
  ref?: { type: 'registration' | 'enrollment'; id: string; opportunity?: string };
}

/** Orden de la bandeja de Aprobaciones: contacto con el menor → documentos → participación (seguridad primero). */
export const APPROVAL_ORDER: ApprovalKind[] = ['contact', 'document', 'participation'];
export const APPROVAL_LABEL: Record<ApprovalKind, string> = { contact: 'Contacto', document: 'Documentos', participation: 'Participación' };
export function sortApprovals<T extends Pick<FamilyApproval, 'kind' | 'athleteName'>>(items: T[]): T[] {
  return [...items].sort((a, b) => APPROVAL_ORDER.indexOf(a.kind) - APPROVAL_ORDER.indexOf(b.kind) || a.athleteName.localeCompare(b.athleteName, 'es'));
}
export interface FamilyDeadline { date: string; label: string; athleteName: string; kind: 'official' | 'personal' | 'recommended'; href: string }
export interface FamilyOffer { athleteName: string; org: string; deadline: string | null; href: string }

export interface FamilyInput {
  today: string; // YYYY-MM-DD
  approvals: FamilyApproval[];
  deadlines: FamilyDeadline[];
  offers: FamilyOffer[];
  incompleteCosts: number;
  missingDocuments: number;
  hasAthlete: boolean;
}

export interface FamilyAction { title: string; why: string; href: string; urgent: boolean }

const APPROVAL_TITLE: Record<ApprovalKind, string> = {
  contact: 'Revisa una solicitud de contacto',
  document: 'Revisa una solicitud de documentos',
  participation: 'Revisa una inscripción que necesita tu aprobación',
};

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/**
 * `tx` traduce las piezas fijas (por defecto, castellano tal cual); los nombres, títulos y fechas no se tocan.
 * `locale` decide cómo se dice «en N días».
 */
export function familyNextAction(i: FamilyInput, tx: (s: string) => string = (s) => s, locale: 'es' | 'en' = 'es'): FamilyAction {
  const when = (d: number) => (d === 0 ? tx('hoy') : d === 1 ? tx('mañana') : locale === 'en' ? `in ${d} days` : `en ${d} días`);
  if (!i.hasAthlete) {
    return { title: tx('Vincula a tu hijo o hija'), why: tx('Cuando acepte la invitación con su propia cuenta, verás aquí su proceso.'), href: '/app/family#vincular', urgent: false };
  }
  const approval = [...i.approvals].sort((a, b) => APPROVAL_ORDER.indexOf(a.kind) - APPROVAL_ORDER.indexOf(b.kind))[0];
  if (approval) {
    return { title: tx(APPROVAL_TITLE[approval.kind]), why: `${approval.athleteName} · ${approval.what}. ${tx('Nada se comparte ni se confirma sin tu decisión.')}`, href: approval.href, urgent: true };
  }
  const soonOffer = i.offers.filter((o) => o.deadline && daysBetween(i.today, o.deadline) >= 0 && daysBetween(i.today, o.deadline) <= 7)
    .sort((a, b) => a.deadline!.localeCompare(b.deadline!))[0];
  if (soonOffer) {
    const d = daysBetween(i.today, soonOffer.deadline!);
    return { title: `${tx('Decidid sobre la oferta de')} ${soonOffer.org}`, why: `${soonOffer.athleteName} · ${tx('vence')} ${when(d)}. ${tx('La decisión es vuestra.')}`, href: soonOffer.href, urgent: true };
  }
  const soon = i.deadlines.filter((d) => daysBetween(i.today, d.date) >= 0 && daysBetween(i.today, d.date) <= 7)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'official' ? -1 : 1))[0];
  if (soon) {
    const d = daysBetween(i.today, soon.date);
    return { title: soon.label, why: `${soon.athleteName} · ${soon.kind === 'official' ? tx('plazo oficial') : soon.kind === 'personal' ? tx('fecha vuestra') : tx('fecha recomendada')} ${when(d)}.`, href: soon.href, urgent: soon.kind === 'official' };
  }
  if (i.offers.length && i.incompleteCosts) {
    return { title: tx('Completad el coste real de las ofertas'), why: `${i.incompleteCosts} ${tx('opción(es) con datos de coste incompletos. Mejor saber qué falta que comparar cifras a medias.')}`, href: '/app/family/costs', urgent: false };
  }
  if (i.missingDocuments) {
    return { title: tx('Faltan documentos por subir'), why: `${i.missingDocuments} ${tx('documento(s) del checklist sin archivo.')}`, href: '/app/documents', urgent: false };
  }
  return { title: tx('Estáis al día'), why: tx('No hay nada pendiente de la familia esta semana.'), href: '/app/family/costs', urgent: false };
}

/**
 * GUARDIAN ACCESS REVIEW al cumplir 18 (espejo de family_link_lapsed en la base de datos, que es quien decide).
 * none = no aplica · due = el atleta debe confirmar antes de `dueDate` · lapsed = acceso suspendido hasta que confirme.
 */
export function guardianReview(i: { dob: string | null; today: string; minorLink: boolean; lastReviewed: string | null; windowDays?: number }):
  { state: 'none' | 'due' | 'lapsed'; dueDate: string | null } {
  if (!i.dob || !i.minorLink) return { state: 'none', dueDate: null };
  const [y, m, d] = i.dob.split('-').map(Number);
  const adult = new Date(Date.UTC(y + 18, m - 1, d)).toISOString().slice(0, 10);
  if (i.today < adult) return { state: 'none', dueDate: null };
  if (i.lastReviewed && i.lastReviewed.slice(0, 10) >= adult) return { state: 'none', dueDate: null };
  const due = new Date(Date.parse(`${adult}T00:00:00Z`) + (i.windowDays ?? 30) * 86_400_000).toISOString().slice(0, 10);
  return { state: i.today > due ? 'lapsed' : 'due', dueDate: due };
}
