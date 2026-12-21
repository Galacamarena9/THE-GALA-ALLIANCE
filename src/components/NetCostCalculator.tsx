'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  COST_LABELS, COST_SOURCES, COST_SOURCE_LABELS, COST_SOURCE_SHORT, DIVISIONS, DIVISION_LABEL, OFFER_CHECK_TEXT,
  cheapestComplete, computeNetCost, firstYearSplit, offerChecks, parseStoredOffers, safeHttpUrl, sourceCoverage,
  type AidInputs, type CostInputs, type CostSource, type Division, type Offer,
} from '@/lib/domain/netCost';
import { CURRENCIES, fromUsd, isFxRates, type Currency, type FxRates } from '@/lib/domain/fx';
import { Button, Card, CardTitle, Meter, Notice, cx, inputClass } from '@/components/ui';
import { OptionRangeBars, SplitBar, YearRangeChart } from '@/components/charts/CostCharts';
import { useLocale, useT } from '@/lib/i18n/client';

/**
 * Simulador financiero de recruiting: coste total de asistencia, becas confirmadas frente a estimadas,
 * proyección año a año, origen de cada importe (publicado, oferta o estimación), cambio a euros o libras
 * con el tipo de referencia del BCE, comparador de hasta 5 opciones e informe imprimible.
 * Los datos solo se guardan en este navegador si la persona lo pide.
 */
const STORAGE_KEY = 'tga.simulador.v1';
const emptyCosts = (): CostInputs => ({ tuition: null, fees: null, housing: null, meals: null, insurance: null, books: null, travel: null, visa: null, other: null });
const emptyAid = (): AidInputs => ({ athleticConfirmed: null, academicConfirmed: null, otherConfirmed: null, estimated: null });
const newOffer = (n: number, label: string): Offer => ({
  id: `o${n}-${Date.now().toString(36)}`, name: `${label} ${n}`, costs: emptyCosts(), aid: emptyAid(), years: 4, annualIncreasePct: 3,
  division: null, academicYear: '', sourceUrl: '', sources: {},
});

function NumberInput({ value, onChange, label, fill = false }: { value: number | null; onChange: (v: number | null) => void; label: string; fill?: boolean }) {
  return (
    <input
      type="number"
      min={0}
      step={100}
      inputMode="numeric"
      value={value ?? ''}
      placeholder="—"
      onChange={(e) => onChange(e.target.value === '' ? null : Math.min(10_000_000, Math.max(0, Number(e.target.value))))}
      className={`${fill ? 'w-full min-w-0' : 'w-28 shrink-0 sm:w-32'} rounded-lg border border-line-strong bg-ink px-3 py-1.5 text-right text-sm tabular-nums text-paper placeholder:text-faint hover:border-faint focus:border-brass focus:outline-none`}
      aria-label={label}
    />
  );
}

