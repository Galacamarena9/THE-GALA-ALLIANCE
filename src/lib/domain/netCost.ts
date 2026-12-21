/**
 * Simulador financiero de recruiting (puro y testeable).
 * - Nunca inventa importes: lo que no se introduce cuenta como "desconocido", no como 0.
 * - Separa ayuda confirmada (por escrito) de estimada, y el coste publicado por la universidad de la estimación propia.
 * - Escenarios: prudente (solo confirmada, costes +10 %), esperado (confirmada + mitad de la estimada),
 *   optimista (toda la estimada). Proyección año a año con la subida anual de costes.
 */
export interface CostInputs {
  tuition: number | null;
  fees: number | null;
  housing: number | null;
  meals: number | null;
  insurance: number | null;
  books: number | null;
  travel: number | null;
  visa: number | null;
  other: number | null;
}
export interface AidInputs {
  athleticConfirmed: number | null;
  academicConfirmed: number | null;
  otherConfirmed: number | null;
  estimated: number | null;
}

/** De dónde sale cada importe: lo publica la universidad, viene en la oferta por escrito o es una estimación propia. */
export type CostSource = 'published' | 'offer' | 'estimate';
export const COST_SOURCES: CostSource[] = ['published', 'offer', 'estimate'];

/** Tipo de opción. Las claves coinciden con las rutas del Passport (PATHWAY_LABEL). */
export type Division = 'ncaa_d1' | 'ncaa_d2' | 'ncaa_d3' | 'naia' | 'njcaa' | 'other';
export const DIVISIONS: Division[] = ['ncaa_d1', 'ncaa_d2', 'ncaa_d3', 'naia', 'njcaa', 'other'];

export interface Offer {
  id: string;
  name: string;
  costs: CostInputs;
  aid: AidInputs;
  years: number;
  annualIncreasePct: number;
  division?: Division | null;
  /** Curso académico al que corresponden los importes, p. ej. "2027-28". */
  academicYear?: string;
  /** Enlace a la página oficial de costes (solo http/https). */
  sourceUrl?: string;
  /** Origen de cada partida de coste. Sin origen = sin etiquetar. */
  sources?: Partial<Record<keyof CostInputs, CostSource>>;
}

const sum = (xs: (number | null)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0);
const clamp = (n: number) => Math.max(0, Math.round(n));

export interface YearRow {
  year: number;
  gross: number;
  conservative: number;
  expected: number;
  optimistic: number;
}

/** Lo que paga la familia cada año en los tres escenarios (las ayudas se mantienen; los costes suben cada año). */
export function projectYears(o: Offer): YearRow[] {
  const gross = sum(Object.values(o.costs));
  const confirmed = sum([o.aid.athleticConfirmed, o.aid.academicConfirmed, o.aid.otherConfirmed]);
  const estimated = o.aid.estimated ?? 0;
  const years = Math.max(1, Math.min(5, Math.round(o.years) || 1));
  return Array.from({ length: years }, (_, y) => {
    const factor = Math.pow(1 + o.annualIncreasePct / 100, y);
    return {
      year: y + 1,
      gross: clamp(gross * factor),
      conservative: clamp(gross * 1.1 * factor - confirmed),
      expected: clamp(gross * factor - confirmed - estimated / 2),
      optimistic: clamp(gross * factor - confirmed - estimated),
    };
  });
}

