/**
 * Documentos imprimibles (Sports CV, memo de decisión): el atleta que pide el enlace, o el primero si no pide ninguno.
 * Si el enlace pide uno que ya no gestionas (enlace antiguo, acceso retirado), nada: nunca el documento de otro hijo.
 */
export function pickPrintAthlete<T extends { id: string }>(athletes: readonly T[], requested: string | undefined): T | null {
  if (requested) return athletes.find((a) => a.id === requested) ?? null;
  return athletes[0] ?? null;
}
