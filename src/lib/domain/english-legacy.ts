/**
 * Inglés del Passport · lógica pura.
 *
 * El editor guarda los certificados en columnas propias (toefl_score, ielts_score, cambridge_level,
 * duolingo_score), pero el CV, la tarjeta de recruiting, la vista del coach, el filtro «con inglés»
 * y el encaje con oportunidades leen aún las columnas antiguas english_test / english_score.
 * Al guardar se rellenan las antiguas a partir de las nuevas para que todos lean lo mismo.
 */
export type EnglishCerts = {
  toefl_score: number | null;
  ielts_score: number | null;
  cambridge_level: string | null;
  duolingo_score: number | null;
};

export type LegacyEnglish = {
  english_test: 'toefl' | 'ielts' | 'duolingo' | 'cambridge' | null;
  english_score: string | null;
};

/**
 * Un único certificado para las columnas antiguas, por orden: TOEFL, IELTS, Duolingo y Cambridge
 * (el primero que haya). Sin ningún certificado, ambas vacías: lo que se ve en el editor es lo que se muestra.
 */
export function legacyEnglish(c: EnglishCerts): LegacyEnglish {
  if (c.toefl_score != null) return { english_test: 'toefl', english_score: String(c.toefl_score) };
  if (c.ielts_score != null) return { english_test: 'ielts', english_score: String(c.ielts_score) };
  if (c.duolingo_score != null) return { english_test: 'duolingo', english_score: String(c.duolingo_score) };
  if (c.cambridge_level) return { english_test: 'cambridge', english_score: c.cambridge_level.toUpperCase() };
  return { english_test: null, english_score: null };
}
