import { CASE_PHASES, CASE_STAGES } from '../lib/domain/agency-cases.ts';
import { DOC_CHECKLIST } from './documents.ts';

/**
 * Lead magnet del embudo de agencias: «Guía para agencias: llevar talento europeo a la NCAA en 5 fases».
 * SOLO contenido propio del repo: las 5 fases de CASE_PHASES (y sus pasos de CASE_STAGES), la ventana de contacto NCAA tal
 * como la aplica el código (src/lib/domain/ncaa.ts), la checklist de documentos (src/content/documents.ts) y los capítulos de
 * la guía pública (/guia). Sin cifras de mercado ni promesas. Lo normativo enlaza la fuente oficial que ya usa el repo o
 * queda marcado «pendiente de revisar».
 */

export interface AgencyGuideSource { label: string; url: string }
export interface AgencyGuidePhase {
  id: string; title: string; hint: string; steps: string[];
  doing: string[]; prepare: string[]; guideLinks: { label: string; href: string }[]; sources: AgencyGuideSource[];
}

// Fuentes oficiales tal como figuran en src/content/guide.ts y src/lib/domain/roadmap.ts.
const NCAA_INTL: AgencyGuideSource = { label: 'NCAA · Estudiantes-atletas internacionales', url: 'https://www.ncaa.org/eligibility-center/initial-eligibility-requirements/international-student-athletes/' };
const NCAA_D1: AgencyGuideSource = { label: 'NCAA · Requisitos Division I', url: 'https://www.ncaa.org/eligibility-center/initial-eligibility-requirements/division-i/' };
const NCAA_EC: AgencyGuideSource = { label: 'NCAA Eligibility Center (registro)', url: 'https://www.eligibilitycenter.org' };
const NCAA_ROSTER: AgencyGuideSource = { label: 'NCAA · Límites de plantilla (2025)', url: 'https://www.ncaa.org/news/2025/6/23/media-center-di-board-of-directors-formally-adopts-changes-to-roster-limits.aspx' };
const STATE_VISA: AgencyGuideSource = { label: 'U.S. Department of State · Visado de estudiante', url: 'https://travel.state.gov/content/travel/en/us-visas/study/student-visa.html' };
const SEVIS_FEE: AgencyGuideSource = { label: 'Pago oficial de la tasa SEVIS I-901', url: 'https://fmjfee.com/i901fee/index.html' };
const EDUCATIONUSA: AgencyGuideSource = { label: 'EducationUSA (orientación oficial)', url: 'https://educationusa.state.gov/' };

const stageLabel = (id: string) => CASE_STAGES.find((s) => s.id === id)?.label ?? id;

const EXTRA: Record<string, Omit<AgencyGuidePhase, 'id' | 'title' | 'hint' | 'steps'>> = {
  introduction: {
    doing: [
      'Antes de escribir a nadie, el atleta (y su familia, si es menor) da el visto bueno a cada programa: es el paso «Aprobado para contactar».',
      'Comprueba la ventana de contacto NCAA de cada universidad según su división y el año de graduación del atleta.',
      'Escribe a cada coach un mensaje personal con el vídeo y los datos del atleta: las plantillas masivas funcionan mal.',
    ],
    prepare: ['Vídeo de highlights (3-5 minutos, lo mejor al principio)', 'Estadísticas de la temporada y del club', 'Calendario de partidos o competiciones', 'Referencias de tu entrenador actual'],
    guideLinks: [{ label: 'Divisiones y tipos de beca', href: '/guia/divisiones-y-becas' }, { label: 'Cómo elegir universidad', href: '/guia/elegir-universidad' }],
    sources: [NCAA_ROSTER],
  },
  evaluation: {
    doing: [
      'Mantén la conversación con el programa y registra cada respuesta en el proceso.',
      'Revisa la admisión académica y la elegibilidad: la beca deportiva no sustituye a la admisión.',
      'Registra al atleta en el centro de elegibilidad que corresponda.',
    ],
    prepare: ['Certificados oficiales de notas de secundaria y bachillerato', 'Traducción de esos certificados cuando se exija', 'Certificado de inglés (TOEFL, IELTS, Duolingo English Test…) según pida cada universidad'],
    guideLinks: [{ label: 'Requisitos académicos y elegibilidad', href: '/guia/requisitos-academicos' }],
    sources: [NCAA_D1, NCAA_INTL, NCAA_EC],
  },
  visit: {
    doing: [
      'Coordina la revisión del vídeo, las llamadas y, si la hay, la visita o la prueba.',
      'Con menores, la familia ve y aprueba cada paso antes que nadie.',
    ],
    prepare: ['Pasaporte en vigor', 'Calendario de partidos o competiciones'],
    guideLinks: [{ label: 'Lo que te vas a encontrar', href: '/guia/lo-que-te-vas-a-encontrar' }],
    sources: [EDUCATIONUSA],
  },
  offer: {
    doing: [
      'Compara cada oferta por coste neto anual, no por el porcentaje de beca.',
      'Separa lo confirmado de lo estimado: una ayuda solo cuenta cuando está por escrito en la oferta.',
    ],
    prepare: ['Matrícula y tasas obligatorias', 'Alojamiento y comidas', 'Seguro médico', 'Viajes (ida y vuelta, vacaciones)', 'Visado, tasa SEVIS y trámites'],
    guideLinks: [{ label: 'El coste real (y cómo comparar ofertas)', href: '/guia/coste-real' }],
    sources: [EDUCATIONUSA],
  },
  placed: {
    doing: [
      'Tras aceptar una oferta, la universidad emite el I-20. Después: tasa SEVIS, DS-160 y entrevista consular.',
      'No compres billetes hasta tener el visado. Comprueba los importes vigentes en las webs oficiales: cambian.',
      'Cualquier acuerdo con marcas (NIL) debe revisarlo antes la oficina internacional de la universidad.',
    ],
    prepare: ['Formulario I-20 emitido por la universidad', 'Justificante de pago de la tasa SEVIS I-901', 'Confirmación del formulario DS-160', 'Documentación económica coherente con la que figura en el I-20'],
    guideLinks: [{ label: 'Visado de estudiante (F-1)', href: '/guia/visado' }],
    sources: [STATE_VISA, SEVIS_FEE],
  },
};

