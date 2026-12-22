/**
 * Búsqueda universal (Ctrl/⌘ + K), dic-2026: reglas puras de la paleta. Qué se busca, cómo se limpia el texto,
 * en qué orden salen los grupos y cómo se mueve la selección con el teclado.
 * Los datos los trae /api/search con la sesión de quien busca (la RLS decide qué existe para él); aquí no hay datos.
 */

export const MIN_QUERY = 2;
export const PER_GROUP = 5;

export type GroupId = 'nav' | 'athletes' | 'opportunities' | 'universities' | 'organizations' | 'lists';
export type RemoteGroupId = Exclude<GroupId, 'nav' | 'athletes'>;
export const GROUP_ORDER: readonly GroupId[] = ['nav', 'athletes', 'opportunities', 'universities', 'organizations', 'lists'];
export const REMOTE_GROUPS: readonly RemoteGroupId[] = ['opportunities', 'universities', 'organizations', 'lists'];
export const GROUP_LABEL: Record<GroupId, string> = {
  nav: 'Navegación', athletes: 'Atletas', opportunities: 'Oportunidades', universities: 'Universidades', organizations: 'Organizaciones', lists: 'Listas',
};

/** Un resultado: destino, texto, detalle opcional, icono (solo navegación) y sección de la app a la que pertenece. */
export interface SearchHit { href: string; label: string; desc?: string; icon?: string; section?: string }
/** Resultado de un grupo remoto: ok=false si la consulta falló (se dice, no se esconde); note = aviso del grupo. */
export interface RemoteGroup { items: SearchHit[]; ok: boolean; note?: 'catalog_empty' }
export type RemoteResults = Partial<Record<RemoteGroupId, RemoteGroup>>;

/**
 * Texto que se manda a la base de datos: sin comodines ni caracteres de filtro de PostgREST (%, _, coma, paréntesis,
 * asterisco, barra invertida), espacios colapsados y máx. 60 caracteres. Menos de 2 letras → '' (no se busca).
 */
export function cleanQuery(q: unknown): string {
  if (typeof q !== 'string') return '';
  const t = q.replace(/[%_,()*\\:"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
  return t.length >= MIN_QUERY ? t : '';
}

/** Minúsculas y sin tildes, para buscar «Becas» con «becas» o «Lucía» con «lucia». */
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Filtra destinos o personas por su texto (nombre, descripción y sección). Sin texto, devuelve la lista tal cual. */
export function matchLocal<T extends { label: string; desc?: string; section?: string }>(items: readonly T[], q: string, limit = PER_GROUP): T[] {
  const t = norm(q.trim());
  if (!t) return items.slice(0, limit);
  const words = t.split(' ').filter(Boolean);
  const hay = (i: T) => norm(`${i.label} ${i.desc ?? ''} ${i.section ?? ''}`);
  const label = (i: T) => norm(i.label);
  // Primero lo que empieza por el texto en el nombre; después el resto que contiene todas las palabras.
  const hits = items.filter((i) => words.every((w) => hay(i).includes(w)));
  return [...hits.filter((i) => label(i).startsWith(t)), ...hits.filter((i) => !label(i).startsWith(t))].slice(0, limit);
}

/**
 * Oportunidades que salen en la búsqueda: con el plazo abierto o sin plazo (las vencidas no), igual que /app/opportunities.
 * Formato del `.or()` de PostgREST; la fecha es el día UTC de `today`.
 */
export const openDeadlineFilter = (today: Date = new Date()) => `deadline.is.null,deadline.gte.${today.toISOString().slice(0, 10)}`;
/** Organizaciones que salen en la búsqueda: verificadas y activas (ni suspendidas, ni comprometidas, ni cerradas). */
export const SEARCHABLE_ORG = { verification_status: 'verified', org_status: 'active' } as const;

/** Qué grupos remotos tiene sentido pedir para cada cuenta (las listas son de agentes, marcas y staff). */
export function remoteGroupsFor(roles: readonly string[], hasRecruitOrg: boolean): RemoteGroupId[] {
  const lists = hasRecruitOrg || roles.some((r) => ['agent', 'brand', 'coach', 'university'].includes(r));
  return REMOTE_GROUPS.filter((g) => g !== 'lists' || lists);
}

export interface Group { id: GroupId; label: string; items: (SearchHit & { optionId: string })[]; note?: 'catalog_empty' | 'error' | 'no_match' }

/**
 * Grupos en orden fijo, con un máximo por grupo. Un grupo vacío no sale, salvo que tenga algo que decir:
 * catálogo de universidades aún vacío o consulta que ha fallado (se avisa en lugar de fingir «sin resultados»).
 */
export function buildGroups(input: { nav: SearchHit[]; athletes: SearchHit[]; remote?: RemoteResults; searched: boolean }, perGroup = PER_GROUP): Group[] {
  const out: Group[] = [];
  for (const id of GROUP_ORDER) {
    const src: SearchHit[] | undefined = id === 'nav' ? input.nav : id === 'athletes' ? input.athletes : input.remote?.[id]?.items;
    const remote = id === 'nav' || id === 'athletes' ? null : input.remote?.[id];
    const items = (src ?? []).slice(0, perGroup).map((h, i) => ({ ...h, optionId: `palette-${id}-${i}` }));
    let note: Group['note'];
    if (remote && !remote.ok) note = 'error';
    else if (remote?.note === 'catalog_empty' && !items.length) note = 'catalog_empty';
    if (!items.length && !note) continue;
    if (!input.searched && id !== 'nav' && id !== 'athletes') continue;
    out.push({ id, label: GROUP_LABEL[id], items, note });
  }
  return out;
}

/** Avisos de grupo (no son opciones): qué dicen, para enseñarlos y para anunciarlos en el estado de la búsqueda. */
export const NOTE_TEXT: Record<'catalog_empty' | 'error', string> = {
  catalog_empty: 'El catálogo de universidades aún no está cargado.',
  error: 'No se ha podido buscar aquí. Prueba de nuevo en un momento.',
};
/** Avisos que tiene que oír quien usa lector de pantalla, en el orden de los grupos. */
export function groupNotices(groups: readonly Group[]): { group: GroupId; text: string }[] {
  return groups.flatMap((g) => (g.note === 'error' || g.note === 'catalog_empty' ? [{ group: g.id, text: NOTE_TEXT[g.note] }] : []));
}

/** Clave de la opción «Preguntar a Gala IA» (siempre la última). */
export const ASK_IA_KEY = 'ask-ia';
/** Clave estable de cada opción (grupo + destino), en el orden de las flechas. */
export const optionKeys = (groups: readonly Group[]) => groups.flatMap((g) => g.items.map((it) => `${g.id}:${it.href}`));
/**
 * Índice de la opción activa a partir de su clave: si llegan resultados nuevos, la opción que la persona eligió sigue
 * activa aunque cambie de posición; si ya no está, la primera. -1 sin opciones.
 */
export function activeIndex(keys: readonly string[], key: string | null): number {
  if (!keys.length) return -1;
  const i = key == null ? -1 : keys.indexOf(key);
  return i >= 0 ? i : 0;
}

/** Opciones en el orden en que se recorren con las flechas (los avisos de grupo no son opciones). */
export const flatOptions = (groups: readonly Group[]) => groups.flatMap((g) => g.items);

/** Flecha abajo/arriba con vuelta al principio/final; `extra` = opciones al final (p. ej. «Preguntar a Gala IA»). */
export function moveSelection(current: number, delta: 1 | -1, total: number): number {
  if (total <= 0) return 0;
  return (current + delta + total) % total;
}