export function computeNetCost(o: Offer) {
  const unknownCosts = (Object.keys(o.costs) as (keyof CostInputs)[]).filter((k) => o.costs[k] == null);
  const gross = sum(Object.values(o.costs));
  const confirmed = sum([o.aid.athleticConfirmed, o.aid.academicConfirmed, o.aid.otherConfirmed]);
  const estimated = o.aid.estimated ?? 0;
  const rows = projectYears(o);
  const total = (k: 'conservative' | 'expected' | 'optimistic') => rows.reduce((s, r) => s + r[k], 0);
  const familyFirstYear = clamp(gross - confirmed - estimated / 2);

  return {
    gross,
    confirmed,
    estimated,
    unknownCosts,
    rows,
    familyFirstYear,
    perSemester: Math.round(familyFirstYear / 2),
    monthly: Math.round(familyFirstYear / 12),
    conservative: { firstYear: rows[0].conservative, total: total('conservative') },
    expected: { firstYear: rows[0].expected, total: total('expected') },
    optimistic: { firstYear: rows[0].optimistic, total: total('optimistic') },
  };
}
export type NetCostResult = ReturnType<typeof computeNetCost>;

/**
 * Índices de las opciones «más económicas» del comparador. Solo compiten las completas (con coste y sin partidas
 * que falten: una opción incompleta parecería barata solo por faltarle datos) y hace falta al menos dos.
 */
export function cheapestComplete(results: NetCostResult[]): number[] {
  const complete = results.map((r, i) => ({ r, i })).filter(({ r }) => r.gross > 0 && r.unknownCosts.length === 0);
  if (complete.length < 2) return [];
  const min = Math.min(...complete.map(({ r }) => r.expected.total));
  return complete.filter(({ r }) => r.expected.total === min).map(({ i }) => i);
}

/** Quién paga el primer año en el escenario esperado. Las partes suman el coste bruto (las ayudas no pasan del coste). */
export function firstYearSplit(o: Offer) {
  const gross = sum(Object.values(o.costs));
  const confirmed = Math.min(gross, sum([o.aid.athleticConfirmed, o.aid.academicConfirmed, o.aid.otherConfirmed]));
  const estimated = Math.min(gross - confirmed, Math.round((o.aid.estimated ?? 0) / 2));
  return { gross, family: Math.max(0, gross - confirmed - estimated), confirmed, estimated };
}

/** Qué parte del coste introducido está documentada (publicada o en la oferta) y qué parte es estimación o no tiene origen. */
export function sourceCoverage(o: Offer) {
  const by = { published: 0, offer: 0, estimate: 0, unlabeled: 0 };
  for (const k of Object.keys(o.costs) as (keyof CostInputs)[]) {
    const v = o.costs[k];
    if (v == null || v === 0) continue;
    const s = o.sources?.[k];
    by[s ?? 'unlabeled'] += v;
  }
  const gross = by.published + by.offer + by.estimate + by.unlabeled;
  return { ...by, gross, documentedShare: gross > 0 ? Math.round(((by.published + by.offer) / gross) * 100) : 0 };
}

/** Avisos del simulador. Textos en castellano: la interfaz los traduce con tx(). */
export const OFFER_CHECK_TEXT = {
  d3Athletic: 'En NCAA División III no hay becas deportivas: comprueba si esa ayuda es académica o de otro tipo.',
  njcaaYears: 'Un junior college (NJCAA) dura 2 años: después hay que pasar a otra universidad, con su propio coste.',
  aidOverCost: 'Las ayudas superan el coste introducido: revisa los importes o añade las partidas que faltan.',
  onlyEstimated: 'Toda la ayuda es estimada: hasta que llegue por escrito, cuenta con el escenario prudente.',
  mostlyEstimate: 'Más de la mitad del coste es estimación propia: pide a la universidad su coste oficial de asistencia (cost of attendance).',
} as const;
export type OfferCheck = { tone: 'warn' | 'info'; key: keyof typeof OFFER_CHECK_TEXT };

