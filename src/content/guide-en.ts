import type { GuideChapter, GuideSection } from './guide.ts';

/**
 * Centro de información en inglés (coaches de EE. UU. y familias que leen en inglés). Mismo contenido y mismas fuentes
 * que `guide.ts`, capítulo a capítulo: al cambiar un capítulo en castellano hay que cambiarlo aquí (una prueba compara
 * que existan los mismos capítulos y el mismo número de secciones, párrafos y viñetas).
 */
type ChapterText = Pick<GuideChapter, 'title' | 'audience' | 'summary'> & { sections: GuideSection[] };

export const SOURCE_LABEL_EN: Record<string, string> = {
  'NCAA · Estudiantes-atletas internacionales': 'NCAA · International student-athletes',
  'NCAA · Requisitos Division I': 'NCAA · Division I requirements',
  'NCAA · Division III': 'NCAA · Division III',
  'NCAA Eligibility Center (registro)': 'NCAA Eligibility Center (registration)',
  'NCAA · Límites de plantilla (2025)': 'NCAA · Roster limits (2025)',
  'NAIA · Estudiantes internacionales': 'NAIA · International students',
  'PlayNAIA (registro NAIA)': 'PlayNAIA (NAIA registration)',
  'U.S. Department of State · Visado de estudiante': 'U.S. Department of State · Student visa',
  'Pago oficial de la tasa SEVIS I-901': 'Official SEVIS I-901 fee payment',
  'EducationUSA (orientación oficial)': 'EducationUSA (official advising)',
};

