/**
 * Ficha del Passport (dic-2026): lógica pura de presentación, sin acceso a datos.
 * Procedencia de cada dato, trayectoria (equipos y logros por año), estadísticas por temporada
 * y desglose de «Passport listo». Todo se calcula con lo que llega de la base de datos: nada se inventa.
 */
import type { DataSource } from '@/lib/types';
import { PROVENANCE_LABEL } from './passport.ts';

/* ───────────────────────── Procedencia ───────────────────────── */

/** De más a menos respaldo. Solo hay tres niveles: ningún dato es hoy «oficial» ni «de federación». */
export const PROV_ORDER: DataSource[] = ['club_verified', 'documented', 'self_reported'];

/** Normaliza el origen: cualquier valor desconocido cuenta como declarado (nunca se sube de nivel). */
export function provenanceOf(source: string | null | undefined): DataSource {
  return source === 'club_verified' || source === 'documented' ? source : 'self_reported';
}

export interface ProvBadgeInfo { source: DataSource; label: string; who: string; backed: boolean }

/** Etiqueta de un dato: texto corto, explicación y si tiene respaldo (documento o club). */
export function provBadge(source: string | null | undefined): ProvBadgeInfo {
  const s = provenanceOf(source);
  return { source: s, label: PROVENANCE_LABEL[s].badge, who: PROVENANCE_LABEL[s].who, backed: s !== 'self_reported' };
}

/**
 * ¿Se enseñan la fecha y el enlace de la fuente de cada dato? Al propio atleta, siempre. A cualquier otra persona,
 * solo si la base de datos le devuelve una edad de 18 o más (`athlete_age` solo responde a quien puede ver el perfil):
 * sin edad, o con menos de 18, la ficha de un menor no enseña más de lo que ya enseñaba (origen sí; fecha y enlace no).
 */
export function showProvenanceDetail(mode: 'owner' | 'public', age: number | null | undefined): boolean {
  if (mode === 'owner') return true;
  return typeof age === 'number' && Number.isFinite(age) && age >= 18;
}

/** Enlace de la fuente: solo http/https. Cualquier otra cosa (javascript:, data:, rutas relativas) se descarta. */
export function safeSourceUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Fecha de un dato en el idioma de la ficha (hora de Madrid). Sin fecha válida devuelve null: nunca se inventa. */
export function formatProvDate(iso: string | null | undefined, locale: 'es' | 'en' = 'es'): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Madrid' }).format(new Date(t));
}

export interface ProvMix { club_verified: number; documented: number; self_reported: number; total: number; backed: number }

/** Cuántos datos hay de cada origen (para la leyenda y el sello de la cabecera). */
export function provenanceMix(sources: (string | null | undefined)[]): ProvMix {
  const out: ProvMix = { club_verified: 0, documented: 0, self_reported: 0, total: 0, backed: 0 };
  for (const raw of sources) {
    const s = provenanceOf(raw);
    out[s]++;
    out.total++;
    if (s !== 'self_reported') out.backed++;
  }
  return out;
}

/* ───────────────────────── Temporadas ───────────────────────── */

/** «2025-26» → 2025 · «2025» → 2025 · otra cosa → null. */
export function seasonStartYear(season: string | null | undefined): number | null {
  const m = /^(\d{4})(?:-(\d{2,4}))?$/.exec((season ?? '').trim());
  return m ? Number(m[1]) : null;
}

/** «2023-24» → 2024 · «2023-2024» → 2024 · «2023» → 2023 · otra cosa → null. */
export function seasonEndYear(season: string | null | undefined): number | null {
  const m = /^(\d{4})(?:-(\d{2,4}))?$/.exec((season ?? '').trim());
  if (!m) return null;
  const start = Number(m[1]);
  if (!m[2]) return start;
  if (m[2].length === 4) return Number(m[2]);
  const end = Math.floor(start / 100) * 100 + Number(m[2]);
  return end < start ? end + 100 : end;
}

/* ───────────────────────── Trayectoria ───────────────────────── */

