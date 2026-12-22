import type { DiscoverRow } from '@/lib/data/recruit';
import type { DirectoryRow } from '@/components/AthleteCard';
import { needFit, type NeedCriteria } from '@/lib/domain/recruit';
import type { RemoteResults } from '@/lib/domain/universal-search';

/**
 * Datos FICTICIOS para /preview (probador de interfaz, nunca en producción): buscador Discover y búsqueda universal.
 * Nombres marcados «(ficticia/o)», sin fotos (monogramas) y con huecos de privacidad a propósito: lo que un atleta
 * no comparte llega NULL y la tabla lo pinta «—».
 */
export const PREVIEW_POSITIONS: Record<number, string> = { 1: 'Base', 2: 'Escolta', 3: 'Alero', 4: 'Ala-pívot', 5: 'Pívot' };

const id = (n: number) => `00000000-0000-4000-8000-0000000d${String(n).padStart(4, '0')}`;
type Base = Omit<DiscoverRow, 'fit'>;
const base: Base[] = [
  { user_id: id(1), display_name: 'Lucía M. (ficticia)', avatar_url: null, country: 'ES', headline: null, sport_id: 'basketball', primary_position_id: 1, secondary_position_id: 2, graduation_year: 2027, height_cm: 178, current_team: 'Club de ejemplo A', competitive_level: 'Liga Femenina 2', has_video: true, academics_documented: true, verified_stats: 3, target_divisions: ['ncaa_d1', 'ncaa_d2'], open_to_opportunities: true, nationality: 'ES', english_level: 'c1' },
  { user_id: id(2), display_name: 'Marta R. (ficticia)', avatar_url: null, country: 'FR', headline: null, sport_id: 'basketball', primary_position_id: 2, secondary_position_id: null, graduation_year: 2027, height_cm: null, current_team: null, competitive_level: null, has_video: false, academics_documented: null, verified_stats: null, target_divisions: [], open_to_opportunities: true, nationality: null, english_level: null },
  { user_id: id(3), display_name: 'Irene S. (ficticia)', avatar_url: null, country: 'IT', headline: null, sport_id: 'basketball', primary_position_id: 3, secondary_position_id: 4, graduation_year: 2026, height_cm: 184, current_team: 'Club de ejemplo B', competitive_level: 'Serie A2', has_video: true, academics_documented: false, verified_stats: 0, target_divisions: ['ncaa_d2', 'naia'], open_to_opportunities: true, nationality: 'IT', english_level: 'b2' },
  { user_id: id(4), display_name: 'Noa P. (ficticia)', avatar_url: null, country: 'PT', headline: null, sport_id: 'basketball', primary_position_id: 5, secondary_position_id: null, graduation_year: 2028, height_cm: 191, current_team: 'Academia de ejemplo C', competitive_level: 'Sub-18', has_video: true, academics_documented: true, verified_stats: null, target_divisions: ['ncaa_d1'], open_to_opportunities: true, nationality: 'PT', english_level: 'b1' },
  { user_id: id(5), display_name: 'Alba G. (ficticia)', avatar_url: null, country: 'ES', headline: null, sport_id: 'basketball', primary_position_id: 1, secondary_position_id: null, graduation_year: 2027, height_cm: 169, current_team: 'Club de ejemplo D', competitive_level: 'Primera Nacional', has_video: false, academics_documented: true, verified_stats: 1, target_divisions: ['njcaa'], open_to_opportunities: true, nationality: 'ES', english_level: 'b2' },
  { user_id: id(6), display_name: 'Clara V. (ficticia)', avatar_url: null, country: 'DE', headline: null, sport_id: 'basketball', primary_position_id: 4, secondary_position_id: 5, graduation_year: 2026, height_cm: 186, current_team: null, competitive_level: '2. Damen-Basketball-Bundesliga', has_video: true, academics_documented: null, verified_stats: 2, target_divisions: ['ncaa_d1', 'ncaa_d2', 'ncaa_d3'], open_to_opportunities: true, nationality: 'DE', english_level: 'c2' },
];