export const AGENCY_GUIDE_TITLE = 'Guía para agencias: llevar talento europeo a la NCAA en 5 fases';
export const AGENCY_GUIDE_INTRO = 'Las 5 fases con las que The Gala Alliance organiza cada proceso de un atleta con una universidad, qué hacer en cada una y qué documentos preparar. No sustituye al asesoramiento de la universidad ni de los centros de elegibilidad: la decisión es siempre suya.';
export const AGENCY_GUIDE_REVIEWED = '2026-11';

export const AGENCY_GUIDE_PHASES: AgencyGuidePhase[] = CASE_PHASES.map((p) => ({
  id: p.id, title: p.label, hint: p.hint, steps: p.stages.map(stageLabel), ...EXTRA[p.id],
}));

/** Ventana de contacto NCAA tal como la aplica la plataforma (espejo de src/lib/domain/ncaa.ts). */
export const NCAA_WINDOW_RULES = [
  'NCAA Division I: primer contacto de reclutamiento a partir del 15 de junio al acabar el 2.º curso de secundaria (en béisbol, el 1 de agosto; en sóftbol, el 1 de septiembre al empezar el 3.º curso; en lacrosse, el 1 de septiembre).',
  'NCAA Division II: a partir del 15 de junio al acabar el 2.º curso de secundaria.',
  'NCAA Division III, NAIA y NJCAA: la plataforma no aplica límite al contacto electrónico.',
  'Una universidad sin división declarada se trata como Division I, la regla más restrictiva.',
];
/** El código no enlaza aún la fuente oficial de esta regla: se muestra marcada para revisar. */
export const NCAA_WINDOW_REVIEW_NOTE = 'Pendiente de revisar con la fuente oficial de la NCAA (calendario de reclutamiento de cada deporte) antes de publicar esta guía como definitiva.';

/** Checklist de documentos (src/content/documents.ts), en orden de cuándo conviene tenerlos. */
export const AGENCY_DOC_CHECKLIST = DOC_CHECKLIST.map((d) => ({ title: d.title, when: d.when, why: d.why }));

export const AGENCY_GUIDE_PRINCIPLES = [
  'Nada sin el consentimiento del atleta; con menores, nada sin su familia.',
  'Nunca prometas admisión, beca ni elegibilidad: lo deciden la universidad y los centros de elegibilidad.',
  'Compara por coste neto y deja por escrito lo confirmado.',
];

/** Todos los textos de la guía (para comprobar que tienen traducción). */
export function agencyGuideStrings(): string[] {
  return [
    AGENCY_GUIDE_TITLE, AGENCY_GUIDE_INTRO, NCAA_WINDOW_REVIEW_NOTE, ...NCAA_WINDOW_RULES, ...AGENCY_GUIDE_PRINCIPLES,
    ...AGENCY_GUIDE_PHASES.flatMap((p) => [p.title, p.hint, ...p.steps, ...p.doing, ...p.prepare, ...p.guideLinks.map((l) => l.label), ...p.sources.map((s) => s.label)]),
    ...AGENCY_DOC_CHECKLIST.flatMap((d) => [d.title, d.when, d.why]),
  ];
}