export interface CareerLike { id: string; team: string; league: string | null; country: string | null; season_from: string; season_to: string | null; role: string | null; created_at?: string | null }
export interface AchievementLike { id: string; title: string; year: number | null; source: string; kind?: string | null; level?: string | null; created_at?: string | null }

export type TimelineItem =
  | { kind: 'team'; id: string; title: string; league: string | null; country: string | null; role: string | null; from: string | null; to: string | null; current: boolean; source: DataSource; createdAt: string | null }
  | { kind: 'achievement'; id: string; title: string; achKind: string; level: string | null; year: number | null; source: DataSource; createdAt: string | null };

/** Un año de la trayectoria. `year = null` es el equipo actual sin temporada de inicio conocida (va al final). */
export interface TimelineStop { year: number | null; items: TimelineItem[] }

const norm = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/**
 * Trayectoria en orden cronológico: cada equipo se coloca en el año en que empezó y cada logro deportivo en su año.
 * Los equipos no tienen columna de origen: siempre son «declarado por el atleta». El equipo actual del perfil se une
 * con la fila de trayectoria abierta del mismo equipo; si no hay ninguna, va al final como «Actual».
 * Los logros académicos no entran (van con los estudios) y los logros sin año se devuelven aparte.
 */
export function buildTimeline(input: {
  career: CareerLike[];
  achievements: AchievementLike[];
  current?: { team: string | null; league: string | null } | null;
}): { stops: TimelineStop[]; undated: Extract<TimelineItem, { kind: 'achievement' }>[] } {
  const currentTeam = input.current?.team?.trim() || null;
  const openMatch = currentTeam
    ? [...input.career].sort((a, b) => (seasonStartYear(b.season_from) ?? 0) - (seasonStartYear(a.season_from) ?? 0))
      .find((c) => !c.season_to && norm(c.team) === norm(currentTeam)) ?? null
    : null;

  const byYear = new Map<number | null, TimelineItem[]>();
  const push = (year: number | null, item: TimelineItem) => byYear.set(year, [...(byYear.get(year) ?? []), item]);

  for (const c of input.career) {
    push(seasonStartYear(c.season_from), {
      kind: 'team', id: c.id, title: c.team, league: c.league, country: c.country, role: c.role,
      from: c.season_from, to: c.season_to, current: openMatch?.id === c.id, source: 'self_reported', createdAt: c.created_at ?? null,
    });
  }
  if (currentTeam && !openMatch) {
    push(null, { kind: 'team', id: 'current', title: currentTeam, league: input.current?.league ?? null, country: null, role: null, from: null, to: null, current: true, source: 'self_reported', createdAt: null });
  }

  const undated: Extract<TimelineItem, { kind: 'achievement' }>[] = [];
  for (const a of input.achievements) {
    if (a.kind === 'academic') continue;
    const item = { kind: 'achievement' as const, id: a.id, title: a.title, achKind: a.kind ?? 'other', level: a.level ?? null, year: a.year, source: provenanceOf(a.source), createdAt: a.created_at ?? null };
    if (a.year == null) undated.push(item);
    else push(a.year, item);
  }

  const stops: TimelineStop[] = [...byYear.entries()]
    .sort(([a], [b]) => (a == null ? 1 : b == null ? -1 : a - b))
    .map(([year, items]) => ({
      year,
      items: [...items].sort((x, y) => (x.kind === y.kind ? x.title.localeCompare(y.title, 'es') : x.kind === 'team' ? -1 : 1)),
    }));
  return { stops, undated };
}

/* ───────────────────────── Estadísticas ───────────────────────── */

export interface StatLike {
  id: string;
  season: string;
  value: number;
  team: string;
  competition: string;
  source: string;
  source_url?: string | null;
  created_at?: string | null;
  sport_stat_definitions: { code: string; label_es: string; label_en?: string | null; unit: string | null; sort_order: number; higher_is_better?: boolean | null } | null;
}

const order = (s: StatLike) => s.sport_stat_definitions?.sort_order ?? 999;
const codeOf = (s: StatLike) => s.sport_stat_definitions?.code ?? s.id;
const seasonDesc = (a: string, b: string) => (seasonStartYear(b) ?? 0) - (seasonStartYear(a) ?? 0) || b.localeCompare(a);