export function offerChecks(o: Offer): OfferCheck[] {
  const out: OfferCheck[] = [];
  const gross = sum(Object.values(o.costs));
  const confirmed = sum([o.aid.athleticConfirmed, o.aid.academicConfirmed, o.aid.otherConfirmed]);
  const estimated = o.aid.estimated ?? 0;
  if (o.division === 'ncaa_d3' && (o.aid.athleticConfirmed ?? 0) > 0) out.push({ tone: 'warn', key: 'd3Athletic' });
  if (o.division === 'njcaa' && o.years > 2) out.push({ tone: 'info', key: 'njcaaYears' });
  if (gross > 0 && confirmed + estimated > gross) out.push({ tone: 'warn', key: 'aidOverCost' });
  if (estimated > 0 && confirmed === 0) out.push({ tone: 'info', key: 'onlyEstimated' });
  const cov = sourceCoverage(o);
  if (cov.gross > 0 && cov.estimate / cov.gross > 0.5) out.push({ tone: 'info', key: 'mostlyEstimate' });
  return out;
}

/** Solo enlaces http(s); cualquier otra cosa (javascript:, data:…) se descarta. */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

const num = (v: unknown, max = 10_000_000): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(max, v) : null);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Lee las opciones guardadas en el navegador. Lo que no cuadra se descarta: nunca se fía de lo que hay guardado. */
export function parseStoredOffers(raw: string | null): Offer[] | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(data) || data.length === 0) return null;
  const costKeys: (keyof CostInputs)[] = ['tuition', 'fees', 'housing', 'meals', 'insurance', 'books', 'travel', 'visa', 'other'];
  const aidKeys: (keyof AidInputs)[] = ['athleticConfirmed', 'academicConfirmed', 'otherConfirmed', 'estimated'];
  const offers = data.slice(0, 5).map((d, i): Offer | null => {
    if (!d || typeof d !== 'object') return null;
    const o = d as Record<string, unknown>;
    const c = (o.costs ?? {}) as Record<string, unknown>;
    const a = (o.aid ?? {}) as Record<string, unknown>;
    const s = (o.sources ?? {}) as Record<string, unknown>;
    const sources: Partial<Record<keyof CostInputs, CostSource>> = {};
    for (const k of costKeys) if (COST_SOURCES.includes(s[k] as CostSource)) sources[k] = s[k] as CostSource;
    const years = num(o.years, 5);
    const pct = num(o.annualIncreasePct, 15);
    return {
      id: `o${i + 1}`,
      name: str(o.name, 60) || `${i + 1}`,
      costs: Object.fromEntries(costKeys.map((k) => [k, num(c[k])])) as unknown as CostInputs,
      aid: Object.fromEntries(aidKeys.map((k) => [k, num(a[k])])) as unknown as AidInputs,
      years: years && years >= 1 ? Math.round(years) : 4,
      annualIncreasePct: pct ?? 3,
      division: DIVISIONS.includes(o.division as Division) ? (o.division as Division) : null,
      academicYear: str(o.academicYear, 12),
      sourceUrl: safeHttpUrl(str(o.sourceUrl, 500)) ?? '',
      sources,
    };
  });
  const ok = offers.filter((x): x is Offer => x !== null);
  return ok.length ? ok : null;
}

export const COST_LABELS: Record<keyof CostInputs, string> = {
  tuition: 'Matrícula',
  fees: 'Tasas obligatorias',
  housing: 'Alojamiento',
  meals: 'Comidas',
  insurance: 'Seguro médico',
  books: 'Libros y material',
  travel: 'Viajes',
  visa: 'Visado, SEVIS y trámites',
  other: 'Otros',
};

export const COST_SOURCE_LABELS: Record<CostSource, string> = {
  published: 'Publicado por la universidad',
  offer: 'Oferta por escrito',
  estimate: 'Estimación propia',
};
export const DIVISION_LABEL: Record<Division, string> = {
  ncaa_d1: 'NCAA División I', ncaa_d2: 'NCAA División II', ncaa_d3: 'NCAA División III', naia: 'NAIA', njcaa: 'NJCAA / JUCO', other: 'Otra opción',
};
export const COST_SOURCE_SHORT: Record<CostSource, string> = { published: 'Publicado', offer: 'Oferta', estimate: 'Estimado' };
