/**
 * Discover (buscador de talento, dic-2026): piezas puras de la vista que comparten el buscador del staff
 * (/app/recruit/discover) y el de agentes y marcas (/app/discover). Secciones del panel de filtros, chips de
 * filtros activos, columnas ordenables, «respaldo» de cada fila y selección para comparar.
 * Aquí no hay datos: la privacidad la aplica la base de datos (un dato oculto llega NULL y se muestra «—»).
 */
import type { NeedFit } from './recruit.ts';

/* ------------------------------------------------------------------ Vista: tabla o tarjetas */
export type DiscoverView = 'table' | 'cards';
/** `view` de la URL; si no viene, la vista por defecto (tabla en escritorio, tarjetas en móvil). */
export function parseView(v: unknown, fallback: DiscoverView = 'table'): DiscoverView {
  const s = Array.isArray(v) ? v[0] : v;
  return s === 'table' || s === 'cards' ? s : fallback;
}

/* ------------------------------------------------------------------ Panel de filtros por secciones */
/** Una sección plegable del panel. Cada entrada es un parámetro de la URL o un rango (varios parámetros que cuentan como uno). */
export interface FilterSection { id: string; title: string; keys: readonly (string | readonly string[])[] }

/** Buscador del staff: mismos parámetros que entiende parseSearch (recruit-search.ts). */
export const RECRUIT_SECTIONS: readonly FilterSection[] = [
  { id: 'sport', title: 'Deporte y posición', keys: ['sport', 'position', 'grad'] },
  { id: 'body', title: 'Físico y origen', keys: ['h', 'country'] },
  { id: 'academics', title: 'Académico e inglés', keys: ['gpa', 'eng', 'etest', 'acad'] },
  { id: 'goals', title: 'Objetivos', keys: ['div', 'start', 'open'] },
  { id: 'trust', title: 'Disponibilidad y verificación', keys: ['video', 'vstats', 'ncaa'] },
];

/** Buscador de agentes y marcas: mismos parámetros que parseTalentFilters (talent-search.ts). */
export const TALENT_SECTIONS: readonly FilterSection[] = [
  { id: 'sport', title: 'Deporte y posición', keys: ['sport', 'position', 'side'] },
  { id: 'body', title: 'Físico', keys: [['min_height', 'max_height'], ['min_weight', 'max_weight']] },
  { id: 'origin', title: 'Origen y promoción', keys: ['nationality', 'country', ['grad', 'grad_min', 'grad_max']] },
  { id: 'goals', title: 'Nivel y objetivos', keys: ['league', 'exp_min', 'division'] },
  { id: 'academics', title: 'Académico e idioma', keys: ['english', 'gpa'] },
  { id: 'trust', title: 'Verificación', keys: ['video', 'verified'] },
];

const isSet = (v: unknown) => v !== undefined && v !== null && v !== '' && v !== false;

/** Filtros activos por sección (un rango cuenta una vez). Sirve para el contador de cada sección plegada. */
export function sectionCounts(sections: readonly FilterSection[], params: Record<string, unknown>): Record<string, number> {
  return Object.fromEntries(sections.map((s) => [s.id, s.keys.filter((k) => (typeof k === 'string' ? isSet(params[k]) : k.some((x) => isSet(params[x])))).length]));
}

/** Todos los parámetros de filtro de unas secciones (para «Borrar todo»). */
export const sectionKeys = (sections: readonly FilterSection[]) => sections.flatMap((s) => s.keys.flatMap((k) => (typeof k === 'string' ? [k] : [...k])));

/* ------------------------------------------------------------------ Chips del buscador del staff */
export interface Chip { key: string; label: string; remove: string[] }
export interface RecruitChipInput {
  sport?: string; position?: number; grad?: number; country?: string; min_height?: number; video?: boolean; academics?: boolean;
  verified_stats?: boolean; min_gpa?: number; english?: string; english_test?: boolean; division?: string; start?: string;
  open?: boolean; contactable?: boolean; q?: string;
}
export interface RecruitChipContext {
  t?: (s: string) => string;
  sportName?: (id: string) => string | undefined;
  positionName?: (id: number) => string | undefined;
  countryName?: (cc: string) => string | undefined;
  heightLabel?: (cm: number) => string;
  englishLabel?: (level: string) => string;
  divisionName?: (d: string) => string | undefined;
  termName?: (term: string) => string;
}

