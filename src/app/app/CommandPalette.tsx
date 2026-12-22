'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase, Building2, CornerDownLeft, GraduationCap, ListChecks, Loader2, Search, Sparkles } from 'lucide-react';
import { NavIcon } from '@/components/NavIcon';
import { useT } from '@/lib/i18n/client';
import type { IconName, NavItem, NavMode } from '@/lib/domain/navigation';
import { initials } from '@/lib/domain/discover-view';
import {
  ASK_IA_KEY, GROUP_LABEL, NOTE_TEXT, activeIndex, buildGroups, cleanQuery, flatOptions, groupNotices, matchLocal, moveSelection, optionKeys,
  type GroupId, type RemoteGroup, type RemoteGroupId, type RemoteResults, type SearchHit,
} from '@/lib/domain/universal-search';

/** Resultado de búsqueda global: una función de la plataforma o una persona/entidad del usuario (p. ej. sus atletas). */
export interface SearchEntity { href: string; label: string; desc?: string; kind: string }

type Cached = { results: RemoteResults; failed: boolean };
const GROUP_ICON: Partial<Record<GroupId, ComponentType<{ className?: string; 'aria-hidden'?: boolean }>>> = {
  opportunities: Briefcase, universities: GraduationCap, organizations: Building2, lists: ListChecks,
};
const DEBOUNCE_MS = 250;

/** Filtra los resultados de ejemplo del probador como lo haría el servidor (sin red). */
function filterDemo(demo: RemoteResults, term: string): RemoteResults {
  const out: RemoteResults = {};
  for (const [id, g] of Object.entries(demo) as [RemoteGroupId, RemoteGroup][]) out[id] = { ...g, items: matchLocal(g.items, term) };
  return out;
}

/**
 * Búsqueda universal (Ctrl/⌘ + K). Locales: funciones del modo del usuario y, para agentes, sus atletas (ya cargados
 * por el servidor con su RLS). Remotos (desde 2 letras, con espera de 250 ms): oportunidades publicadas, catálogo de
 * universidades, organizaciones verificadas y listas, vía /api/search con la sesión de quien busca.
 * Patrón combobox + listbox con grupos: el foco se queda en el campo y las flechas mueven la opción activa.
 * La opción activa se guarda por su clave (grupo + destino), no por posición: si llegan resultados, no salta a otra.
 */