export const GUIDE_EN: Record<string, ChapterText> = {
  'divisiones-y-becas': {
    title: 'Divisions and scholarship types',
    audience: 'Athletes and families',
    summary: 'NCAA D1, D2, D3, NAIA and JUCO: what each one offers and where athletic scholarships exist.',
    sections: [
      {
        heading: 'The associations',
        bullets: [
          'NCAA Division I: the highest athletic level, with the most resources.',
          'NCAA Division II: a competitive level balancing sport and studies; scholarships are usually partial.',
          "NCAA Division III: doesn't offer athletic scholarships, but does offer academic or need-based aid.",
          'NAIA: an association independent from the NCAA, with its own eligibility center and athletic scholarships.',
          'NJCAA (JUCO): two-year colleges; a common route before moving on to a four-year university.',
        ],
      },
      {
        heading: 'What has changed in Division I since 2025',
        paragraphs: [
          'After the House v. NCAA settlement, Division I schools that opt in no longer have scholarship limits per sport: roster limits apply instead. In practice, the number of possible scholarships grows, but so does the competition for every roster spot.',
          'Each university decides how many scholarships it gives and for how much. Always ask about the net cost and your roster spot, not just the scholarship percentage.',
        ],
      },
      {
        heading: 'Athletic scholarship ≠ zero cost',
        paragraphs: [
          'A “50% scholarship” can mean very different costs depending on tuition, housing, health insurance and travel. Always compare by annual net cost with the calculator.',
        ],
      },
    ],
  },
  'requisitos-academicos': {
    title: 'Academic requirements and eligibility',
    audience: 'Athletes and families',
    summary: 'What the eligibility center asks for and how your Spanish (or European) grades are assessed.',
    sections: [
      {
        heading: 'NCAA Division I and II',
        bullets: [
          'Register with the NCAA Eligibility Center, which certifies your academic eligibility and amateur status.',
          'Division I requires 16 core courses and a minimum 2.3 GPA in those courses.',
          'Since January 2023, the SAT and ACT are no longer an initial-eligibility requirement in Division I and II. Some universities may still ask for them for admission or academic scholarships.',
          'For students with an international-only education, the NCAA applies standards by country: check the section for your country.',
        ],
      },
      {
        heading: 'NCAA Division III',
        paragraphs: [
          'Each university sets its own admission requirements. Even so, international students must register with the Eligibility Center for athletic certification before competing.',
        ],
      },
      {
        heading: 'NAIA',
        paragraphs: [
          'Every athlete playing in the NAIA for the first time must register with its eligibility center (PlayNAIA). International students must also have their credentials evaluated through InCred.',
        ],
      },
      {
        heading: 'How the platform uses it',
        paragraphs: [
          'To calculate fit, we convert your grades to an approximate 4.0 scale. The official conversion is done by the eligibility center: use ours as guidance, not certification.',
        ],
      },
    ],
  },
  documentos: {
    title: "Documents you'll need",
    audience: 'Families',
    summary: 'The complete checklist, from the passport to translated official transcripts.',
    sections: [
      {
        heading: 'For the profile and contact with coaches',
        bullets: ['Highlight video (3-5 minutes, best plays first)', 'Season and club stats', 'Game or competition schedule', 'References from your current coach'],
      },
      {
        heading: 'For eligibility and admission',
        bullets: [
          'Valid passport',
          'Official secondary and high-school transcripts',
          'Translation of those transcripts when required',
          'Proof of graduation when you finish high school',
          'English certificate (TOEFL, IELTS, Duolingo English Test…) as each university requires',
        ],
      },
      {
        heading: 'For the visa',
        bullets: ['Form I-20 issued by the university', 'Proof of SEVIS I-901 fee payment', 'DS-160 confirmation', 'Financial documents consistent with what appears on the I-20'],
      },
    ],
  },
  'proceso-paso-a-paso': {
    title: 'The process, step by step',
    audience: 'Athletes and families',
    summary: 'What to do each school year: from early high school to your first day on campus.',
    sections: [
      { heading: '1. Explore (3+ years before)', paragraphs: ['Understand the divisions, set a realistic family budget and start looking after your grades: every high-school year counts.'] },
      { heading: '2. Build the profile (2 years before)', paragraphs: ['Record your highlight video, gather stats, prepare for the English test and register with the relevant eligibility center.'] },
      { heading: '3. Make contact (1 year before)', paragraphs: ['Make a list of 20-30 programs that fit you and write each coach a personal message with your video and details. Mass templates work poorly.'] },
      { heading: '4. Apply (final year)', paragraphs: ["Apply for academic admission at each university: an athletic scholarship doesn't replace it. Compare offers by net cost."] },
      { heading: '5. Commit and travel', paragraphs: ['After accepting an offer, the university issues the I-20. Pay the SEVIS fee, fill in the DS-160, attend the consular interview and complete the final eligibility certification.'] },
    ],
  },
  visado: {
    title: 'Student visa (F-1)',
    audience: 'Families',
    summary: 'From the I-20 to the consulate interview, in order.',
    sections: [
      {
        heading: 'The right order',
        bullets: [
          'The university (SEVP-certified) accepts your enrollment, registers you in SEVIS and sends you Form I-20.',
          'You pay the SEVIS I-901 fee on the official portal and keep the receipt.',
          'You fill in the DS-160 and pay the visa fee.',
          'You book an appointment and attend the interview at the embassy or consulate with the signed I-20.',
        ],
      },
      {
        heading: 'Important',
        paragraphs: [
          "Don't buy tickets until you have the visa. Check the current amounts on the official websites: they change.",
          "An F-1 visa limits your ability to work. Any brand deal (NIL) must be reviewed by your university's international office before you sign anything.",
        ],
      },
    ],
  },
  'coste-real': {
    title: 'The real cost (and how to compare offers)',
    audience: 'Families',
    summary: 'What goes into the annual cost and why you need to compare by net cost.',
    sections: [
      {
        heading: 'Annual cost items',
        bullets: ['Tuition and mandatory fees', 'Housing and meals', 'Health insurance', 'Books and supplies', 'Travel (round trip, holidays)', 'Visa, SEVIS fee and paperwork'],
      },
      {
        heading: 'Financial aid',
        bullets: ['Athletic scholarship', 'Academic or merit scholarship', 'Institutional aid', 'Other aid confirmed in writing'],
        paragraphs: ["Separate what's confirmed from what's estimated. Aid only counts when it's in writing in the offer."],
      },
      {
        heading: 'Use it on the platform',
        paragraphs: ['The scholarship calculator gives you three scenarios (cautious, expected and optimistic), the 4-year cost and a comparison of up to 5 offers.'],
      },
    ],
  },
  'elegir-universidad': {
    title: 'How to choose a university',
    audience: 'Athletes and families',
    summary: 'Beyond the rankings: your roster spot, major, coach and cost.',
    sections: [
      {
        heading: 'The questions that really matter',
        bullets: [
          'What role will I have on the team in my first year?',
          'Do they offer the major I want to study?',
          'How much will we really pay per year, over 4 years?',
          'How do they support international students (language, tutoring, visa)?',
          'Who is the coach and how long have they been with the program?',
        ],
      },
      {
        heading: 'Mix your list',
        paragraphs: ['Combine strong-fit, possible-fit and reach programs. The platform separates them that way on every opportunity.'],
      },
    ],
  },
  'lo-que-te-vas-a-encontrar': {
    title: 'What to expect',
    audience: 'Athletes',
    summary: 'The part nobody tells you: the first year, adapting and life on campus.',
    sections: [
      {
        heading: 'The first year',
        paragraphs: [
          "You'll join a team with its own hierarchy. It's normal to start with fewer minutes than you had at home: the first year is earned in practice, in class and in the coaching staff's trust.",
          'The pace is demanding: practice, weights, travel, classes and study. Organizing yourself matters as much as your athletic level.',
        ],
      },
      {
        heading: 'Adapting',
        paragraphs: [
          "Language, food, schedules and being far from home. The first months can be hard, and that doesn't mean you made the wrong choice. Lean on your international teammates, your academic advisor and the university's support staff.",
        ],
      },
      {
        heading: 'Going home is also an option',
        paragraphs: [
          "If after a year you decide to go home or transfer, it's a legitimate decision. What matters is making it with information and without pressure.",
        ],
      },
    ],
  },
  'nil-y-marcas': {
    title: 'Brands and NIL',
    audience: 'Athletes 18+ and brands',
    summary: 'What NIL is and why international athletes need a review first.',
    sections: [
      {
        heading: 'What it is',
        paragraphs: ['NIL (Name, Image and Likeness) covers deals in which an athlete is paid for the use of their name, image or content: brand ambassador, social posts, events…'],
      },
      {
        heading: 'At The Gala Alliance',
        bullets: [
          'Brand offers are only for athletes aged 18 and over.',
          'Each offer states deliverables, compensation and usage rights.',
          "The platform doesn't sign contracts or handle payments: it connects and provides transparency.",
          "If you study or will study in the US on an F-1 visa, check with your university's international office and compliance team before accepting any deal.",
        ],
      },
    ],
  },
};

/** Capítulo en el idioma pedido (si faltara la versión inglesa, se queda en castellano). */
export function localizeChapter(c: GuideChapter, locale: 'es' | 'en'): GuideChapter {
  const en = locale === 'en' ? GUIDE_EN[c.slug] : undefined;
  if (!en) return c;
  return { ...c, ...en, sources: c.sources.map((s) => ({ ...s, label: SOURCE_LABEL_EN[s.label] ?? s.label })) };
}