/** Filtros activos del staff en lenguaje claro; cada chip dice qué parámetros quita (deporte quita también la posición). */
export function recruitChips(f: RecruitChipInput, c: RecruitChipContext = {}): Chip[] {
  const t = c.t ?? ((s: string) => s);
  const out: Chip[] = [];
  const push = (key: string, label: string | undefined | false, remove: string[] = [key]) => { if (label) out.push({ key, label, remove }); };
  if (f.q) push('q', `«${f.q}»`);
  if (f.sport) push('sport', c.sportName?.(f.sport) ?? f.sport, ['sport', 'position']);
  if (f.position) push('position', c.positionName?.(f.position) ?? t('Posición'));
  if (f.grad) push('grad', `${t('Promoción')} ${f.grad}`);
  if (f.country) push('country', c.countryName?.(f.country) ?? f.country);
  if (f.min_height) push('h', `${t('Altura')} ≥ ${c.heightLabel?.(f.min_height) ?? `${f.min_height} cm`}`);
  if (f.min_gpa) push('gpa', `GPA ≥ ${f.min_gpa}`);
  if (f.english) push('eng', `${t('Inglés')} ${c.englishLabel?.(f.english) ?? f.english}`);
  if (f.english_test) push('etest', t('Con test de inglés'));
  if (f.academics) push('acad', t('Académico documentado'));
  if (f.division) push('div', c.divisionName?.(f.division) ?? f.division);
  if (f.start) push('start', `${t('Incorporación')} ${c.termName?.(f.start) ?? f.start}`);
  if (f.open) push('open', t('Abierto a ofertas'));
  if (f.video) push('video', t('Con vídeo'));
  if (f.verified_stats) push('vstats', t('Estadísticas verificadas'));
  if (f.contactable) push('ncaa', t('Contacto NCAA abierto'));
  return out;
}

/* ------------------------------------------------------------------ Columnas ordenables (orden en el servidor) */
export type SortDir = 'ascending' | 'descending';
/** Columna → orden del servidor que la ordena y en qué sentido. Solo columnas con orden real sobre TODOS los resultados. */
export type ColumnSorts = Record<string, { sort: string; dir: SortDir }>;
export const RECRUIT_COLUMN_SORTS: ColumnSorts = { grad: { sort: 'grad', dir: 'ascending' }, fit: { sort: 'fit', dir: 'descending' } };
export const TALENT_COLUMN_SORTS: ColumnSorts = {
  grad: { sort: 'grad', dir: 'ascending' }, height: { sort: 'height', dir: 'descending' }, experience: { sort: 'experience', dir: 'descending' },
};

/**
 * Estado de la cabecera de una columna: si se puede ordenar, a qué orden lleva pulsarla y su aria-sort.
 * Pulsar la columna activa vuelve al orden por defecto (actividad reciente): no hay un sentido inverso falso.
 */
export function columnSort(column: string, current: string | undefined, sorts: ColumnSorts, fallback = 'recent'):
  { sortable: boolean; active: boolean; next: string; ariaSort: SortDir | 'none' | undefined } {
  const s = sorts[column];
  if (!s) return { sortable: false, active: false, next: current ?? fallback, ariaSort: undefined };
  const active = current === s.sort;
  return { sortable: true, active, next: active ? fallback : s.sort, ariaSort: active ? s.dir : 'none' };
}

/* ------------------------------------------------------------------ Respaldo de cada fila */
export type EvidenceState = 'verified' | 'declared' | 'unknown';
export interface EvidenceSignal { key: 'stats' | 'academics' | 'video'; state: EvidenceState; label: string }

/**
 * Qué respalda el perfil, con lo que quien busca puede ver: estadísticas con respaldo, académico documentado
 * y vídeo visible. `null` = no visible para quien busca (oculto o sin datos: no se distingue y nunca se da por «no tiene»).
 * Un dato que el buscador no recibe (p. ej. el académico en el directorio de agentes) no aparece.
 * - verifiedStats: número = estadísticas visibles que no son autodeclaradas (fuente «documentada» o «validada por el
 *   club», recruit.ts), 0 = solo declaradas; true/false = has_verified_stats del directorio, que solo cuenta las
 *   validadas por el club; null = no visibles. Cada etiqueta dice exactamente lo que se ha contado.
 * - academicsDocumented: true documentado, false declarado, null no visible.
 */