export function NetCostCalculator() {
  const tx = useT();
  const locale = useLocale();
  const intl = locale === 'en' ? 'en-US' : 'es-ES';
  const [offers, setOffers] = useState<Offer[]>(() => [newOffer(1, tx('Opción'))]);
  const [active, setActive] = useState(0);
  const [save, setSave] = useState(false);
  const [currency, setCurrency] = useState<Currency>('USD');
  const [rates, setRates] = useState<FxRates | null>(null);
  const [fxError, setFxError] = useState(false);

  // Solo si la persona lo pidió antes: recupera lo guardado en este navegador (validado, nunca a ciegas).
  useEffect(() => {
    let stored: Offer[] | null = null;
    try { stored = parseStoredOffers(window.localStorage.getItem(STORAGE_KEY)); } catch { stored = null; }
    if (!stored) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga única desde localStorage tras montar.
    setOffers(stored);
    setSave(true);
  }, []);
  useEffect(() => {
    try {
      if (save) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(offers));
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch { /* navegador sin almacenamiento: no pasa nada */ }
  }, [save, offers]);

  const chooseCurrency = async (c: Currency) => {
    setFxError(false);
    if (c === 'USD' || rates) { setCurrency(c); return; }
    try {
      const res = await fetch('/api/fx');
      const data: unknown = await res.json();
      if (!res.ok || !isFxRates(data)) throw new Error('fx');
      setRates(data);
      setCurrency(c);
    } catch {
      setFxError(true);
      setCurrency('USD');
    }
  };

  const shown: Currency = currency !== 'USD' && !rates ? 'USD' : currency;
  const cv = (n: number) => fromUsd(n, shown, rates) ?? n;
  const money = (n: number) => new Intl.NumberFormat(intl, { style: 'currency', currency: shown, maximumFractionDigits: 0 }).format(cv(n));
  // Los gráficos reciben importes ya convertidos: así sus marcas de eje son cifras redondas en la moneda que se ve.
  const chartMoney = (n: number) => new Intl.NumberFormat(intl, { style: 'currency', currency: shown, maximumFractionDigits: 0 }).format(n);
  const chartCompact = (n: number) => new Intl.NumberFormat(intl, { style: 'currency', currency: shown, notation: 'compact', maximumFractionDigits: 1 }).format(n);

  const idx = Math.min(active, offers.length - 1);
  const offer = offers[idx];
  const results = useMemo(() => offers.map(computeNetCost), [offers]);
  const r = results[idx];
  const split = firstYearSplit(offer);
  const coverage = sourceCoverage(offer);
  const checks = offerChecks(offer);
  const link = safeHttpUrl(offer.sourceUrl);

  const update = (patch: Partial<Offer>) => setOffers((os) => os.map((o, i) => (i === idx ? { ...o, ...patch } : o)));
  const setCost = (k: keyof CostInputs, v: number | null) => update({ costs: { ...offer.costs, [k]: v } });
  const setSource = (k: keyof CostInputs, v: CostSource | '') => {
    const next = { ...(offer.sources ?? {}) };
    if (v) next[k] = v; else delete next[k];
    update({ sources: next });
  };
  const setAid = (k: keyof AidInputs, v: number | null) => update({ aid: { ...offer.aid, [k]: v } });
  const removeActive = () => { setOffers((os) => os.filter((_, i) => i !== idx)); setActive(Math.max(0, idx - 1)); };
  const yearsText = tx(`${offer.years} años`);
  const cheapest = new Set(cheapestComplete(results));
  const someIncomplete = results.some((x) => x.gross > 0 && x.unknownCosts.length > 0);

  return (
    <div className="space-y-5">
      {/* Barra de herramientas: opciones, moneda, guardado e informe. */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tx('Opciones a comparar')}>
          {offers.map((o, i) => (
            <button key={o.id} type="button" aria-pressed={i === idx} onClick={() => setActive(i)} className={cx('rounded-full border px-4 py-1.5 text-sm transition-colors', i === idx ? 'border-brass bg-brass/10 text-brass' : 'border-line-strong text-muted hover:text-paper')}>
              {o.name}
            </button>
          ))}
          {offers.length < 5 && <Button variant="ghost" onClick={() => { setOffers((os) => [...os, newOffer(os.length + 1, tx('Opción'))]); setActive(offers.length); }}>+ {tx('Añadir opción')}</Button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-line-strong p-0.5" role="group" aria-label={tx('Moneda')}>
            {CURRENCIES.map((c) => (
              <button key={c} type="button" aria-pressed={shown === c} onClick={() => chooseCurrency(c)} className={cx('rounded-full px-3 py-1 text-xs font-semibold tabular-nums', shown === c ? 'bg-paper text-ink' : 'text-muted hover:text-paper')}>{c}</button>
            ))}
          </div>
          <label className="flex items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-xs text-muted">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="accent-[var(--color-brass)]" />
            {tx('Guardar en este navegador')}
          </label>
          <Button variant="secondary" onClick={() => window.print()}>{tx('Descargar informe (PDF)')}</Button>
        </div>
      </div>
      {fxError && <div className="no-print"><Notice tone="warn">{tx('No hemos podido cargar el tipo de cambio del Banco Central Europeo. Seguimos en dólares.')}</Notice></div>}

      {/* Solo en el informe impreso: título y datos de cada opción. */}
      <div className="hidden print:block">
        <h2 className="text-2xl font-bold">{tx('Informe del simulador financiero')}</h2>
        <p className="mt-1 text-sm" suppressHydrationWarning>{new Date().toLocaleDateString(intl)} · {tx('Importes introducidos en dólares; resultados en')} {shown}.</p>
        {offers.map((o) => (
          <table key={o.id} className="mt-4 w-full text-xs">
            <caption className="text-left text-sm font-semibold">{o.name}{o.division ? ` · ${tx(DIVISION_LABEL[o.division])}` : ''}{o.academicYear ? ` · ${o.academicYear}` : ''}</caption>
            <tbody>
              {(Object.keys(COST_LABELS) as (keyof CostInputs)[]).filter((k) => o.costs[k] != null).map((k) => (
                <tr key={k}><td>{tx(COST_LABELS[k])}</td><td className="text-right">{money(o.costs[k] ?? 0)}</td><td className="pl-3">{o.sources?.[k] ? tx(COST_SOURCE_LABELS[o.sources[k]!]) : '—'}</td></tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Entradas */}
        <Card className="no-print">
          <label className="mb-3 block">
            <span className="text-xs text-faint">{tx('Nombre de la opción')}</span>
            <input value={offer.name} onChange={(e) => update({ name: e.target.value.slice(0, 60) })} className={inputClass} />
          </label>
          <div className="mb-3 grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="text-xs text-faint">{tx('Tipo de opción')}</span>
              <select value={offer.division ?? ''} onChange={(e) => update({ division: (e.target.value || null) as Division | null })} className={inputClass}>
                <option value="">{tx('Sin indicar')}</option>
                {DIVISIONS.map((d) => <option key={d} value={d}>{tx(DIVISION_LABEL[d])}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-xs text-faint">{tx('Curso académico')}</span>
              <input value={offer.academicYear ?? ''} placeholder="2027-28" onChange={(e) => update({ academicYear: e.target.value.slice(0, 12) })} className={inputClass} />
            </label>
          </div>
          <label className="mb-5 block">
            <span className="text-xs text-faint">{tx('Enlace a la página oficial de costes')}</span>
            <input type="url" value={offer.sourceUrl ?? ''} placeholder="https://" onChange={(e) => update({ sourceUrl: e.target.value.slice(0, 500) })} className={inputClass} />
            {offer.sourceUrl && !link && <span className="mt-1 block text-xs text-warn">{tx('Escribe un enlace que empiece por https://')}</span>}
          </label>

          <CardTitle kicker={tx('Coste anual (USD)')}>{tx('Lo que cuesta')}</CardTitle>
          <p className="-mt-2 mb-3 text-xs text-faint">{tx('Indica de dónde sale cada importe: así se distingue lo publicado por la universidad de tu estimación.')}</p>
          <div className="@container space-y-2">
            {(Object.keys(COST_LABELS) as (keyof CostInputs)[]).map((k) => (
              <div key={k} className="grid grid-cols-2 items-center gap-x-2 gap-y-1 text-sm @sm:grid-cols-[minmax(0,1fr)_7rem_6.5rem]">
                <span className="col-span-2 leading-tight text-muted @sm:col-span-1">{tx(COST_LABELS[k])}</span>
                <NumberInput fill label={tx(COST_LABELS[k])} value={offer.costs[k]} onChange={(v) => setCost(k, v)} />
                <select
                  value={offer.sources?.[k] ?? ''}
                  onChange={(e) => setSource(k, e.target.value as CostSource | '')}
                  aria-label={`${tx('Origen del importe')}: ${tx(COST_LABELS[k])}`}
                  className="w-full min-w-0 rounded-lg border border-line-strong bg-ink px-2 py-1.5 text-xs text-muted focus:border-brass focus:outline-none"
                >
                  <option value="">{tx('Sin origen')}</option>
                  {COST_SOURCES.map((s) => <option key={s} value={s}>{tx(COST_SOURCE_SHORT[s])}</option>)}
                </select>
              </div>
            ))}
          </div>

          <div className="mt-6"><CardTitle kicker={tx('Ayudas anuales (USD)')}>{tx('Lo que te cubren')}</CardTitle></div>
          <div className="space-y-2">
            {([
              ['athleticConfirmed', tx('Beca deportiva (confirmada por escrito)')],
              ['academicConfirmed', tx('Beca académica (confirmada)')],
              ['otherConfirmed', tx('Otras ayudas (confirmadas)')],
              ['estimated', tx('Ayuda estimada (aún sin confirmar)')],
            ] as const).map(([k, label]) => (
              <div key={k} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-muted">{label}</span>
                <NumberInput label={label} value={offer.aid[k]} onChange={(v) => setAid(k, v)} />
              </div>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <label className="text-sm"><span className="text-muted">{tx('Años')}</span><input type="number" min={1} max={5} value={offer.years} onChange={(e) => { if (e.target.value !== '') update({ years: Math.min(5, Math.max(1, Math.round(Number(e.target.value)) || 1)) }); }} className={inputClass} /></label>
            <label className="text-sm"><span className="text-muted">{tx('Subida anual de costes %')}</span><input type="number" min={0} max={15} step={0.5} value={offer.annualIncreasePct} onChange={(e) => update({ annualIncreasePct: Math.min(15, Math.max(0, Number(e.target.value) || 0)) })} className={inputClass} /></label>
          </div>
          {offers.length > 1 && <button type="button" onClick={removeActive} className="mt-5 text-xs text-faint underline-offset-2 hover:text-danger hover:underline">{tx('Quitar esta opción')}</button>}
        </Card>

        {/* Resultados */}
        <div className="space-y-5">
          <Card className="paper-grain">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <CardTitle kicker={tx('Resultado')}>{offer.name}</CardTitle>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {offer.division && <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-muted">{tx(DIVISION_LABEL[offer.division])}</span>}
                {offer.academicYear && <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-muted">{offer.academicYear}</span>}
              </div>
            </div>
            <div className="rounded-2xl border border-brass/40 bg-ink/50 p-5">
              <p className="text-xs text-brass">{tx('Lo que paga la familia el primer año (escenario esperado)')}</p>
              <p className="mt-1 text-5xl font-semibold leading-none tracking-tight text-paper">{money(r.familyFirstYear)}</p>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-xs text-faint">{tx('Por semestre')}</dt><dd className="font-medium tabular-nums text-paper">{money(r.perSemester)}</dd></div>
                <div><dt className="text-xs text-faint">{tx('Al mes')}</dt><dd className="font-medium tabular-nums text-paper">{money(r.monthly)}</dd></div>
                <div><dt className="text-xs text-faint">{tx('Total esperado')} · {yearsText}</dt><dd className="font-medium tabular-nums text-paper">{money(r.expected.total)}</dd></div>
              </dl>
            </div>

            {split.gross > 0 && (
              <div className="mt-6 [print-color-adjust:exact]">
                <p className="mb-2 text-sm font-semibold text-paper">{tx('¿Quién paga el primer año?')} <span className="font-normal text-faint">· {tx('coste bruto')} {money(split.gross)}</span></p>
                <SplitBar
                  fmt={money}
                  ariaLabel={tx('Reparto del coste del primer año entre la familia y las ayudas')}
                  parts={[
                    { key: 'family', name: tx('Familia'), value: split.family, color: 'var(--color-series-1)' },
                    { key: 'confirmed', name: tx('Ayuda confirmada'), value: split.confirmed, color: 'var(--color-series-2)' },
                    { key: 'estimated', name: tx('Ayuda estimada (mitad)'), value: split.estimated, color: 'var(--color-series-3)' },
                  ]}
                />
              </div>
            )}
          </Card>

          {r.gross > 0 && (
            <Card className="[print-color-adjust:exact]">
              <CardTitle kicker={tx('Año a año')}>{tx('Lo que paga la familia cada año')}</CardTitle>
              <p className="-mt-2 mb-3 text-xs text-faint">{tx('La barra va del escenario optimista al prudente; el punto es el esperado. Los costes suben cada año; las ayudas se mantienen.')}</p>
              <YearRangeChart
                rows={r.rows.map((y) => ({ label: `${tx('Año')} ${y.year}`, low: cv(y.optimistic), mid: cv(y.expected), high: cv(y.conservative) }))}
                fmt={chartMoney}
                compact={chartCompact}
                names={{ low: tx('Optimista'), mid: tx('Esperado'), high: tx('Prudente') }}
                ariaLabel={tx('Lo que paga la familia cada año, del escenario optimista al prudente, con el esperado marcado.')}
              />
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs text-muted hover:text-paper">{tx('Ver la tabla año a año')}</summary>
                <table className="data-table mt-3 w-full text-sm">
                  <thead className="text-left text-xs text-faint"><tr><th className="font-normal">{tx('Año')}</th><th className="text-right font-normal">{tx('Coste bruto')}</th><th className="text-right font-normal">{tx('Prudente')}</th><th className="text-right font-normal">{tx('Esperado')}</th><th className="text-right font-normal">{tx('Optimista')}</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {r.rows.map((y) => (
                      <tr key={y.year}><td className="py-1.5 text-paper">{y.year}</td><td className="text-right tabular-nums">{money(y.gross)}</td><td className="text-right tabular-nums">{money(y.conservative)}</td><td className="text-right tabular-nums text-paper">{money(y.expected)}</td><td className="text-right tabular-nums">{money(y.optimistic)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </Card>
          )}

          <Card>
            <CardTitle kicker={tx('Escenarios')}>{tx('Tres formas de mirarlo')}</CardTitle>
            <table className="data-table w-full text-sm">
              <thead className="text-left text-xs text-faint"><tr><th className="font-normal">{tx('Escenario')}</th><th className="text-right font-normal">{tx('1.er año')}</th><th className="text-right font-normal">{tx('Total')} · {yearsText}</th></tr></thead>
              <tbody className="divide-y divide-line">
                {([[tx('Prudente'), r.conservative, tx('Solo ayuda confirmada y costes +10 %')], [tx('Esperado'), r.expected, tx('Confirmada + mitad de la estimada')], [tx('Optimista'), r.optimistic, tx('Confirmada + toda la estimada')]] as const).map(([n, s, hint]) => (
                  <tr key={n}><td className="py-2 text-paper">{n}<span className="block text-xs text-faint">{hint}</span></td><td className="text-right tabular-nums">{money(s.firstYear)}</td><td className="text-right tabular-nums text-paper">{money(s.total)}</td></tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card>
            <CardTitle kicker={tx('Fiabilidad de los datos')}>{tx('¿De dónde salen estas cifras?')}</CardTitle>
            {coverage.gross > 0 ? (
              <>
                <Meter value={coverage.documentedShare} label={tx('Coste documentado (publicado u oferta por escrito)')} />
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                  {([['published', coverage.published], ['offer', coverage.offer], ['estimate', coverage.estimate]] as const).map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-muted">{tx(COST_SOURCE_LABELS[k])}</dt><dd className="text-right tabular-nums text-paper">{money(v)}</dd></div>
                  ))}
                  <dt className="text-muted">{tx('Sin origen indicado')}</dt><dd className="text-right tabular-nums text-paper">{money(coverage.unlabeled)}</dd>
                </dl>
              </>
            ) : <p className="text-sm text-muted">{tx('Introduce los costes de esta opción para ver de dónde sale cada cifra.')}</p>}
            {link && <p className="mt-4 text-sm"><a href={link} target="_blank" rel="noopener noreferrer nofollow" className="text-brass underline underline-offset-2">{tx('Abrir la página oficial de costes')} ↗</a></p>}
            {(checks.length > 0 || r.unknownCosts.length > 0) && (
              <div className="mt-4 space-y-2">
                {checks.map((c) => <Notice key={c.key} tone={c.tone === 'warn' ? 'warn' : 'neutral'}>{tx(OFFER_CHECK_TEXT[c.key])}</Notice>)}
                {r.unknownCosts.length > 0 && <Notice tone="warn">{tx('Faltan partidas:')} {r.unknownCosts.map((k) => tx(COST_LABELS[k])).join(', ')}. {tx('El total real será mayor: pide estos importes a la universidad.')}</Notice>}
              </div>
            )}
          </Card>
        </div>
      </div>

      {offers.length > 1 && (
        <Card className="[print-color-adjust:exact]">
          <CardTitle kicker={tx('Comparador')}>{tx('Tus opciones lado a lado')}</CardTitle>
          <p className="-mt-2 mb-4 text-xs text-faint">{tx('Lo que paga la familia en toda la carrera. La barra va del escenario optimista al prudente; el punto y la cifra son el esperado.')}</p>
          <OptionRangeBars
            rows={offers.map((o, i) => ({ label: o.name, low: cv(results[i].optimistic.total), mid: cv(results[i].expected.total), high: cv(results[i].conservative.total) }))}
            fmt={chartMoney}
            compact={chartCompact}
            ariaLabel={tx('Comparación del total que paga la familia en cada opción')}
          />
          <div className="mt-5 overflow-x-auto">
            <table className="data-table w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-faint"><tr><th className="font-normal">{tx('Opción')}</th><th className="font-normal">{tx('Tipo')}</th><th className="text-right font-normal">{tx('Bruto')}</th><th className="text-right font-normal">{tx('Familia/año')}</th><th className="text-right font-normal">{tx('Total esperado')}</th><th className="text-right font-normal">{tx('Total prudente')}</th><th className="text-right font-normal">{tx('Documentado')}</th></tr></thead>
              <tbody className="divide-y divide-line">
                {offers.map((o, i) => {
                  const best = cheapest.has(i);
                  return (
                    <tr key={o.id}>
                      <td className="py-2 text-paper">{o.name}{best && <span className="ml-2 rounded-full bg-ok/15 px-2 py-0.5 text-xs text-ok">{tx('la más económica')}</span>}</td>
                      <td className="text-muted">{o.division ? tx(DIVISION_LABEL[o.division]) : '—'}</td>
                      <td className="text-right tabular-nums">{money(results[i].gross)}</td>
                      <td className="text-right tabular-nums">{money(results[i].familyFirstYear)}</td>
                      <td className="text-right tabular-nums text-paper">{money(results[i].expected.total)}</td>
                      <td className="text-right tabular-nums">{money(results[i].conservative.total)}</td>
                      <td className="text-right tabular-nums">{sourceCoverage(o).documentedShare} %</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {someIncomplete && <p className="mt-3 text-xs text-faint">{tx('Solo puede ser «la más económica» una opción con todas las partidas: si faltan costes, el total real será mayor.')}</p>}
        </Card>
      )}

      <p className="text-xs text-faint">
        {tx('Estimación orientativa. Los importes se introducen en dólares, como los publican las universidades. No es una oferta ni asesoramiento financiero: confirma todo por escrito con cada universidad.')}{' '}
        {shown !== 'USD' && rates && <>{tx('Cambio de referencia del Banco Central Europeo del')} {rates.date}. {tx('Tu banco aplicará otro tipo y comisiones.')}{' '}</>}
        {save ? tx('Guardado solo en este navegador: desmarca la casilla para borrarlo.') : tx('No guardamos estos datos.')}
      </p>
    </div>
  );
}
