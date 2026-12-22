'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useOptimistic, useRef, useState, useTransition, type DragEvent, type KeyboardEvent } from 'react';
import {
  AlertTriangle, ArrowDown, ArrowRightLeft, ArrowUp, CalendarClock, ChevronsUpDown, CircleCheck, Clock, Columns3, GripVertical, Hourglass,
  PauseCircle, Rows3, Search, X,
} from 'lucide-react';
import { useT } from '@/lib/i18n/client';
import { inputClass } from '@/components/ui';
import { moveCase } from '@/app/actions/agency-cases';
import { CASE_PHASES } from '@/lib/domain/agency-cases';
import {
  EMPTY_FILTERS, STALE_AFTER_DAYS, activeFilterCount, applyMove, filterCards, filterOptions, moveOptions, moveTarget, phaseIndex, sortCards,
  summarize, updatedText, type BoardCard, type BoardFilters, type PhaseId, type SortDir, type SortKey,
} from '@/lib/domain/agency-pipeline-board';
import type { ActionState } from '@/lib/domain/next-action';

/** Rampa ordinal de las 5 fases (tokens --color-phase-* en globals.css; validada en claro, oscuro y alto contraste). */
const PHASE_BG = ['bg-phase-1', 'bg-phase-2', 'bg-phase-3', 'bg-phase-4', 'bg-phase-5'] as const;
const phaseBg = (id: string) => PHASE_BG[Math.max(0, phaseIndex(id))];

const STATE_TONE: Record<ActionState, string> = {
  blocked: 'border-danger/50 bg-danger/10 text-danger',
  overdue: 'border-danger/50 bg-danger/10 text-danger',
  today: 'border-brass/50 bg-brass/10 text-brass',
  soon: 'border-brass/40 bg-brass/5 text-brass',
  ready: 'border-line-strong bg-surface-2 text-paper',
  waiting: 'border-line-strong bg-surface-2 text-muted',
  done: 'border-ok/40 bg-ok/10 text-ok',
};
const STATE_ICON: Record<ActionState, typeof Clock> = {
  blocked: AlertTriangle, overdue: AlertTriangle, today: Clock, soon: Clock, ready: Clock, waiting: Hourglass, done: CircleCheck,
};

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
const mono = (name: string | null | undefined) => {
  const p = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return p.length ? (p.length === 1 ? p[0][0] : p[0][0] + p[p.length - 1][0]).toUpperCase() : '?';
};

export type MoveMode = 'live' | 'demo' | 'readonly';

/**
 * Agency OS · tablero de procesos (cliente). Filtros, resumen, tablero por fases con arrastrar y soltar, menú «Mover»
 * (alternativa sin arrastrar, WCAG 2.2 · 2.5.7) y tabla ordenable. Cada movimiento llama a la MISMA acción de servidor
 * de siempre (moveCase: sesión, validación y RLS); aquí solo se adelanta en pantalla y se deshace si falla.
 * - live: guarda de verdad · demo: datos ficticios, el cambio solo se ve aquí · readonly: sin mover.
 */
