'use client';

import { useActionState, useMemo, useState } from 'react';
import { Copy, Download, FileUp, Mail, MessageCircle, Upload } from 'lucide-react';
import { Notice } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { useSubmitKeepingValues } from '@/components/form-submit';
import { importPortfolio, reissueInvite, revokeInvite, type ImportState } from '@/app/actions/portfolio-invites';
import { DUPLICATE_LABEL, IMPORT_FIELDS, PORTFOLIO_IMPORT_MAX, detectColumns, findDuplicates, importReportCsv, importable, inviteMessage, parsePortfolioTable, tableToCsv, type ColumnMap, type ExistingAthlete } from '@/lib/domain/portfolio-import';
import { parseCsv } from '@/lib/domain/csv-import';
import { XlsxError, readXlsx, xlsxErrorMessage } from '@/lib/domain/xlsx-read';
import { useT } from '@/lib/i18n/client';

export interface InviteRow { id: string; full_name: string; email: string | null; sport: string | null; graduation_year: number | null; status: string; expires_at: string; created_at: string }

const STATUS: Record<string, { label: string; cls: string }> = {
  sent: { label: 'Enviada', cls: 'text-muted' },
  opened: { label: 'La ha abierto', cls: 'text-warn' },
  claimed: { label: 'Ya está dentro · envíale tu propuesta', cls: 'text-ok' },
  revoked: { label: 'Cancelada', cls: 'text-faint' },
};

