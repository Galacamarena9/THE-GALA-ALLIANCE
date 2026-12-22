import Link from 'next/link';
import { CircleCheck } from 'lucide-react';
import type { Locale } from '@/lib/i18n/locale';
import { makeT } from '@/lib/i18n/t';
import { READINESS_LABEL, type Readiness } from '@/lib/domain/readiness';
import { readinessBreakdown } from '@/lib/domain/passport-view';
import { ProgressRing } from '@/components/ProgressRing';

/**
 * «Passport listo» dentro de la ficha (solo lo ve el propio atleta). Mide lo completo y verificado que está el perfil:
 * nunca las opciones de beca. Puntos por componente y, como mucho, tres siguientes pasos con lo que suma cada uno.
 */
export function ReadinessPanel({ readiness, locale = 'es' }: { readiness: Readiness; locale?: Locale }) {
  const tx = makeT(locale);
  const en = locale === 'en';
  const b = readinessBreakdown(readiness);
  return (
    <section id="passport-listo" aria-labelledby="passport-listo-t" className="no-print scroll-mt-24 rounded-[22px] border border-line bg-surface p-5 sm:p-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-center">
        <div className="flex items-center gap-4 sm:gap-5">
          <ProgressRing value={b.score} label={tx(READINESS_LABEL)} size={104} />
          <div className="min-w-0">
            <h2 id="passport-listo-t" className="text-[1.15rem] leading-none text-paper sm:text-2xl">{tx(READINESS_LABEL)}</h2>
            <p className="mt-2 text-sm text-muted">{tx('Mide lo completo y verificado que está tu perfil, no tus opciones de beca.')}</p>
          </div>
        </div>
        <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {b.rows.map((r) => (
            <li key={r.key}>
              <span className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-1.5 text-paper">
                  {r.complete && <CircleCheck className="h-4 w-4 shrink-0 text-ok" aria-hidden />}{tx(r.label)}
                </span>
                <span className="shrink-0 tabular-nums text-muted">
                  {r.earned}/{r.max}<span className="sr-only"> {tx('puntos')}{r.complete ? `, ${tx('completo')}` : ''}</span>
                </span>
              </span>
              <span className="mt-1.5 block h-1.5 rounded-[2px] bg-surface-2" aria-hidden>
                <span className={`block h-1.5 rounded-r-[3px] ${r.complete ? 'bg-ok' : 'bg-brass'}`} style={{ width: `${r.pct}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </div>
      {b.next.length > 0 ? (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-paper">
            {tx('Siguiente paso')}
            {b.gain > 0 && <span className="font-normal text-muted"> ({en ? `up to ${b.gain} more points` : `hasta ${b.gain} puntos más`})</span>}
          </h3>
          <ol className="mt-3 grid gap-2 md:grid-cols-3">
            {b.next.map((n) => (
              <li key={n.key}>
                <Link href={n.href} className="flex h-full items-start justify-between gap-3 rounded-2xl border border-line bg-ink px-4 py-3 text-sm text-paper transition-colors hover:border-brass">
                  <span>{tx(n.action)}</span>
                  <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold tabular-nums text-paper">+{n.points}<span className="sr-only"> {tx('puntos')}</span></span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ) : <p className="mt-5 text-sm text-muted">{tx('Tu Passport tiene todo lo que mide este indicador.')}</p>}
    </section>
  );
}
