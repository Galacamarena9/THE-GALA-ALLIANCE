import { PrintButton } from '@/components/autonomy';
import type { T } from '@/lib/i18n/t';
import {
  AGENCY_DOC_CHECKLIST, AGENCY_GUIDE_INTRO, AGENCY_GUIDE_PHASES, AGENCY_GUIDE_PRINCIPLES, AGENCY_GUIDE_REVIEWED, AGENCY_GUIDE_TITLE,
  NCAA_WINDOW_REVIEW_NOTE, NCAA_WINDOW_RULES,
} from '@/content/agency-guide';

/** Guía para agencias (lead magnet), estilo «Estadio» e imprimible a PDF con el navegador. */
export function AgencyGuideView({ tx, unsubscribeHref }: { tx: T; unsubscribeHref?: string | null }) {
  return (
    <article className="agency-guide mx-auto max-w-4xl" data-testid="agency-guide">
      <header className="stadium mb-8 px-6 py-8 sm:px-9" style={{ ['--stadium-photo' as string]: 'url(/media/agent-workspace-sm.webp)' }}>
        <p className="stadium-tag mb-4">{tx('Guía para agencias')}</p>
        <h1 className="font-display text-[2rem] leading-[0.95] text-white sm:text-[2.6rem]">{tx(AGENCY_GUIDE_TITLE)}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{tx(AGENCY_GUIDE_INTRO)}</p>
      </header>
      <div className="no-print mb-8 flex flex-wrap items-center gap-3">
        <PrintButton label={tx('Imprimir o guardar en PDF')} />
        <p className="text-xs text-faint">{tx('Revisado')}: {AGENCY_GUIDE_REVIEWED}</p>
      </div>

      <section aria-labelledby="ag-principles" className="mb-10 rounded-[var(--radius-card)] border border-line bg-surface p-6">
        <h2 id="ag-principles" className="kicker mb-3">{tx('Tres reglas antes de empezar')}</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-paper">{AGENCY_GUIDE_PRINCIPLES.map((p) => <li key={p}>{tx(p)}</li>)}</ul>
      </section>

      <ol className="space-y-6">
        {AGENCY_GUIDE_PHASES.map((p, i) => (
          <li key={p.id} className="break-inside-avoid rounded-[var(--radius-card)] border border-line bg-surface p-6" data-phase={p.id}>
            <p className="kicker">{tx('Fase')} {i + 1} / {AGENCY_GUIDE_PHASES.length}</p>
            <h2 className="mt-1 font-display text-2xl text-paper">{tx(p.title)}</h2>
            <p className="mt-1 text-muted">{tx(p.hint)}</p>
            <p className="mt-3 text-xs uppercase tracking-wide text-faint">{tx('Pasos dentro de la fase')}</p>
            <p className="mt-1 text-sm text-paper">{p.steps.map((s) => tx(s)).join(' · ')}</p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-paper">{tx('Qué hacer')}</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted">{p.doing.map((d) => <li key={d}>{tx(d)}</li>)}</ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-paper">{tx('Qué preparar')}</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted">{p.prepare.map((d) => <li key={d}>{tx(d)}</li>)}</ul>
              </div>
            </div>
            {p.id === 'introduction' && (
              <div className="mt-5 rounded-xl border border-warn/40 bg-warn/5 p-4" data-testid="ncaa-window">
                <h3 className="text-sm font-semibold text-paper">{tx('Ventana de contacto NCAA (como la aplica la plataforma)')}</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">{NCAA_WINDOW_RULES.map((r) => <li key={r}>{tx(r)}</li>)}</ul>
                <p className="mt-2 text-xs font-medium text-warn">{tx(NCAA_WINDOW_REVIEW_NOTE)}</p>
              </div>
            )}
            <p className="mt-4 text-xs text-faint">
              {tx('Más en la guía')}: {p.guideLinks.map((l, j) => <span key={l.href}>{j > 0 && ' · '}<a href={l.href} className="underline underline-offset-2">{tx(l.label)}</a></span>)}
              {' · '}{tx('Fuentes oficiales')}: {p.sources.map((s, j) => <span key={s.url}>{j > 0 && ' · '}<a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{tx(s.label)}</a></span>)}
            </p>
          </li>
        ))}
      </ol>

      <section aria-labelledby="ag-docs" className="mt-10 break-inside-avoid rounded-[var(--radius-card)] border border-line bg-surface p-6">
        <h2 id="ag-docs" className="font-display text-2xl text-paper">{tx('Checklist de documentos')}</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="text-xs uppercase tracking-wide text-faint"><th className="py-2 pr-4">{tx('Documento')}</th><th className="py-2 pr-4">{tx('Cuándo')}</th><th className="py-2">{tx('Por qué')}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {AGENCY_DOC_CHECKLIST.map((d) => (
                <tr key={d.title}><td className="py-2 pr-4 text-paper"><span aria-hidden>☐ </span>{tx(d.title)}</td><td className="py-2 pr-4 text-muted">{tx(d.when)}</td><td className="py-2 text-muted">{tx(d.why)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="mt-10 text-xs text-faint">
        <p>{tx('The Gala Alliance no garantiza admisión, beca ni elegibilidad. Las normas cambian: comprueba siempre la fuente oficial.')}</p>
        {unsubscribeHref && <p className="no-print mt-2"><a href={unsubscribeHref} className="underline underline-offset-2">{tx('Darme de baja de la lista de espera')}</a></p>}
      </footer>
    </article>
  );
}
