export type HealthDb = 'ok' | 'down' | 'not_configured';

/**
 * Código HTTP de /api/health. Sin Supabase configurado las páginas fallan, así que el monitor tiene que verlo:
 * antes «not_configured» respondía 200 «ok» mientras la web daba error 500.
 */
export const healthHttpStatus = (db: HealthDb): 200 | 503 => (db === 'ok' ? 200 : 503);
