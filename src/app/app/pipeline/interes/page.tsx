import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadAgencyCases } from '@/lib/data/agency-cases';
import { stageLabel } from '@/lib/domain/agency-cases';
import { INTEREST_LIMIT, SIGNAL_TEXT, SIGNAL_TONE, interestSignal, sortInterest, summarizeInterest, viewsText, type OutreachInterestRow } from '@/lib/domain/outreach-interest';
import { Badge, ButtonLink, EmptyState, Notice, PageHeader } from '@/components/ui';
import { DataGapNotice } from '@/components/agency/DataGapNotice';

export const metadata: Metadata = { title: 'Interés de los programas' };

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Interés de los programas: de todos los envíos a coaches de la agencia, quién ha abierto el enlace privado al
 * Passport y a quién toca escribir otra vez. Datos: agency_outreach_interest() (solo procesos que puedes ver).
 */
export default async function OutreachInterestPage() {
  const session = await requireSession(['agent']);
  const data = await loadAgencyCases(session.userId);
  const header = (
    <PageHeader
      kicker="Agencia · Seguimiento"
      title={<>Interés de los <em>programas</em></>}
      description="Qué coaches han abierto el Passport que les enviaste y a quién toca escribir otra vez. Solo se cuentan las aperturas del enlace privado: el correo sale de tu buzón y no se rastrea."
      action={<ButtonLink href="/app/pipeline" variant="ghost">Volver a procesos</ButtonLink>}
    />
  );

  if (!data.agencies.length) {
    return (
      <>
        {header}
        <EmptyState title="Primero, tu agencia" action={<ButtonLink href="/app/organization">Crear o unirme a una agencia</ButtonLink>}>
          Los envíos a coaches salen de los procesos de una agencia verificada.
        </EmptyState>
      </>
    );
  }

  const supabase = await createClient();
  const { data: raw, error } = await supabase.rpc('agency_outreach_interest');
  if (error) {
    return (
      <>
        {header}
        <Notice tone="danger">No hemos podido cargar el interés de los programas. Vuelve a intentarlo en unos minutos.</Notice>
      </>
    );
  }

  const rows = sortInterest((raw ?? []) as OutreachInterestRow[]);
  // El nombre sale del proceso (como en Procesos), también si la representación ya terminó.
  const caseName = new Map(data.cases.map((c) => [c.id, c.athleteName]));
  const athleteName = new Map(data.athletes.map((a) => [a.id, a.name]));
  const nameOf = (r: OutreachInterestRow) => caseName.get(r.case_id) || athleteName.get(r.athlete_id) || 'Atleta';
  const s = summarizeInterest(rows);
  const now = new Date();

  return (
    <>
      {header}
      {/* Los nombres salen de los procesos y de la cartera: si no cargaron, se dice (si no, saldría «Atleta»). */}
      <DataGapNotice failed={data.failed} only={['procesos', 'representaciones', 'fichas']} />
      {!rows.length ? (
        <EmptyState title="Aún no hay envíos" action={<ButtonLink href="/app/pipeline">Ir a procesos</ButtonLink>}>
          Los correos a coaches se preparan desde la ficha de un proceso en la fase «Aprobado para contactar», con el permiso de contacto del atleta. Cuando el coach abra el enlace, lo verás aquí.
        </EmptyState>
      ) : (
        <>
          <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="interest-summary">
            {[
              { k: 'Enviados', v: s.sent },
              { k: 'Abiertos', v: s.opened },
              { k: 'Abiertos sin respuesta', v: s.followUp, warn: s.followUp > 0 },
              { k: 'Respondidos', v: s.replied },
            ].map((x) => (
              <div key={x.k} className="rounded-2xl border border-line bg-surface p-4">
                <dt className="text-xs text-faint">{x.k}</dt>
                <dd className={`mt-1 font-display text-3xl font-bold ${x.warn ? 'text-brass' : 'text-paper'}`}>{x.v}</dd>
              </div>
            ))}
          </dl>

          {rows.length >= INTEREST_LIMIT && (
            <div className="mb-4"><Notice tone="warn">Se muestran los {INTEREST_LIMIT} envíos más prioritarios (primero los abiertos sin respuesta y los enviados sin abrir). Las cifras de arriba se refieren solo a ellos.</Notice></div>
          )}

          <ul className="space-y-3" data-testid="interest-list">
            {rows.map((r) => {
              const signal = interestSignal(r);
              return (
                <li key={r.id} className="rounded-2xl border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-paper">
                        {nameOf(r)} <span className="text-muted">→</span> {r.institution_name}
                      </p>
                      <p className="mt-1 break-all text-sm text-muted">{r.to_email}</p>
                    </div>
                    <Badge tone={SIGNAL_TONE[signal]} dot>{SIGNAL_TEXT[signal]}</Badge>
                  </div>
                  <p className="mt-3 text-sm text-paper">{viewsText(r, now)}</p>
                  <p className="mt-1 text-xs text-faint">
                    {r.sent_at ? `Enviado el ${shortDate(r.sent_at)}` : `Preparado el ${shortDate(r.created_at)}`}
                    {r.replied_at ? ` · respondió el ${shortDate(r.replied_at)}` : ''}
                    {` · fase: ${stageLabel(r.stage)}`}
                    {!r.link_active ? ' · el enlace ya no está activo (caducado o revocado)' : ''}
                  </p>
                  <Link href={`/app/pipeline/${r.case_id}`} className="mt-3 inline-block text-sm text-brass underline">Abrir el proceso</Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