export function evidenceSignals(i: { verifiedStats?: number | boolean | null; academicsDocumented?: boolean | null; hasVideo?: boolean | null }): EvidenceSignal[] {
  const out: EvidenceSignal[] = [];
  if (i.verifiedStats !== undefined) {
    const v = i.verifiedStats;
    out.push(v === true ? { key: 'stats', state: 'verified', label: 'Estadísticas validadas por su club' }
      : typeof v === 'number' && v > 0 ? { key: 'stats', state: 'verified', label: 'Estadísticas con respaldo (documento o club)' }
      : v === 0 ? { key: 'stats', state: 'declared', label: 'Estadísticas solo declaradas' }
      : v === false ? { key: 'stats', state: 'unknown', label: 'Sin estadísticas validadas visibles' }
      : { key: 'stats', state: 'unknown', label: 'Sin estadísticas visibles' });
  }
  if (i.academicsDocumented !== undefined) {
    out.push(i.academicsDocumented === true ? { key: 'academics', state: 'verified', label: 'Académico documentado' }
      : i.academicsDocumented === false ? { key: 'academics', state: 'declared', label: 'Académico declarado' }
      : { key: 'academics', state: 'unknown', label: 'Académico no visible' });
  }
  if (i.hasVideo !== undefined) {
    out.push(i.hasVideo ? { key: 'video', state: 'verified', label: 'Vídeo visible' } : { key: 'video', state: 'unknown', label: 'Sin vídeo visible' });
  }
  return out;
}

/** «2 de 3»: cuántas piezas de respaldo hay sobre las que el buscador mira. */
export const evidenceScore = (s: EvidenceSignal[]) => ({ verified: s.filter((x) => x.state === 'verified').length, total: s.length });

/* ------------------------------------------------------------------ Encaje con una necesidad */
const CONFIDENCE = { high: 'Confianza alta', medium: 'Confianza media', low: 'Confianza baja' } as const;
/** Celda «Encaje»: compatibilidad con los criterios de la necesidad (no talento). */
export function fitCell(fit: NeedFit | null): { text: string; note: string; tone: 'ok' | 'muted' | 'danger' } | null {
  if (!fit) return null;
  if (fit.blocked) return { text: '—', note: 'No cumple un requisito', tone: 'danger' };
  if (fit.score == null) return { text: 's/d', note: CONFIDENCE[fit.confidence], tone: 'muted' };
  return { text: `${fit.score}%`, note: CONFIDENCE[fit.confidence], tone: fit.score >= 70 ? 'ok' : 'muted' };
}

/* ------------------------------------------------------------------ Comparar (2 o 3 atletas) */
export const COMPARE_MAX = 3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Atleta marcado para comparar: el id viaja en la URL y el nombre se enseña en la barra aunque cambie la página. */
export interface PickedAthlete { id: string; name: string }

/** Marca o desmarca un atleta (por id o {id, name}); nunca pasa de 3 (la tercera casilla marcada es la última). */
export function toggleSelection<T extends string | PickedAthlete>(selected: readonly T[], item: T, max = COMPARE_MAX): T[] {
  const key = (x: T) => (typeof x === 'string' ? x : x.id);
  const k = key(item);
  if (selected.some((x) => key(x) === k)) return selected.filter((x) => key(x) !== k);
  return selected.length >= max ? [...selected] : [...selected, item];
}

/** Parámetros que no cambian QUÉ atletas salen (solo la página, la vista o el orden): no borran la selección. */
const SELECTION_KEEPS = new Set(['page', 'view', 'sort']);
/**
 * Clave de la búsqueda para la selección de «Comparar»: igual mientras solo se pasa de página, se cambia la vista o el
 * orden; distinta en cuanto cambia un filtro, la organización o la necesidad (y entonces la selección se vacía).
 */
export function selectionScope(params: Record<string, string | string[] | undefined>): string {
  return Object.keys(params).filter((k) => !SELECTION_KEEPS.has(k)).sort()
    .flatMap((k) => [params[k]].flat().filter((v): v is string => !!v && v.trim() !== '').map((v) => `${k}=${v.trim()}`))
    .join('&');
}

/** `ids` de la URL de comparar: «a,b,c» (enlace) o ids=a&ids=b (barra «Comparar» de Discover). Solo UUID, sin repetir, máx. 3. */
export function parseCompareIds(raw: string | string[] | undefined): string[] {
  const parts = (Array.isArray(raw) ? raw : [raw ?? '']).flatMap((s) => s.split(',')).map((s) => s.trim().toLowerCase()).filter((s) => UUID.test(s));
  return [...new Set(parts)].slice(0, COMPARE_MAX);
}

/** Enlace a la comparación; null con menos de 2 atletas. */
export function compareHref(ids: readonly string[], org?: string | null): string | null {
  const ok = parseCompareIds([...ids]);
  if (ok.length < 2) return null;
  return `/app/recruit/compare?ids=${ok.join(',')}${org && UUID.test(org) ? `&org=${org}` : ''}`;
}

/* ------------------------------------------------------------------ Monograma (sin fotos de caras) */
export function initials(name: string | null | undefined): string {
  const words = (name ?? '').replace(/\(.*?\)/g, ' ').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!words.length) return '?';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : words[0][1] ?? '';
  return `${first}${last}`.toUpperCase();
}