function ShareLinks({ name, email, link, agencyName }: { name: string; email: string | null; link: string; agencyName: string }) {
  const [copied, setCopied] = useState(false);
  const msg = inviteMessage({ athleteFirstName: name.split(' ')[0], agencyName, link });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => { void navigator.clipboard?.writeText(link); setCopied(true); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs font-semibold text-paper hover:border-brass">
        <Copy className="h-3.5 w-3.5" aria-hidden /> {copied ? 'Copiado' : 'Copiar enlace'}
      </button>
      <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs font-semibold text-paper hover:border-brass">
        <MessageCircle className="h-3.5 w-3.5" aria-hidden /> WhatsApp<span className="sr-only"> (abre en otra pestaña)</span>
      </a>
      {email && (
        <a href={`mailto:${email}?subject=${encodeURIComponent('Tu perfil para el proceso hacia EE. UU.')}&body=${encodeURIComponent(msg)}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs font-semibold text-paper hover:border-brass">
          <Mail className="h-3.5 w-3.5" aria-hidden /> Email
        </a>
      )}
    </div>
  );
}

function PendingRow({ r, agencyName }: { r: InviteRow; agencyName: string }) {
  const [state, action] = useActionState(reissueInvite, {});
  const st = STATUS[r.status] ?? STATUS.sent;
  const open = r.status === 'sent' || r.status === 'opened';
  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center" data-invite-status={r.status}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-paper">{r.full_name}</p>
        <p className="text-xs text-muted">{[r.sport, r.graduation_year ? `Promoción ${r.graduation_year}` : null, r.email].filter(Boolean).join(' · ') || 'Sin más datos'}</p>
        <p className={`mt-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</p>
      </div>
      {open && (
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {state.link ? <ShareLinks name={r.full_name} email={r.email} link={state.link} agencyName={agencyName} /> : (
            <form action={action}><input type="hidden" name="id" value={r.id} /><SubmitButton size="sm" variant="secondary" pendingText="Generando…">Generar enlace para compartir</SubmitButton></form>
          )}
          {state.error && <p className="text-xs text-danger" role="alert">{state.error}</p>}
          <form action={revokeInvite}><input type="hidden" name="id" value={r.id} /><button className="text-xs text-faint underline-offset-2 hover:text-danger hover:underline">Cancelar invitación</button></form>
        </div>
      )}
    </li>
  );
}

function downloadReport(lines: NonNullable<ImportState['report']>) {
  const url = URL.createObjectURL(new Blob([importReportCsv(lines)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `informe-importacion-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Importar la cartera en 3 pasos: 1) subir Excel (.xlsx) o CSV, 2) revisar columnas, filas con errores y duplicados,
 * 3) importar y descargar el informe. Nunca sobrescribe a nadie: crea una invitación por atleta nuevo.
 * El atleta decide: al reclamarla con su cuenta, la agencia puede enviarle su propuesta de acompañamiento.
 */
export function PortfolioImport({ agencyId, agencyName, invites, existing = [] }: { agencyId: string; agencyName: string; invites: InviteRow[]; existing?: ExistingAthlete[] }) {
  const [state, action, importing] = useActionState<ImportState, FormData>(importPortfolio, {});
  const { ref, onSubmit } = useSubmitKeepingValues(action, state, importing);
  const [table, setTable] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [pasted, setPasted] = useState('');
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [includePossible, setIncludePossible] = useState(false);
  const pending = invites.filter((i) => i.status !== 'revoked');
  const tx = useT();

  const known = useMemo<ExistingAthlete[]>(() => [
    ...existing,
    ...pending.map((i) => ({ full_name: i.full_name, email: i.email, graduation_year: i.graduation_year })),
  ], [existing, pending]);

  const load = (t: string[][], name: string | null) => {
    setReadError(null); setFileName(name);
    if (t.length < 2) { setTable(null); setMap(null); setReadError('El archivo está vacío o solo tiene la fila de títulos.'); return; }
    setTable(t); setMap(detectColumns(t[0]));
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      if (/\.xlsx$/i.test(f.name)) load(await readXlsx(await f.arrayBuffer()), f.name);
      else if (/\.xls$/i.test(f.name)) { setTable(null); setReadError('Ese es el formato antiguo de Excel (.xls). Ábrelo y guárdalo como .xlsx o CSV.'); }
      else load(parseCsv(await f.text()), f.name);
    } catch (e) {
      setTable(null); setReadError(xlsxErrorMessage(e instanceof XlsxError ? e.message : 'bad'));
    }
  };

  const preview = useMemo(() => {
    if (!table || !map) return null;
    const res = parsePortfolioTable(table, map);
    const dups = findDuplicates(res.rows, known);
    const take = importable(dups, includePossible);
    return { res, dups, take, count: take.filter(Boolean).length, sure: dups.filter((d) => d && d.kind !== 'name').length, possible: dups.filter((d) => d?.kind === 'name').length };
  }, [table, map, known, includePossible]);

  const header = table?.[0] ?? [];
  const report = state.report ?? [];
  const done = report.length > 0;

  return (
    <section id="importar" aria-labelledby="import-h" className="scroll-mt-24 rounded-[var(--radius-card)] border border-line bg-surface p-5" data-testid="portfolio-import">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-3 text-brass"><span aria-hidden className="h-px w-8 bg-brass" />Tu cartera actual</p>
          <h2 id="import-h" className="mt-2 font-display text-3xl text-paper">Trae a tus <em>atletas</em> desde Excel</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">{tx('Sube tu Excel (.xlsx) o un CSV tal cual lo tienes. Antes de importar ves qué columna es cada dato, qué filas tienen errores y quién ya está en tu cartera. No se sobrescribe a nadie: cada atleta nuevo recibe un enlace personal que le envías tú, y nada se comparte sin su permiso.')}</p>
        </div>
        {pending.length > 0 && <p className="text-sm text-muted"><span className="font-display text-2xl text-paper">{pending.filter((i) => i.status === 'claimed').length}</span> de {pending.length} ya están dentro</p>}
      </div>

      <ol className="mt-4 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-wide" aria-label="Pasos de la importación">
        {['1 · Archivo', '2 · Revisar', '3 · Informe'].map((step, i) => {
          const on = (i === 0 && !table && !done) || (i === 1 && !!table && !done) || (i === 2 && done);
          return <li key={step} aria-current={on ? 'step' : undefined} className={`rounded-full px-3 py-1 ${on ? 'bg-night text-lime' : 'bg-ink text-muted'}`}>{step}</li>;
        })}
      </ol>

      {/* Paso 1 · archivo */}
      <div className="mt-4 space-y-3">
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold text-paper hover:border-brass focus-within:outline focus-within:outline-2 focus-within:outline-brass">
          <FileUp className="h-4 w-4" aria-hidden /> {fileName ? `Cambiar archivo (${fileName})` : 'Elegir Excel o CSV'}
          <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" data-testid="import-file" onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">O pega las filas aquí</summary>
          <label className="sr-only" htmlFor="csv-paste">Filas pegadas</label>
          <textarea id="csv-paste" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={'Nombre;Email;Deporte;Promoción\nLucía Marín;lucia@correo.com;Baloncesto;2027'}
            className="mt-2 w-full rounded-xl border border-line bg-ink p-3 font-mono text-xs text-paper placeholder:text-faint focus:border-brass focus:outline-none" />
          <button type="button" onClick={() => load(parseCsv(pasted), null)} disabled={!pasted.trim()} className="mt-2 inline-flex min-h-10 items-center rounded-full border border-line-strong px-4 text-sm font-semibold text-paper hover:border-brass disabled:opacity-50">Revisar lo pegado</button>
        </details>
        {readError && <Notice tone="danger">{readError}</Notice>}
      </div>

      {/* Paso 2 · columnas, errores y duplicados */}
      {table && map && preview && (
        <form ref={ref} action={action} onSubmit={onSubmit} className="mt-5 space-y-4" data-testid="import-preview">
          <input type="hidden" name="agency_id" value={agencyId} />
          <input type="hidden" name="csv" value={tableToCsv(table)} />
          {IMPORT_FIELDS.map((f) => <input key={f.key} type="hidden" name={`map_${f.key}`} value={map[f.key]} />)}

          <fieldset className="rounded-xl border border-line p-4">
            <legend className="px-1 text-sm font-semibold text-paper">¿Qué columna es cada dato?</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {IMPORT_FIELDS.map((f) => (
                <label key={f.key} className="text-sm">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{f.label}{f.required ? ' (obligatorio)' : ' (opcional)'}</span>
                  <select value={map[f.key]} onChange={(e) => setMap({ ...map, [f.key]: Number(e.target.value) })} data-testid={`map-${f.key}`}
                    className="mt-1 min-h-11 w-full rounded-lg border border-line bg-ink px-2 text-paper">
                    <option value={-1}>{f.required ? 'Elige una columna' : 'No importar'}</option>
                    {header.map((h, i) => <option key={i} value={i}>{h.trim() || `Columna ${i + 1}`}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>

          {preview.res.fatal && !preview.res.rows.length ? <Notice tone="danger">{preview.res.fatal}</Notice> : (
            <>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="import-counts">
                {[
                  ['Se importarán', preview.count, 'text-ok'],
                  ['Ya los tienes', preview.sure, 'text-paper'],
                  ['Posibles duplicados', preview.possible, 'text-warn'],
                  ['Con errores', preview.res.errors.length, 'text-danger'],
                ].map(([label, n, cls]) => (
                  <div key={label as string} className="rounded-xl bg-ink p-3"><dd className={`font-display text-2xl ${cls}`}>{n}</dd><dt className="text-xs text-muted">{label}</dt></div>
                ))}
              </dl>
              {preview.res.fatal && <Notice tone="warn">{preview.res.fatal}</Notice>}

              <div className="overflow-x-auto rounded-xl border border-line focus:outline focus:outline-2 focus:outline-brass" tabIndex={0} role="region" aria-label="Vista previa de la importación">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Vista previa de las primeras filas</caption>
                  <thead className="bg-ink text-xs uppercase text-muted"><tr><th scope="col" className="px-3 py-2">Línea</th><th scope="col" className="px-3 py-2">Atleta</th><th scope="col" className="px-3 py-2">Email</th><th scope="col" className="px-3 py-2">Promoción</th><th scope="col" className="px-3 py-2">Resultado</th></tr></thead>
                  <tbody>
                    {preview.res.rows.slice(0, 12).map((r, i) => {
                      const d = preview.dups[i];
                      return (
                        <tr key={i} className="border-t border-line">
                          <td className="px-3 py-2 text-muted">{preview.res.lines?.[i]}</td>
                          <td className="px-3 py-2 text-paper">{r.full_name}</td>
                          <td className="px-3 py-2 text-muted">{r.email ?? '—'}</td>
                          <td className="px-3 py-2 text-muted">{r.graduation_year ?? '—'}</td>
                          <td className={`px-3 py-2 text-xs font-semibold ${preview.take[i] ? 'text-ok' : d?.kind === 'name' ? 'text-warn' : 'text-muted'}`}>
                            {preview.take[i] ? (d ? 'Se importa (lo has confirmado)' : 'Se importa') : d ? `${DUPLICATE_LABEL[d.kind]}: ${d.match}` : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {preview.res.rows.length > 12 && <p className="border-t border-line px-3 py-2 text-xs text-muted">Y {preview.res.rows.length - 12} filas más.</p>}
              </div>

              {preview.res.errors.length > 0 && (
                <details className="rounded-xl border border-danger/40 p-3 text-sm" open={preview.res.errors.length <= 5}>
                  <summary className="cursor-pointer font-semibold text-paper">{preview.res.errors.length} fila(s) con errores no se importarán</summary>
                  <ul className="mt-2 space-y-1 text-muted">{preview.res.errors.slice(0, 30).map((e) => <li key={e.line}>Línea {e.line}: {e.message}</li>)}</ul>
                </details>
              )}

              {preview.possible > 0 && (
                <label className="flex items-start gap-2 text-sm text-paper">
                  <input type="checkbox" name="include_possible" checked={includePossible} onChange={(e) => setIncludePossible(e.target.checked)} className="mt-1 h-4 w-4" />
                  <span>Importar también los {preview.possible} posibles duplicados (mismo nombre, sin promoción para comparar). Los que ya tienes con el mismo email o nombre y promoción nunca se importan.</span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <SubmitButton pendingText="Importando…" disabled={preview.count === 0}><Upload className="h-4 w-4" aria-hidden /> {preview.count === 0 ? 'Nada nuevo que importar' : `Importar ${preview.count} atleta${preview.count === 1 ? '' : 's'}`}</SubmitButton>
                <p className="text-xs text-muted">Máximo {PORTFOLIO_IMPORT_MAX} por archivo.</p>
              </div>
            </>
          )}
        </form>
      )}

      {/* Paso 3 · informe */}
      {state.error && <div className="mt-3"><Notice tone="danger">{state.error}</Notice></div>}
      {done && (
        <div className="mt-4 rounded-xl border border-line p-4" role="status" data-testid="import-report">
          <p className="text-sm font-semibold text-paper">
            Informe: {report.filter((l) => l.status === 'imported').length} importados · {report.filter((l) => l.status === 'duplicate').length} duplicados · {report.filter((l) => l.status === 'invalid').length} con errores{report.some((l) => l.status === 'skipped') ? ` · ${report.filter((l) => l.status === 'skipped').length} sin importar` : ''}
          </p>
          <button type="button" onClick={() => downloadReport(report)} className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold text-paper hover:border-brass">
            <Download className="h-4 w-4" aria-hidden /> Descargar informe (CSV)
          </button>
        </div>
      )}
      {state.created && state.created.length > 0 && (
        <div className="mt-4 rounded-xl border border-ok/40 p-4">
          <p className="text-sm font-semibold text-paper">Comparte ahora su enlace (solo se muestra esta vez; luego puedes generar otro).</p>
          <ul className="mt-3 divide-y divide-line">
            {state.created.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-paper">{c.name}</span>
                <ShareLinks name={c.name} email={c.email} link={c.link} agencyName={agencyName} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {pending.length > 0 && (
        <ul className="mt-5 divide-y divide-line rounded-xl border border-line" aria-label="Invitaciones de tu cartera">
          {pending.map((r) => <PendingRow key={r.id} r={r} agencyName={agencyName} />)}
        </ul>
      )}
    </section>
  );
}
