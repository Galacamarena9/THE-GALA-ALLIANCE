import Link from 'next/link';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import type { T } from '@/lib/i18n/t';
import type { ChecklistView } from '@/lib/data/onboarding-checklist';
import { setChecklistHidden } from '@/app/actions/onboarding-checklist';
import { Badge, Card, Notice, buttonClass, cx } from '@/components/ui';

/**
 * «Empieza aquí» en el inicio de la agencia y del coach. Cada paso se marca solo con datos reales y enlaza a la
 * pantalla exacta. Se puede ocultar y volver a mostrar (reanudable); al terminar, un «Todo listo» breve.
 */
export function StartHere({ view, tx }: { view: ChecklistView; tx: T }) {
  const { kind, steps, summary, mode } = view;
  if (mode === 'gone') return null;

  const toggle = (hidden: boolean, label: string, Icon: typeof Eye) => (
    <form action={setChecklistHidden}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="hidden" value={hidden ? '1' : '0'} />
      <button type="submit" className={cx(buttonClass('ghost', 'sm'), 'min-h-11')} data-testid={hidden ? 'checklist-hide' : 'checklist-show'}>
        <Icon className="h-4 w-4" aria-hidden /> {label}
      </button>
    </form>
  );

  if (mode === 'hidden') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-2" data-testid="start-here" data-mode="hidden">
        <p className="text-sm text-muted">{tx('Primeros pasos')}: <span className="font-semibold text-paper">{summary.done}/{summary.total}</span> {tx('pasos hechos')}</p>
        {toggle(false, tx('Mostrar mis primeros pasos'), Eye)}
      </div>
    );
  }

  if (mode === 'done') {
    return (
      <Card data-testid="start-here" data-mode="done" aria-labelledby="start-here-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-8 w-8 shrink-0 text-ok" aria-hidden />
            <div>
              <h2 id="start-here-title" className="font-display text-[22px] font-bold uppercase leading-none text-paper">{tx('Todo listo')}</h2>
              <p className="mt-1 text-sm text-muted">{tx('Has completado los primeros pasos.')}</p>
            </div>
          </div>
          {toggle(true, tx('Ocultar'), EyeOff)}
        </div>
      </Card>
    );
  }

  const pct = Math.round((summary.done / Math.max(1, summary.total)) * 100);
  return (
    <Card id="empieza-aqui" className="scroll-mt-24" data-testid="start-here" data-mode="list" aria-labelledby="start-here-title">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="kicker mb-2">{tx('Empieza aquí')}</p>
          <h2 id="start-here-title" className="font-display text-[22px] font-bold uppercase leading-none text-paper">{tx('Tus primeros pasos')}</h2>
        </div>
        {toggle(true, tx('Ocultar la lista'), EyeOff)}
      </div>

      <div className="mb-4">
        <p className="mb-1.5 text-sm text-muted"><span className="font-semibold tabular-nums text-paper" data-testid="checklist-progress">{summary.done}/{summary.total}</span> {tx('pasos hechos')}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={tx('Primeros pasos')}>
          <div className="h-full rounded-full bg-brass" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {summary.activated && <div className="mb-4"><Notice tone="ok">{tx('Lo esencial está hecho. Los pasos opcionales te ayudan a sacarle más partido.')}</Notice></div>}

      <ol className="grid gap-2 lg:grid-cols-2" aria-label={tx('Primeros pasos')}>
        {steps.map((s, i) => {
          const current = summary.next?.key === s.key;
          return (
            <li key={s.key} data-step={s.key} data-done={s.done ? 'true' : 'false'} data-required={s.required ? 'true' : 'false'}>
              <Link
                href={s.href}
                aria-current={current ? 'step' : undefined}
                className={cx('group flex h-full items-start gap-3 rounded-xl border p-3 transition-colors focus-visible:outline-2 focus-visible:outline-brass',
                  current ? 'border-brass/60 bg-brass/5' : 'border-line hover:border-brass/40')}
              >
                <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-bold',
                  s.done ? 'border-brass bg-brass text-ink' : current ? 'border-brass text-paper' : 'border-line text-muted')}>
                  {s.done ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-sm font-semibold', s.done ? 'text-muted' : 'text-paper group-hover:text-brass')}>
                    {tx(s.title)}
                    {s.done && <span className="sr-only"> — {tx('Hecho')}</span>}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{tx(s.why)}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge tone={s.required ? 'brass' : 'neutral'}>{tx(s.required ? 'Obligatorio' : 'Opcional')}</Badge>
                    {s.done && <Badge tone="ok">{tx('Hecho')}</Badge>}
                    {s.status && <Badge tone={s.done ? 'neutral' : 'warn'}>{tx(s.status)}</Badge>}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-faint">{tx('Los pasos se marcan solos cuando lo haces en la app.')}</p>
    </Card>
  );
}
