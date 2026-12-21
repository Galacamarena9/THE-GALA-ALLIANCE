'use client';

import { useState } from 'react';
import { cx } from '@/components/ui';

/**
 * Gráficos del simulador financiero (SVG/HTML propios, sin librerías).
 * Reglas: una sola escala por gráfico, color = identidad fija (series-1 familia, 2 ayuda confirmada, 3 ayuda estimada),
 * el texto siempre en tinta de texto, nunca en el color de la serie; toda cifra está también en la tabla.
 */
export type Fmt = (n: number) => string;

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export interface RangeRow { label: string; low: number; mid: number; high: number }

/**
 * Lo que paga la familia cada año: barra de rango del escenario optimista (abajo) al prudente (arriba)
 * y punto en el esperado. Una sola serie (la familia): sin leyenda, el título lo dice.
 */
export function YearRangeChart({ rows, fmt, compact, names, ariaLabel }: {
  rows: RangeRow[];
  fmt: Fmt;
  compact: Fmt;
  names: { low: string; mid: string; high: string };
  ariaLabel: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const W = 560, H = 220, L = 52, R = 12, T = 22, B = 28;
  const pw = W - L - R, ph = H - T - B;
  const max = niceMax(Math.max(1, ...rows.map((r) => r.high)));
  const y = (v: number) => T + ph - (Math.max(0, v) / max) * ph;
  const band = pw / Math.max(1, rows.length);
  const bw = Math.min(24, band * 0.4);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const cur = active == null ? null : rows[active];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={ariaLabel}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
            <text x={L - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-faint text-[11px] tabular-nums">{compact(t)}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cx0 = L + band * i + band / 2;
          const top = y(r.high), bottom = y(r.low);
          const isActive = active === i;
          const labelled = i === 0 || i === rows.length - 1;
          return (
            <g key={r.label}>
              {isActive && <rect x={L + band * i + 2} y={T} width={band - 4} height={ph} rx={6} fill="var(--color-surface-2)" />}
              <rect x={cx0 - bw / 2} y={top} width={bw} height={Math.max(4, bottom - top)} rx={4} fill="var(--color-series-1)" fillOpacity={0.28} />
              <circle cx={cx0} cy={y(r.mid)} r={5} fill="var(--color-series-1)" stroke="var(--color-surface)" strokeWidth={2} />
              {labelled && <text x={cx0} y={top - 8} textAnchor="middle" className="fill-paper text-[11px] font-medium tabular-nums">{compact(r.mid)}</text>}
              <text x={cx0} y={H - 8} textAnchor="middle" className="fill-faint text-[11px]">{r.label}</text>
              <rect
                x={L + band * i}
                y={T}
                width={band}
                height={ph}
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={`${r.label}: ${names.mid} ${fmt(r.mid)} · ${names.high} ${fmt(r.high)} · ${names.low} ${fmt(r.low)}`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="cursor-default outline-none"
              />
            </g>
          );
        })}
      </svg>
      {cur && active != null && (
        <div
          className="pointer-events-none absolute top-1 z-10 min-w-40 -translate-x-1/2 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs shadow-lg"
          style={{ left: `${((L + band * active + band / 2) / W) * 100}%` }}
          role="status"
        >
          <p className="mb-1 text-faint">{cur.label}</p>
          {([[cur.mid, names.mid], [cur.high, names.high], [cur.low, names.low]] as const).map(([v, n]) => (
            <p key={n} className="flex items-baseline justify-between gap-3"><span className="font-semibold tabular-nums text-paper">{fmt(v)}</span><span className="text-muted">{n}</span></p>
          ))}
        </div>
      )}
    </div>
  );
}

export interface SplitPart { key: string; name: string; value: number; color: string }

/** Un todo partido en piezas (quién paga el primer año). Barra alta de 28 px; la leyenda da nombre e importe. */
export function SplitBar({ parts, fmt, ariaLabel }: { parts: SplitPart[]; fmt: Fmt; ariaLabel: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const shown = parts.filter((p) => p.value > 0);
  if (total <= 0) return null;
  const share = (v: number) => Math.round((v / total) * 100);
  return (
    <div>
      <div className="flex h-7 w-full gap-[2px]" role="img" aria-label={ariaLabel}>
        {shown.map((p) => (
          <div
            key={p.key}
            tabIndex={0}
            aria-label={`${p.name}: ${fmt(p.value)} (${share(p.value)} %)`}
            onPointerEnter={() => setHover(p.key)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(p.key)}
            onBlur={() => setHover(null)}
            className={cx('flex items-center overflow-visible rounded px-2 text-[11px] font-semibold text-white outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-paper', hover && hover !== p.key && 'opacity-60')}
            style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
          >
            {share(p.value) >= 12 && <span className="tabular-nums">{share(p.value)} %</span>}
          </div>
        ))}
      </div>
      <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-3">
        {shown.map((p) => (
          <li key={p.key} className={cx('flex items-center gap-2 rounded-md px-1.5 py-1', hover === p.key && 'bg-surface-2')}>
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
            <span className="text-muted">{p.name}</span>
            <span className="ml-auto font-medium tabular-nums text-paper">{fmt(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Comparador: total de la familia en toda la carrera por opción (rango optimista–prudente, punto en el esperado). */
export function OptionRangeBars({ rows, fmt, compact, ariaLabel }: { rows: RangeRow[]; fmt: Fmt; compact: Fmt; ariaLabel: string }) {
  const max = niceMax(Math.max(1, ...rows.map((r) => r.high)));
  const pct = (v: number) => `${(Math.max(0, v) / max) * 100}%`;
  return (
    <div role="img" aria-label={ariaLabel} className="space-y-3">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(6rem,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-paper" title={r.label}>{r.label}</span>
          <div className="relative h-6 rounded bg-surface-2/60">
            <div className="absolute inset-y-[7px] rounded" style={{ left: pct(r.low), width: `calc(${pct(r.high)} - ${pct(r.low)})`, minWidth: 4, background: 'var(--color-series-1)', opacity: 0.28 }} />
            <div className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface" style={{ left: pct(r.mid), background: 'var(--color-series-1)' }} />
          </div>
          <span className="w-20 text-right font-medium tabular-nums text-paper" title={fmt(r.mid)}>{compact(r.mid)}</span>
        </div>
      ))}
      <div className="grid grid-cols-[minmax(6rem,9rem)_1fr_auto] gap-3 text-[11px] text-faint">
        <span />
        <span className="flex justify-between tabular-nums"><span>0</span><span>{compact(max / 2)}</span><span>{compact(max)}</span></span>
        <span className="w-20" />
      </div>
    </div>
  );
}
