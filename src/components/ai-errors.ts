/**
 * QA total: los códigos técnicos de /api/gala-ia («quota_check_failed», «no_filters»…) nunca llegan tal cual
 * al usuario. Los mensajes ya redactados en castellano pasan sin cambios.
 */
const AI_ERROR_TEXT: Record<string, string> = {
  auth_required: 'Tu sesión ha caducado. Vuelve a entrar para usar Gala IA.',
  invalid_request: 'No hemos entendido la petición. Escríbela de otra forma.',
  quota_check_failed: 'Gala IA no está disponible ahora mismo. Inténtalo en unos minutos.',
  no_filters: 'No hemos podido convertir tu búsqueda en filtros. Usa los filtros de abajo.',
  ai_unavailable: 'Gala IA no está disponible ahora mismo. Inténtalo en unos minutos.',
};

export function aiErrorText(error: unknown, fallback: string): string {
  if (typeof error !== 'string' || !error) return fallback;
  if (AI_ERROR_TEXT[error]) return AI_ERROR_TEXT[error];
  // Un código en snake_case sin traducir no se enseña: mensaje genérico.
  return /^[a-z_]+$/.test(error) ? fallback : error;
}