/** Temporadas de más reciente a más antigua; dentro, un bloque por equipo y competición con sus cifras en orden. */
export function groupStatsBySeason<S extends StatLike>(stats: S[]): { season: string; blocks: { key: string; team: string; competition: string; rows: S[] }[] }[] {
  const seasons = new Map<string, Map<string, S[]>>();
  for (const s of stats) {
    const blocks = seasons.get(s.season) ?? new Map<string, S[]>();
    const k = `${s.team}|${s.competition}`;
    blocks.set(k, [...(blocks.get(k) ?? []), s]);
    seasons.set(s.season, blocks);
  }
  return [...seasons.keys()].sort(seasonDesc).map((season) => ({
    season,
    blocks: [...seasons.get(season)!.entries()].map(([key, rows]) => {
      const [team, competition] = key.split('|');
      return { key, team, competition, rows: [...rows].sort((a, b) => order(a) - order(b)) };
    }),
  }));
}

/** Las cifras de la cabecera: temporada más reciente, por orden del catálogo, sin repetir estadística. */
export function heroStats<S extends StatLike>(stats: S[], n = 3): S[] {
  const latest = [...new Set(stats.map((s) => s.season))].sort(seasonDesc)[0];
  if (!latest) return [];
  const seen = new Set<string>();
  return stats.filter((s) => s.season === latest).sort((a, b) => order(a) - order(b))
    .filter((s) => (seen.has(codeOf(s)) ? false : (seen.add(codeOf(s)), true))).slice(0, n);
}

/**
 * Escala de la barra de cada estadística: los porcentajes, sobre 100; el resto, frente a la mejor temporada del propio
 * atleta, y solo si hay al menos dos temporadas (con una sola la barra no diría nada). Sin escala → sin barra.
 * En las estadísticas en las que menos es mejor (tiempos, ranking, ERA…) la mejor temporada es la cifra más baja: la
 * barra llena es la mejor marca, nunca la peor.
 */
export type StatScale = { best: number; lowerIsBetter: boolean } | null;
export function statScale(stats: StatLike[]): Record<string, StatScale> {
  const out: Record<string, StatScale> = {};
  const byCode = new Map<string, StatLike[]>();
  for (const s of stats) byCode.set(codeOf(s), [...(byCode.get(codeOf(s)) ?? []), s]);
  for (const [code, rows] of byCode) {
    if (rows[0].sport_stat_definitions?.unit === '%') { out[code] = { best: 100, lowerIsBetter: false }; continue; }
    const seasons = new Set(rows.map((r) => r.season));
    const lowerIsBetter = rows[0].sport_stat_definitions?.higher_is_better === false;
    const values = rows.map((r) => Number(r.value));
    const best = lowerIsBetter ? Math.min(...values) : Math.max(...values);
    out[code] = seasons.size >= 2 && best > 0 ? { best, lowerIsBetter } : null;
  }
  return out;
}

/** Largo de la barra (0–100) o null si esa cifra no tiene escala. */
export function statBarPct(stat: StatLike, scale: Record<string, StatScale>): number | null {
  const s = scale[codeOf(stat)];
  if (!s) return null;
  const value = Number(stat.value);
  return Math.max(0, Math.min(100, (s.lowerIsBetter ? s.best / value : value / s.best) * 100));
}

/* ───────────────────────── Passport listo ───────────────────────── */

export interface ReadinessLike {
  score: number;
  target: number;
  categories: { key: string; label: string; max: number; earned: number }[];
  plan: { key: string; label: string; action: string; href: string; points: number }[];
}

/** Desglose de «Passport listo»: puntos por componente y los siguientes pasos (máx. 3, los que más suman). */
export function readinessBreakdown(r: ReadinessLike) {
  const rows = r.categories.map((c) => ({
    key: c.key, label: c.label, earned: c.earned, max: c.max,
    pct: c.max > 0 ? Math.round((c.earned / c.max) * 100) : 0,
    complete: c.earned >= c.max,
  }));
  const next = [...r.plan].sort((a, b) => b.points - a.points).slice(0, 3);
  return { score: r.score, rows, next, gain: Math.max(0, r.target - r.score) };
}