export function PipelineWorkspace({ cards, closed, initialView, initialOwner = '', mode }: {
  cards: BoardCard[]; closed: number; initialView: 'board' | 'table'; initialOwner?: string; mode: MoveMode;
}) {
  const tx = useT();
  const uid = useId();
  const [view, setView] = useState(initialView);
  const owners0 = useMemo(() => filterOptions(cards).owners, [cards]);
  const [filters, setFilters] = useState<BoardFilters>({ ...EMPTY_FILTERS, owner: owners0.some(([id]) => id === initialOwner) ? initialOwner : '' });
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'priority', dir: 'asc' });
  const [demoCards, setDemoCards] = useState(cards);
  const base = mode === 'demo' ? demoCards : cards;
  const [shown, addMove] = useOptimistic(base, (state: BoardCard[], m: { id: string; to: PhaseId }) => applyMove(state, m.id, m.to));
  const [pendingId, setPendingId] = useOptimistic<string | null>(null);
  const [, startTransition] = useTransition();
  const [announce, setAnnounce] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overPhase, setOverPhase] = useState<PhaseId | null>(null);
  /** Tras mover con el menú, el foco vuelve al botón «Mover» de la tarjeta en su nueva columna. */
  const [focusReq, setFocusReq] = useState<{ id: string; phase: PhaseId } | null>(null);

  const options = useMemo(() => filterOptions(shown), [shown]);
  const visible = useMemo(() => filterCards(shown, filters), [shown, filters]);
  const stats = useMemo(() => summarize(visible), [visible]);
  const active = activeFilterCount(filters);
  const phaseLabel = (id: string) => tx(CASE_PHASES.find((p) => p.id === id)?.label ?? id);
  const set = (patch: Partial<BoardFilters>) => setFilters((f) => ({ ...f, ...patch }));

  function changeView(v: 'board' | 'table') {
    setView(v);
    if (mode !== 'live') return;
    const u = new URL(window.location.href);
    if (v === 'table') u.searchParams.set('view', 'table'); else u.searchParams.delete('view');
    window.history.replaceState(null, '', u);
  }

  function move(c: BoardCard, to: PhaseId) {
    const stage = moveTarget(c.stage, to);
    if (!stage || !c.movable || mode === 'readonly') return;
    setError(null);
    const done = `${tx('Movido a')} ${phaseLabel(to)}: ${c.athleteName} · ${c.institutionName}`;
    if (mode === 'demo') {
      setDemoCards((cs) => applyMove(cs, c.id, to));
      setAnnounce(done);
      return;
    }
    startTransition(async () => {
      addMove({ id: c.id, to });
      setPendingId(c.id);
      try {
        const fd = new FormData();
        fd.set('id', c.id);
        fd.set('stage', stage);
        await moveCase(fd);
        setAnnounce(done);
      } catch {
        // Sin permiso o error: la acción redirige con el aviso de la página y la tarjeta vuelve sola a su fase.
        setError(tx('No se ha podido mover el proceso: sigue en su fase anterior.'));
        // La tarjeta se vuelve a montar en su columna de antes: el foco va con ella.
        setFocusReq({ id: c.id, phase: c.phaseId });
      }
    });
  }

  const dragCard = dragId ? shown.find((c) => c.id === dragId) ?? null : null;
  const dropProps = (phase: PhaseId) => ({
    onDragOver: (e: DragEvent) => {
      if (!dragCard || !moveTarget(dragCard.stage, phase)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (overPhase !== phase) setOverPhase(phase);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverPhase((p) => (p === phase ? null : p));
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const c = dragCard ?? shown.find((x) => x.id === e.dataTransfer.getData('text/plain'));
      setDragId(null);
      setOverPhase(null);
      if (c) move(c, phase);
    },
  });

  const chips: { key: keyof BoardFilters; label: string }[] = [
    ...(filters.q.trim() ? [{ key: 'q' as const, label: `${tx('Texto')}: ${filters.q.trim()}` }] : []),
    ...(filters.sport ? [{ key: 'sport' as const, label: `${tx('Deporte')}: ${tx(options.sports.find(([id]) => id === filters.sport)?.[1] ?? filters.sport)}` }] : []),
    ...(filters.division ? [{ key: 'division' as const, label: `${tx('División')}: ${filters.division}` }] : []),
    ...(filters.owner ? [{ key: 'owner' as const, label: `${tx('Responsable')}: ${owners0.find(([id]) => id === filters.owner)?.[1] ?? ''}` }] : []),
    ...(filters.overdueOnly ? [{ key: 'overdueOnly' as const, label: tx('Solo acciones vencidas') }] : []),
  ];
  const clearOne = (k: keyof BoardFilters) => set({ [k]: k === 'overdueOnly' ? false : '' } as Partial<BoardFilters>);
  const selectCls = cx(inputClass, 'mt-1 py-2 pr-8');
  const label = 'text-[11px] font-bold uppercase tracking-[0.1em] text-muted';

  return (
    <div className="space-y-4">
      <Summary stats={stats} filtered={active > 0} tx={tx} />

      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-3 sm:p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[min(100%,16rem)] flex-[2_1_16rem]">
            <label htmlFor={`${uid}-q`} className={label}>{tx('Buscar')}</label>
            <div className="relative mt-1">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input id={`${uid}-q`} type="search" value={filters.q} onChange={(e) => set({ q: e.target.value })} autoComplete="off"
                placeholder={tx('Atleta o universidad')} className={cx(inputClass, 'py-2 pl-9')} />
            </div>
          </div>
          <label className="block min-w-0 flex-[1_1_9rem]"><span className={label}>{tx('Deporte')}</span>
            <select value={filters.sport} onChange={(e) => set({ sport: e.target.value })} className={selectCls}>
              <option value="">{tx('Todos')}</option>
              {options.sports.map(([id, name]) => <option key={id} value={id}>{tx(name)}</option>)}
            </select>
          </label>
          {options.divisions.length > 0 && (
            <label className="block min-w-0 flex-[1_1_8rem]"><span className={label}>{tx('División')}</span>
              <select value={filters.division} onChange={(e) => set({ division: e.target.value })} className={selectCls}>
                <option value="">{tx('Todas')}</option>
                {options.divisions.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
          )}
          {owners0.length > 0 && (
            <label className="block min-w-0 flex-[1_1_10rem]"><span className={label}>{tx('Responsable')}</span>
              <select value={filters.owner} onChange={(e) => set({ owner: e.target.value })} className={selectCls}>
                <option value="">{tx('Todos')}</option>
                {owners0.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 text-sm text-paper hover:border-brass">
            <input type="checkbox" checked={filters.overdueOnly} onChange={(e) => set({ overdueOnly: e.target.checked })} className="h-4 w-4 accent-danger" />
            {tx('Solo acciones vencidas')}
          </label>
          <div className="ml-auto flex rounded-full border border-line p-1 text-sm" role="group" aria-label={tx('Vista')}>
            {([['board', 'Tablero', Columns3], ['table', 'Tabla', Rows3]] as const).map(([v, l, Icon]) => (
              <button key={v} type="button" onClick={() => changeView(v)} aria-pressed={view === v}
                className={cx('inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 font-semibold', view === v ? 'bg-brass text-ink' : 'text-muted hover:text-paper')}>
                <Icon aria-hidden className="h-4 w-4" />{tx(l)}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p role="status" className="mr-1 text-xs tabular-nums text-faint">{tx(`Procesos visibles: ${visible.length} de ${shown.length}`)}</p>
          {chips.map((c) => (
            <button key={c.key} type="button" onClick={() => clearOne(c.key)} aria-label={`${tx('Quitar filtro')}: ${c.label}`}
              className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-full border border-brass/40 bg-brass/10 px-2.5 text-xs font-semibold text-brass hover:border-brass">
              <span className="truncate">{c.label}</span><X aria-hidden className="h-3.5 w-3.5 shrink-0" />
            </button>
          ))}
          {active > 0 && (
            <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="min-h-8 rounded-full px-2 text-xs font-semibold text-muted underline underline-offset-2 hover:text-paper">
              {tx('Limpiar filtros')}
            </button>
          )}
        </div>
        {mode === 'demo' && <p className="mt-2 text-xs text-faint">{tx('Ejemplo con datos ficticios: puedes arrastrar o usar «Mover», pero los cambios no se guardan.')}</p>}
      </div>

      {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
      <p aria-live="polite" className="sr-only">{announce}</p>
      {!visible.length && shown.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-muted">
          {tx('Ningún proceso coincide con los filtros.')}
          <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="font-semibold text-brass underline underline-offset-2">{tx('Limpiar filtros')}</button>
        </div>
      )}

      {view === 'table' ? (
        <CasesTable cards={sortCards(visible, sort.key, sort.dir)} sort={sort} tx={tx}
          onSort={(key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))}
          onReset={() => setSort({ key: 'priority', dir: 'asc' })} phaseLabel={phaseLabel} />
      ) : (
        <div tabIndex={0} role="region" aria-label={tx('Fases de los procesos (desplazable)')}
          className="overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass">
          <div className="grid snap-x auto-cols-[min(84vw,18rem)] grid-flow-col gap-3 sm:auto-cols-[minmax(17rem,1fr)]">
            {CASE_PHASES.map((p, i) => {
              const items = visible.filter((c) => c.phaseId === p.id).sort((a, b) => a.rank - b.rank);
              const target = overPhase === p.id;
              return (
                <section key={p.id} aria-labelledby={`${uid}-ph-${p.id}`} data-testid={`phase-${p.id}`} {...(mode !== 'readonly' ? dropProps(p.id) : {})}
                  className={cx('flex min-w-0 snap-start flex-col rounded-2xl bg-surface-2/70 ring-1 transition-colors', target ? 'bg-brass/5 ring-2 ring-brass' : 'ring-line/70')}>
                  <header className="relative overflow-hidden rounded-t-2xl px-3.5 pb-3 pt-4">
                    <span aria-hidden className={cx('absolute inset-x-0 top-0 h-1', PHASE_BG[i])} />
                    <div className="flex items-center justify-between gap-2">
                      <h2 id={`${uid}-ph-${p.id}`} className="flex min-w-0 items-baseline gap-2 text-[13px] leading-tight text-paper [overflow-wrap:anywhere]">
                        <span aria-hidden className="font-sans text-[11px] font-bold not-italic tabular-nums text-faint">{String(i + 1).padStart(2, '0')}</span>{tx(p.label)}
                      </h2>
                      <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-xs font-bold tabular-nums text-paper ring-1 ring-line">
                        <span aria-hidden>{items.length}</span><span className="sr-only">{`${items.length} ${tx(items.length === 1 ? 'proceso' : 'procesos')}`}</span>
                      </span>
                    </div>
                  </header>
                  {items.length ? (
                    <ul className="flex flex-1 flex-col gap-2.5 px-2.5 pb-2.5 sm:max-h-[min(70vh,46rem)] sm:overflow-y-auto sm:overscroll-contain">
                      {items.map((c) => (
                        <CaseCard key={c.id} c={c} mode={mode} tx={tx} pending={pendingId === c.id} dragging={dragId === c.id} phaseLabel={phaseLabel}
                          onMove={(to) => { setFocusReq({ id: c.id, phase: to }); move(c, to); }}
                          refocus={focusReq?.id === c.id && focusReq.phase === c.phaseId} onRefocused={() => setFocusReq(null)}
                          onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.id); setDragId(c.id); }}
                          onDragEnd={() => { setDragId(null); setOverPhase(null); }} />
                      ))}
                    </ul>
                  ) : (
                    <p className={cx('mx-2.5 mb-2.5 rounded-xl border border-dashed px-3 py-6 text-center text-sm', target ? 'border-brass text-brass' : 'border-line-strong text-faint')}>
                      {target ? tx('Suelta aquí para moverlo a esta fase.') : tx('Nada en esta fase.')}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {closed > 0 && (
        <p className="text-sm text-faint">
          {`${closed} ${tx(closed === 1 ? 'proceso cerrado' : 'procesos cerrados')} ${tx('(no aparecen aquí; los ves en la ficha de cada atleta).')}`}
        </p>
      )}
      {mode !== 'readonly' && (
        <p className="text-xs text-faint">{tx('Arrastra una tarjeta a otra fase o usa «Mover». Los procesos comprometidos se cambian desde su ficha.')}</p>
      )}
    </div>
  );
}

type Tx = (s: string) => string;

/* ───────────── Resumen: cifras clave y procesos por fase (barra segmentada + lista con los números) ───────────── */
function Summary({ stats, filtered, tx }: { stats: ReturnType<typeof summarize>; filtered: boolean; tx: Tx }) {
  const id = `${useId()}-por-fase`;
  const total = stats.byPhase.reduce((s, p) => s + p.count, 0);
  const kpis = [
    { k: 'En el tablero', v: stats.active, tone: 'text-paper', Icon: null },
    { k: 'Acción vencida', v: stats.overdue, tone: stats.overdue ? 'text-danger' : 'text-paper', Icon: stats.overdue ? AlertTriangle : null },
    { k: `Sin cambios en ${STALE_AFTER_DAYS} días`, v: stats.stale, tone: stats.stale ? 'text-warn' : 'text-paper', Icon: stats.stale ? PauseCircle : null },
    { k: 'Comprometidos', v: stats.committed, tone: 'text-paper', Icon: null },
  ];
  return (
    <section aria-label={tx('Resumen de los procesos')} className="grid gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
        {kpis.map(({ k, v, tone, Icon }) => (
          <div key={k} className="min-w-0">
            <dt className="flex items-center gap-1 text-[11px] font-bold uppercase leading-tight tracking-[0.1em] text-muted">
              {Icon && <Icon aria-hidden className={cx('h-3.5 w-3.5 shrink-0', tone)} />}{tx(k)}
            </dt>
            <dd className={cx('mt-1.5 font-display text-[2rem] leading-none tabular-nums sm:text-[2.25rem]', tone)}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="min-w-0">
        <p id={id} className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
          {tx('Procesos por fase')}{filtered && <span className="ml-1 font-semibold normal-case tracking-normal text-faint">· {tx('según los filtros')}</span>}
        </p>
        <div aria-hidden className="mt-2 flex h-2 gap-[2px] overflow-hidden rounded-full bg-surface-2">
          {stats.byPhase.map((p, i) => p.count > 0 && <span key={p.id} className={PHASE_BG[i]} style={{ flexGrow: p.count, flexBasis: 0 }} />)}
          {!total && <span className="flex-1" />}
        </div>
        <ol aria-labelledby={id} className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-5">
          {stats.byPhase.map((p, i) => (
            <li key={p.id} className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden className={cx('h-2.5 w-2.5 shrink-0 rounded-[3px]', PHASE_BG[i])} />
              <span className="min-w-0 truncate text-muted">{tx(p.label)}</span>
              <span className="ml-auto font-semibold tabular-nums text-paper sm:ml-1">{p.count}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ───────────── Tarjeta ───────────── */
function CaseCard({ c, mode, tx, pending, dragging, phaseLabel, onMove, onDragStart, onDragEnd, refocus, onRefocused }: {
  c: BoardCard; mode: MoveMode; tx: Tx; pending: boolean; dragging: boolean; phaseLabel: (id: string) => string;
  onMove: (to: PhaseId) => void; onDragStart: (e: DragEvent) => void; onDragEnd: () => void; refocus: boolean; onRefocused: () => void;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const canMove = mode !== 'readonly' && c.movable;
  const opts = canMove ? moveOptions(c.stage) : [];
  const Icon = STATE_ICON[c.state];
  const mine = c.actor === 'agent' && c.state !== 'done';
  const late = c.state === 'overdue';
  const close = (focus = false) => { setOpen(false); if (focus) trigger.current?.focus(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(true); } };
  useEffect(() => {
    if (!refocus) return;
    trigger.current?.focus();
    onRefocused();
  }, [refocus, onRefocused]);

  return (
    <li data-testid="case-card" data-state={c.state} draggable={canMove && opts.length > 0} onDragStart={onDragStart} onDragEnd={onDragEnd}
      aria-busy={pending || undefined} onKeyDown={open ? onKey : undefined}
      className={cx('group relative rounded-xl border bg-surface p-3.5 shadow-[0_1px_2px_rgb(15_26_20/0.05)] transition hover:shadow-md',
        c.state === 'blocked' || late ? 'border-danger/40' : 'border-line hover:border-brass/50', dragging && 'opacity-50', canMove && 'cursor-grab active:cursor-grabbing',
        pending && 'animate-pulse')}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-night font-display text-sm text-lime">{mono(c.athleteName)}</span>
        <div className="min-w-0 flex-1">
          <Link href={`/app/pipeline/${c.id}`} draggable={false} className="block truncate font-semibold leading-snug text-paper hover:text-brass">{c.athleteName}</Link>
          <p className="truncate text-sm text-muted">{c.institutionName}</p>
        </div>
        {canMove && <GripVertical aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-faint opacity-60 group-hover:opacity-100" />}
      </div>

      {(c.sportName || c.division || c.gradYear) && (
        <p className="mt-2.5 flex flex-wrap gap-1 text-[11px] font-semibold">
          {c.sportName && <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-muted">{tx(c.sportName)}</span>}
          {c.division && <span className="rounded-md border border-brass/30 px-1.5 py-0.5 text-brass">{c.division}</span>}
          {c.gradYear && <span className="rounded-md bg-surface-2 px-1.5 py-0.5 tabular-nums text-muted">{`${tx('Promoción')} ${c.gradYear}`}</span>}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide', STATE_TONE[c.state])}>
          <Icon className="h-3 w-3" aria-hidden />{tx(c.stateLabel)}
        </span>
        <span className="text-xs text-muted">{tx(c.turnLabel)}</span>
      </div>
      <p className="mt-2 flex gap-2 text-sm font-semibold leading-snug text-paper"><span aria-hidden className="text-brass">→</span><span data-testid="next-action">{tx(c.action)}</span></p>
      {c.blocker && <p className="mt-1 text-xs text-danger" data-testid="blocker">{tx(c.blocker)}</p>}
      {c.dueLabel && (
        <p className={cx('mt-1 flex items-center gap-1.5 text-xs', late ? 'font-semibold text-danger' : 'text-faint')}>
          {late ? <AlertTriangle aria-hidden className="h-3.5 w-3.5 shrink-0" /> : <CalendarClock aria-hidden className="h-3.5 w-3.5 shrink-0" />}
          {late && <span className="sr-only">{tx('Vencido')}: </span>}{tx(c.dueLabel)}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2.5 text-[11px] text-faint">
        {c.ownerName && (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[9px] font-bold text-muted">{mono(c.ownerName)}</span>
            <span className="sr-only">{tx('Responsable')}: </span><span className="truncate text-muted">{c.ownerName}</span>
          </span>
        )}
        <time dateTime={c.updatedAt} className="tabular-nums">{tx(updatedText(c.daysSinceUpdate))}</time>
        {c.stale && (
          <span className="inline-flex items-center gap-1 rounded-full bg-warn/10 px-1.5 py-0.5 font-bold text-warn">
            <PauseCircle aria-hidden className="h-3 w-3" />{tx('Parado')}<span className="sr-only">{` (${tx(`Sin cambios en ${STALE_AFTER_DAYS} días`)})`}</span>
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Link href={c.cta.href} data-testid="case-cta" draggable={false}
          className={cx('inline-flex min-h-10 min-w-0 flex-1 items-center justify-center rounded-full px-3 text-center text-sm font-semibold',
            mine ? 'bg-brass text-ink hover:bg-brass-soft' : 'border border-line-strong text-paper hover:border-brass')}>
          {tx(c.cta.label)}
        </Link>
        {opts.length > 0 && (
          <button ref={trigger} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={`${uid}-move`}
            aria-label={`${tx('Mover')} ${c.athleteName} (${c.institutionName})`}
            className={cx('inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold', open ? 'border-brass text-brass' : 'border-line-strong text-muted hover:border-brass hover:text-paper')}>
            <ArrowRightLeft aria-hidden className="h-4 w-4" />{tx('Mover')}
          </button>
        )}
      </div>
      {opts.length > 0 && (
        <div id={`${uid}-move`} hidden={!open} className="mt-2 rounded-xl bg-surface-2 p-2">
          <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-muted">{tx('Mover a la fase')}</p>
          <ul className="grid gap-0.5">
            {opts.map((o) => (
              <li key={o.phaseId}>
                <button type="button" onClick={() => { close(true); onMove(o.phaseId); }}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm text-paper hover:bg-surface focus-visible:bg-surface">
                  <span aria-hidden className={cx('h-2.5 w-2.5 shrink-0 rounded-full', phaseBg(o.phaseId))} />{phaseLabel(o.phaseId)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/* ───────────── Tabla ordenable ───────────── */
function CasesTable({ cards, sort, onSort, onReset, tx, phaseLabel }: {
  cards: BoardCard[]; sort: { key: SortKey; dir: SortDir }; onSort: (k: SortKey) => void; onReset: () => void; tx: Tx; phaseLabel: (id: string) => string;
}) {
  const cols: { label: string; key?: SortKey }[] = [
    { label: 'Atleta', key: 'athlete' }, { label: 'Universidad', key: 'institution' }, { label: 'Fase', key: 'phase' }, { label: 'Siguiente acción' },
    { label: 'Quién' }, { label: 'Plazo', key: 'due' }, { label: 'Último cambio', key: 'updated' }, { label: 'Responsable' },
  ];
  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center gap-2 text-xs text-faint">
        {sort.key === 'priority' ? tx('Ordenado por prioridad: lo bloqueado y lo vencido, primero.') : (
          <>{tx('Ordenado por una columna.')}<button type="button" onClick={onReset} className="font-semibold text-brass underline underline-offset-2">{tx('Volver al orden por prioridad')}</button></>
        )}
      </p>
      <div tabIndex={0} role="region" aria-label={tx('Tabla de procesos (desplazable)')}
        className="max-h-[70vh] overflow-auto rounded-[var(--radius-card)] border border-line bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass">
        <table className="data-table w-full min-w-[1040px] border-separate border-spacing-0 text-left text-sm">
          <thead className="text-xs">
            <tr>
              {cols.map(({ label, key }) => {
                const on = key && sort.key === key;
                const SortIcon = on ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown;
                return (
                  <th key={label} scope="col" aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className="sticky top-0 z-10 whitespace-nowrap border-b border-line px-4 py-3">
                    {key ? (
                      <button type="button" onClick={() => onSort(key)} className="inline-flex items-center gap-1 uppercase tracking-[0.06em] hover:text-paper">
                        {tx(label)}<SortIcon aria-hidden className={cx('h-3.5 w-3.5', !on && 'opacity-50')} />
                      </button>
                    ) : tx(label)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {cards.map((c) => {
              const late = c.state === 'overdue';
              return (
                <tr key={c.id} className="align-top">
                  <td className="border-b border-line px-4 py-3">
                    <Link href={`/app/pipeline/${c.id}`} className="font-semibold text-paper hover:text-brass">{c.athleteName}</Link>
                    <span className="block text-xs text-faint">{[c.sportName ? tx(c.sportName) : null, c.gradYear ? `${tx('Promoción')} ${c.gradYear}` : null].filter(Boolean).join(' · ')}</span>
                  </td>
                  <td className="border-b border-line px-4 py-3 text-muted">
                    {c.institutionName}{c.division && <span className="ml-1.5 whitespace-nowrap rounded-md border border-brass/30 px-1.5 py-0.5 text-[11px] font-semibold text-brass">{c.division}</span>}
                  </td>
                  <td className="whitespace-nowrap border-b border-line px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-paper"><span aria-hidden className={cx('h-2.5 w-2.5 rounded-full', phaseBg(c.phaseId))} />{phaseLabel(c.phaseId)}</span>
                  </td>
                  <td className="border-b border-line px-4 py-3 text-paper">{tx(c.action)}{c.blocker && <span className="block text-xs text-danger">{tx(c.blocker)}</span>}</td>
                  <td className="whitespace-nowrap border-b border-line px-4 py-3 text-muted">{tx(c.actorLabel)}</td>
                  <td className={cx('whitespace-nowrap border-b border-line px-4 py-3', late ? 'font-semibold text-danger' : 'text-muted')}>
                    {c.dueLabel ? <span className="inline-flex items-center gap-1">{late && <AlertTriangle aria-hidden className="h-3.5 w-3.5" />}{tx(c.dueLabel)}</span> : '—'}
                  </td>
                  <td className="whitespace-nowrap border-b border-line px-4 py-3 text-muted">
                    <time dateTime={c.updatedAt}>{tx(updatedText(c.daysSinceUpdate))}</time>
                    {c.stale && <span className="ml-1.5 rounded-full bg-warn/10 px-1.5 py-0.5 text-[11px] font-bold text-warn">{tx('Parado')}</span>}
                  </td>
                  <td className="whitespace-nowrap border-b border-line px-4 py-3 text-muted">{c.ownerName ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