/** Necesidad ficticia para la vista con «Encaje»: el % sale del motor real (needFit), no se escribe a mano. */
export const PREVIEW_NEED: NeedCriteria = { sport_id: 'basketball', position_ids: [1, 2], class_years: [2027], min_height_cm: 172, requires_video: false, requires_documented_academics: true, countries: [] };

export function previewRecruitRows(withNeed: boolean): DiscoverRow[] {
  return base.map((r) => ({ ...r, fit: withNeed ? needFit(PREVIEW_NEED, r) : null }));
}

export const previewTalentRows: DirectoryRow[] = [
  { user_id: id(11), display_name: 'Hugo L. (ficticio)', country: 'ES', headline: null, sport_id: 'soccer', primary_position_id: 7, graduation_year: 2027, height_cm: 181, current_team: 'Club de ejemplo E', competitive_level: 'División de Honor Juvenil', target_divisions: ['ncaa_d1'], open_to_opportunities: true, has_video: true, nationality: 'ES', weight_kg: 74, dominant_side: 'right', league: 'División de Honor Juvenil', years_experience: 9, english_level: 'b2', has_verified_stats: true },
  { user_id: id(12), display_name: 'Leo D. (ficticio)', country: 'FR', headline: null, sport_id: 'soccer', primary_position_id: 8, graduation_year: 2026, height_cm: null, current_team: null, competitive_level: null, target_divisions: [], open_to_opportunities: true, has_video: false, nationality: null, weight_kg: null, dominant_side: null, league: null, years_experience: null, english_level: null, has_verified_stats: false },
  { user_id: id(13), display_name: 'Pablo N. (ficticio)', country: 'ES', headline: null, sport_id: 'soccer', primary_position_id: 9, graduation_year: 2027, height_cm: 176, current_team: 'Club de ejemplo F', competitive_level: 'Liga Nacional Juvenil', target_divisions: ['ncaa_d2', 'naia'], open_to_opportunities: true, has_video: true, nationality: 'AR', weight_kg: 70, dominant_side: 'left', league: 'Liga Nacional Juvenil', years_experience: 7, english_level: 'b1', has_verified_stats: false },
  { user_id: id(14), display_name: 'Teo B. (ficticio)', country: 'NL', headline: null, sport_id: 'soccer', primary_position_id: 7, graduation_year: 2028, height_cm: 188, current_team: 'Academia de ejemplo G', competitive_level: 'O19 Divisie', target_divisions: ['ncaa_d1', 'ncaa_d2'], open_to_opportunities: true, has_video: true, nationality: 'NL', weight_kg: 80, dominant_side: 'both', league: 'O19 Divisie', years_experience: 10, english_level: 'c1', has_verified_stats: true },
];
export const PREVIEW_TALENT_CATALOG = {
  sports: [{ id: 'soccer', name_es: 'Fútbol' }, { id: 'basketball', name_es: 'Baloncesto' }],
  positions: [{ id: 7, sport_id: 'soccer', name_es: 'Defensa central' }, { id: 8, sport_id: 'soccer', name_es: 'Lateral' }, { id: 9, sport_id: 'soccer', name_es: 'Mediocentro' }],
};

/** Resultados ficticios de la búsqueda universal (⌘K) en el probador: no se consulta Supabase. */
export const previewSearchDemo: RemoteResults = {
  opportunities: { ok: true, items: [
    { href: '/app/opportunities/00000000-0000-4000-8000-00000000p001', label: 'Beca de baloncesto femenino 2027 (ejemplo)', desc: 'Demo State University (ficticia) · Springfield, IL' },
    { href: '/app/opportunities/00000000-0000-4000-8000-00000000p002', label: 'Trial de fútbol de primavera (ejemplo)', desc: 'Club de ejemplo E · Madrid' },
  ] },
  universities: { ok: true, items: [], note: 'catalog_empty' },
  organizations: { ok: true, items: [
    { href: '/organizaciones/00000000-0000-4000-8000-00000000o001', label: 'Demo State University (ficticia)', desc: 'Universidad · Springfield, US' },
  ] },
  lists: { ok: true, items: [
    { href: '/app/lists?list=Base%202027', label: 'Base 2027 (ejemplo)' },
  ] },
};
