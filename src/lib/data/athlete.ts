import 'server-only';
import { ATHLETE_PROFILE_PUBLIC_COLUMNS, withBlockFields, type AthleteBlockFields } from '@/lib/athlete/profile-columns';
import { createClient } from '@/lib/supabase/server';
import type { AthleteAcademics, AthleteGoals, AthleteProfile, AthleteVideo, CareerEntry } from '@/lib/types';
import { computeReadiness, hasPassportPhoto } from '@/lib/domain/readiness';
import { ageOn, ADULT_AGE } from '@/lib/domain/age';

export interface StatRow {
  id: string;
  season: string;
  value: number;
  team: string;
  competition: string;
  source: 'self_reported' | 'documented' | 'club_verified';
  /** Enlace a la fuente (solo https, lo valida la base de datos). Opcional: las fichas de ejemplo no lo traen. */
  source_url?: string | null;
  /** Cuándo se añadió el dato (la ficha lo muestra en la etiqueta de origen). */
  created_at?: string | null;
  sport_stat_definitions: { code: string; label_es: string; label_en?: string | null; unit: string | null; sort_order: number; higher_is_better?: boolean | null } | null;
}

/**
 * Carga el Passport completo de un atleta con el cliente del usuario actual:
 * lo que la RLS no permita ver, simplemente no llega (bloques a null o vacíos).
 */
export async function loadPassport(athleteId: string) {
  const supabase = await createClient();
  const [profileRes, blockRes, personRes, academicsRes, statsRes, langsRes, achRes, linksRes, privRes, finRes, careerRes, videosRes, goalsRes, officialRes] = await Promise.all([
    supabase.from('athlete_profiles').select(ATHLETE_PROFILE_PUBLIC_COLUMNS).eq('user_id', athleteId).maybeSingle(),
    supabase.rpc('athlete_block_fields', { p_athlete: athleteId }),
    supabase.from('profiles').select('display_name, avatar_url, country').eq('id', athleteId).maybeSingle(),
    supabase.from('athlete_academics').select('*').eq('athlete_id', athleteId).maybeSingle(),
    supabase
      .from('athlete_statistics')
      .select('id, season, value, source, source_url, created_at, team, competition, sport_stat_definitions(code, label_es, label_en, unit, sort_order, higher_is_better)')
      .eq('athlete_id', athleteId)
      .order('season', { ascending: false }),
    supabase.from('athlete_languages').select('language_code, level').eq('athlete_id', athleteId),
    supabase.from('athlete_achievements').select('id, title, year, description, source, kind, level, created_at').eq('athlete_id', athleteId).order('year', { ascending: false }),
    supabase.from('parent_athlete_links').select('id, status').eq('athlete_id', athleteId).eq('status', 'approved'),
    supabase.from('private_profile_data').select('date_of_birth').eq('user_id', athleteId).maybeSingle(),
    supabase.from('athlete_finances').select('annual_budget_usd').eq('athlete_id', athleteId).maybeSingle(),
    supabase.from('athlete_career').select('id, team, league, country, season_from, season_to, role, created_at').eq('athlete_id', athleteId).order('season_from', { ascending: false }),
    supabase.from('athlete_videos').select('id, kind, url, title, season, is_featured').eq('athlete_id', athleteId).order('is_featured', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('athlete_goals').select('*').eq('athlete_id', athleteId).maybeSingle(),
    supabase.from('athlete_links').select('id, kind, url, verified').eq('athlete_id', athleteId).order('created_at'),
  ]);

  const profile = profileRes.data
    ? (withBlockFields(profileRes.data, (blockRes.data as Partial<AthleteBlockFields>[] | null)?.[0]) as unknown as AthleteProfile)
    : null;
  const academics = academicsRes.data as AthleteAcademics | null;
  const stats = (statsRes.data ?? []) as unknown as StatRow[];
  const languages = langsRes.data ?? [];
  const achievements = achRes.data ?? [];
  const age = privRes.data?.date_of_birth ? ageOn(privRes.data.date_of_birth) : null;
  const career = (careerRes.data ?? []) as CareerEntry[];
  const videos = (videosRes.data ?? []) as AthleteVideo[];
  const goals = (goalsRes.data ?? null) as AthleteGoals | null;
  const officialLinks = (officialRes.data ?? []) as { id: string; kind: string; url: string; verified: boolean }[];

  const readiness = computeReadiness({
    profile,
    academics,
    statsCount: stats.length,
    languagesCount: languages.length,
    achievementsCount: achievements.length,
    hasFamilyLink: (linksRes.data ?? []).length > 0,
    isMinor: age == null ? true : age < ADULT_AGE,
    hasAvatar: hasPassportPhoto(profile, personRes.data),
    careerCount: career.length,
    videos,
    verifiedStatsCount: stats.filter((s) => s.source === 'club_verified').length,
    verifiedLinksCount: officialLinks.filter((l) => l.verified).length,
    goals,
  });

  return {
    profile,
    person: personRes.data,
    academics,
    stats,
    languages,
    achievements,
    readiness,
    annualBudgetUsd: (finRes.data?.annual_budget_usd as number | null | undefined) ?? null,
    familyLinks: linksRes.data ?? [],
    career,
    videos,
    goals,
    officialLinks,
    age,
  };
}

/** Catálogo de deportes y posiciones; en inglés usa name_en (fase 4b). */
export async function loadCatalog(locale: 'es' | 'en' = 'es') {
  const supabase = await createClient();
  const [sports, positions, statDefs] = await Promise.all([
    supabase.from('sports').select('id, name_es, name_en').eq('active', true).order('name_es'),
    supabase.from('sport_positions').select('id, sport_id, code, name_es, name_en').order('id'),
    supabase.from('sport_stat_definitions').select('id, sport_id, code, label_es, unit').order('sort_order'),
  ]);
  return {
    sports: (sports.data ?? []).map((s) => ({ id: s.id, name_es: locale === 'en' ? s.name_en ?? s.name_es : s.name_es })),
    positions: (positions.data ?? []).map((p) => ({ id: p.id, sport_id: p.sport_id, code: p.code, name_es: locale === 'en' ? p.name_en ?? p.name_es : p.name_es })),
    statDefs: statDefs.data ?? [],
  };
}

export type Passport = Awaited<ReturnType<typeof loadPassport>>;

/** Visitas reales al Passport (solo el atleta, su familia o un admin reciben cifras). */
export async function loadPassportViews(athleteId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc('passport_view_stats', { p_athlete: athleteId });
  const row = (Array.isArray(data) ? data[0] : data) as
    | { total_views: number; unique_members: number; university_views: number; club_views: number; organizations: string[] }
    | null;
  return row
    ? { total: Number(row.total_views), uniqueMembers: Number(row.unique_members), universities: Number(row.university_views), clubs: Number(row.club_views), organizations: row.organizations ?? [] }
    : null;
}