export function CommandPalette({ mode, people = [], remote = true, demo }: {
  mode: NavMode; people?: SearchEntity[];
  /** false = solo funciones y atletas locales (sin /api/search). */
  remote?: boolean;
  /** Probador: resultados ficticios filtrados en el navegador, sin llamar al servidor. */
  demo?: RemoteResults;
}) {
  const tx = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [selKey, setSelKey] = useState<string | null>(null);
  const [cache, setCache] = useState<Record<string, Cached>>({});
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const remoteOn = remote || !!demo;

  const navItems = useMemo(() => {
    const out: SearchHit[] = [];
    const seen = new Set<string>();
    const add = (i: NavItem, section: string) => { if (!seen.has(i.href)) { seen.add(i.href); out.push({ href: i.href, label: i.label, desc: i.desc, icon: i.icon, section }); } };
    for (const p of mode.primary) { add(p, mode.label); p.children?.forEach((c) => add(c, p.label)); }
    mode.more.forEach((i) => add(i, tx('Más')));
    mode.extra.forEach((i) => add(i, tx('Herramientas')));
    return out;
  }, [mode, tx]);
  const athleteItems = useMemo(() => people.map((p): SearchHit => ({ href: p.href, label: p.label, desc: p.desc, section: p.kind })), [people]);

  const term = cleanQuery(q);
  const cached = term ? cache[term] : undefined;
  const hasCached = !!cached;
  const loading = remote && !demo && !!term && !cached;
  const remoteResults = demo ? (term ? filterDemo(demo, term) : undefined) : cached?.results;
  const groups = useMemo(() => buildGroups({
    nav: matchLocal(navItems, q, q.trim() ? 6 : 8),
    athletes: matchLocal(athleteItems, q, 5),
    remote: remoteResults,
    searched: !!term && remoteOn,
  }, 8), [navItems, athleteItems, q, remoteResults, term, remoteOn]);
  const options = flatOptions(groups);
  const askIa = q.trim().length > 0;
  const keys = [...optionKeys(groups), ...(askIa ? [ASK_IA_KEY] : [])];
  const total = keys.length;
  const active = activeIndex(keys, selKey);
  const activeId = active < 0 ? undefined : active < options.length ? options[active].optionId : 'palette-ask-ia';
  const select = (i: number) => setSelKey(keys[i] ?? null);
  const failed = !!cached?.failed;

  // Búsqueda remota con espera; cada letra nueva cancela la petición anterior. Resultados guardados por texto.
  useEffect(() => {
    if (!open || !term || demo || !remote || hasCached) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch('/api/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: term }), signal: ctrl.signal });
        if (!r.ok) throw new Error(String(r.status));
        const j = (await r.json()) as { results?: RemoteResults };
        setCache((c) => ({ ...c, [term]: { results: j.results ?? {}, failed: false } }));
      } catch {
        if (!ctrl.signal.aborted) setCache((c) => ({ ...c, [term]: { results: {}, failed: true } }));
      }
    }, DEBOUNCE_MS);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [open, term, demo, remote, hasCached]);

  const close = useCallback(() => {
    setOpen(false);
    setQ('');
    setSelKey(null);
    // Un fallo no se queda guardado: al volver a abrir se reintenta.
    setCache((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => !v.failed)));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (open) close(); else setOpen(true); }
      if (e.key === 'Escape' && open) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);
  // Foco: al abrir va al campo; al cerrar vuelve a donde estaba (teclado y lectores de pantalla).
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) { opener.current = document.activeElement as HTMLElement | null; setTimeout(() => input.current?.focus(), 0); }
    else opener.current?.focus?.();
  }, [open]);
  // El foco no sale del diálogo: si algo lo saca (p. ej. un clic en una zona sin foco), vuelve al campo.
  useEffect(() => {
    if (!open) return;
    const onFocusIn = (e: FocusEvent) => { if (panel.current && !panel.current.contains(e.target as Node)) input.current?.focus(); };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [open]);
  // La opción activa siempre a la vista al moverse con las flechas.
  useEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeId]);

  function go(href: string) {
    close();
    router.push(href);
  }
  const iaHref = `/app/ia?q=${encodeURIComponent(q.trim())}`;
  const count = options.length;
  // Lo que oye un lector de pantalla: el recuento y también los avisos de grupo (fallo o catálogo vacío), que no son opciones.
  const notices = groupNotices(groups).map((n) => `${tx(GROUP_LABEL[n.group])}: ${tx(n.text)}`);
  const status = !q.trim() ? ''
    : loading ? tx('Buscando en la plataforma…')
    : failed ? tx('No se ha podido buscar en la plataforma. Prueba de nuevo en un momento.')
    : [count ? `${count} ${count === 1 ? tx('resultado') : tx('resultados')}` : tx('Sin coincidencias'), ...notices].join('. ');

  const optionClass = (on: boolean) => `flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left ${on ? 'bg-brass/10 ring-1 ring-inset ring-brass/30' : 'hover:bg-surface-2'}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="hidden h-9 w-full max-w-md items-center gap-2 rounded-xl border border-line bg-surface/70 px-3 text-left text-[13px] text-faint transition-colors hover:border-brass/40 hover:text-muted md:flex"
      >
        <Search className="h-4 w-4" aria-hidden />
        <span className="flex-1 truncate">{people.length ? tx('Buscar atleta o función…') : remoteOn ? tx('Buscar oportunidades, universidades o funciones…') : tx('Buscar una función: becas, documentos, mensajes…')}</span>
        <kbd className="rounded-md border border-line-strong px-1.5 py-0.5 text-xs text-faint">Ctrl K</kbd>
      </button>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-surface md:hidden" aria-label={tx('Buscar')}>
        <Search className="h-5 w-5" aria-hidden />
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[8vh] sm:px-4 sm:pt-[12vh]" role="dialog" aria-modal="true" aria-label={tx('Búsqueda universal')}>
          <button type="button" tabIndex={-1} className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-label={tx('Cerrar')} onClick={close} />
          <div ref={panel} onMouseDown={(e) => { if (e.target !== input.current) e.preventDefault(); }}
            className="relative flex max-h-[80dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[var(--shadow-premium)]">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="h-4 w-4 shrink-0 text-faint" aria-hidden />
              <input
                ref={input}
                value={q}
                onChange={(e) => { setQ(e.target.value); setSelKey(null); }}
                onKeyDown={(e) => {
                  // Inicio/Fin se quedan para mover el cursor dentro del texto (comportamiento normal de un campo).
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); select(moveSelection(Math.max(active, 0), e.key === 'ArrowDown' ? 1 : -1, total)); }
                  if (e.key === 'Tab') e.preventDefault();
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (active >= 0 && active < options.length) go(options[active].href);
                    else if (askIa) go(iaHref);
                  }
                }}
                placeholder={people.length ? tx('Atleta, oportunidad, universidad o lo que quieres hacer…') : tx('Oportunidad, universidad, organización o lo que quieres hacer…')}
                className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-paper placeholder:text-faint focus:outline-none"
                aria-label={tx('Buscar')}
                role="combobox"
                aria-expanded={total > 0}
                aria-controls="palette-results"
                aria-autocomplete="list"
                aria-activedescendant={activeId}
                autoComplete="off"
                spellCheck={false}
              />
              {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-faint motion-reduce:animate-none" aria-hidden />}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {q.trim() && !term && remoteOn && (
                <p className="px-5 pt-3 text-xs text-faint">{tx('Escribe al menos 2 letras para buscar también oportunidades, universidades, organizaciones y listas.')}</p>
              )}
              {failed && <p className="mx-3 mt-3 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">{tx('No se ha podido buscar en la plataforma. Prueba de nuevo en un momento.')}</p>}
              <div id="palette-results" role="listbox" aria-label={tx('Resultados')} className="p-2">
                {groups.map((g) => {
                  const Icon = GROUP_ICON[g.id];
                  return (
                    <div key={g.id} role="group" aria-label={tx(GROUP_LABEL[g.id])} className="pb-1">
                      <div aria-hidden className="flex items-center justify-between px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
                        <span>{tx(GROUP_LABEL[g.id])}</span>
                      </div>
                      {g.note && (
                        <p aria-hidden className="px-3 py-1.5 text-xs text-muted">
                          {g.note === 'catalog_empty' || g.note === 'error' ? tx(NOTE_TEXT[g.note]) : null}
                        </p>
                      )}
                      {g.items.map((r) => {
                        const i = options.findIndex((o) => o.optionId === r.optionId);
                        const on = i === active;
                        return (
                          <div key={r.optionId} id={r.optionId} role="option" aria-selected={on}
                            onMouseDown={(e) => e.preventDefault()} onMouseMove={() => { if (!on) select(i); }} onClick={() => go(r.href)}
                            className={optionClass(on)}>
                            {g.id === 'nav' && r.icon ? (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-brass"><NavIcon name={r.icon as IconName} className="h-4 w-4" /></span>
                            ) : g.id === 'athletes' ? (
                              <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-night font-display text-xs font-bold text-lime">{initials(r.label)}</span>
                            ) : (
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-brass">{Icon && <Icon className="h-4 w-4" aria-hidden />}</span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm text-paper">
                                {r.label}
                                {r.section && <span className="text-xs text-faint"> · {r.section}</span>}
                              </span>
                              {r.desc && <span className="block truncate text-xs text-muted">{r.desc}</span>}
                            </span>
                            {on && <CornerDownLeft className="h-4 w-4 shrink-0 text-faint" aria-hidden />}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
                {loading && (
                  <p aria-hidden className="flex items-center gap-2 px-3 py-2 text-xs text-faint">
                    <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />{tx('Buscando en la plataforma…')}
                  </p>
                )}
                {askIa && (
                  <div role="group" aria-label={tx('Gala IA')} className="mt-1 border-t border-line pt-2">
                    <div id="palette-ask-ia" role="option" aria-selected={active === options.length}
                      onMouseDown={(e) => e.preventDefault()} onMouseMove={() => { if (active !== options.length) select(options.length); }} onClick={() => go(iaHref)}
                      className={optionClass(active === options.length)}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brass/15 text-brass"><Sparkles className="h-4 w-4" aria-hidden /></span>
                      <span className="min-w-0 flex-1 truncate text-sm text-paper">{tx('Preguntar a Gala IA:')} «{q.trim()}»</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <p role="status" aria-live="polite" className="sr-only">{status}</p>
            <div className="hidden items-center gap-4 border-t border-line bg-surface-2/60 px-4 py-2 text-[11px] text-faint sm:flex">
              <span><kbd className="rounded border border-line-strong px-1">↑</kbd> <kbd className="rounded border border-line-strong px-1">↓</kbd> {tx('para moverte')}</span>
              <span><kbd className="rounded border border-line-strong px-1">↵</kbd> {tx('para abrir')}</span>
              <span><kbd className="rounded border border-line-strong px-1">Esc</kbd> {tx('para cerrar')}</span>
              {remoteOn && <span className="ml-auto">{tx('Solo ves lo que tu cuenta puede ver.')}</span>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
