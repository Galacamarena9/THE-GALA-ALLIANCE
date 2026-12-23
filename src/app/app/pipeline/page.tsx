import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadAgencyCases } from '@/lib/data/agency-cases';
import { CASE_PHASES, cycleOptions, canWrite, stageLabel } from '@/lib/domain/agency-cases';
import { loadPortfolio } from '@/lib/data/portfolio';
import { OpenCaseForm } from '@/components/agency/CaseForms';
import { PipelineBoard } from '@/components/agency/PipelineBoard';
import { loadNextActions } from '@/lib/data/next-actions';
import { ButtonLink, Card, CardTitle, EmptyState, Notice, PageHeader } from '@/components/ui';
import { getT } from '@/lib/i18n/server-t';
import { DataGapNotice } from '@/components/agency/DataGapNotice';

export const metadata: Metadata = { title: 'Procesos de recruiting' };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function PipelinePage({ searchParams }: { searchParams: SP }) {
  const session = await requireSession(['agent']);
  const sp = await searchParams;
  const tx = await getT();
  const view = one(sp.view) === 'table' ? 'table' : 'board';
  const athleteFilter = one(sp.athlete);
  const ownerFilter = one(sp.owner);
  const data = await loadAgencyCases(session.userId);

  if (!data.agencies.length) {
    return (
      <>
        <PageHeader kicker="Agencia" title="Procesos" description="Cada atleta con cada universidad, en un solo sitio." />
        <EmptyState title="Primero, tu agencia" action={<ButtonLink href="/app/organization">Crear o unirme a una agencia</ButtonLink>}>
          Los procesos pertenecen a una agencia verificada, no a una persona. Así el equipo comparte la información y nada se pierde si alguien se va.
        </EmptyState>
      </>
    );
  }

  const supabase = await createClient();
  const { data: sports } = await supabase.from('sports').select('id, name_es').eq('active', true).order('name_es');
  const sportName = new Map(((sports ?? []) as { id: string; name_es: string }[]).map((s) => [s.id, s.name_es]));

  const writable = data.agencies.filter((a) => canWrite(data.myRole.get(a.id)));
  // ?athlete= llega desde la ficha 360 del atleta: se filtra en el servidor y se muestra como aviso con «Ver todos».
  // El resto de filtros (texto, deporte, división, responsable, vencidas) va en el cliente sobre los procesos cargados.
  const cases = data.cases.filter((c) => !athleteFilter || c.athleteId === athleteFilter);
  const athleteName = athleteFilter ? data.athletes.find((a) => a.id === athleteFilter)?.name ?? cases[0]?.athleteName ?? null : null;
  const actions = await loadNextActions(session.userId, cases);
  // Promoción: la misma que ya ve la agencia en su cartera (loadPortfolio está en caché: no hay consulta extra).
  const { entries } = await loadPortfolio(session.userId);
  const gradYearOf = new Map(entries.map((e) => [e.athleteId, e.graduationYear]));
  const athletes = [...new Map(data.athletes.map((a) => [a.id, a])).values()];

  return (
    <>
      <PageHeader
        kicker="Agencia · De la introducción a la firma"
        title={<>Cada paso <em>cuenta</em></>}
        description="Cada atleta con cada universidad y temporada: en qué fase está, quién lo lleva y qué toca hacer."
        action={
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/app/pipeline/interes" variant="ghost">Interés de los programas</ButtonLink>
            <ButtonLink href="/app/contacts" variant="ghost">Universidades y coaches</ButtonLink>
            <ButtonLink href="/app/pipeline/team" variant="ghost">Equipo</ButtonLink>
            <ButtonLink href="/api/agency/export" variant="ghost" prefetch={false}>Exportar CSV</ButtonLink>
          </div>
        }
      />

      {one(sp.movido) && (
        <div className="mb-4"><Notice tone="danger">{one(sp.movido) === 'sin_permiso' ? tx('No se ha movido: el proceso ya está comprometido o tu rol en la agencia no permite cambiar su fase.') : tx('No se ha podido mover el proceso. Inténtalo de nuevo; si se repite, ábrelo y cambia la fase desde su ficha.')}</Notice></div>
      )}
      <DataGapNotice failed={data.failed} only={['procesos', 'representaciones', 'fichas', 'equipo']} tx={tx} />

      <details id="nuevo-proceso" className="mb-6 scroll-mt-24 rounded-[var(--radius-card)] border border-line bg-surface p-5" open={!data.cases.length}>
        <summary className="cursor-pointer font-display text-xl font-bold uppercase text-paper">Abrir un proceso</summary>
        <div className="mt-4">
          {!writable.length ? (
            <p className="text-sm text-muted">Tu rol en la agencia es de solo lectura. Pide a un administrador que lo cambie si necesitas abrir procesos.</p>
          ) : !athletes.length ? (
            <p className="text-sm text-muted">
              Todavía no hay atletas que hayan aceptado tu representación. Los procesos solo se abren con su permiso: <Link href="/app/portfolio" className="text-brass underline">envía una propuesta desde Cartera</Link>.
            </p>
          ) : (
            <OpenCaseForm
              agencies={writable.map((a) => ({ id: a.id, name: a.name }))}
              athletes={athletes}
              contacts={data.contacts.map((c) => ({ id: c.id, name: `${c.name} · ${c.institutionName}`, agencyId: c.agencyId }))}
              sports={[...sportName].map(([id, name]) => ({ id, name }))}
              cycles={cycleOptions()}
            />
          )}
        </div>
      </details>

      {athleteFilter && (
        <div className="mb-4">
          <Notice tone="neutral">
            {tx('Solo ves los procesos de')} <strong className="text-paper">{athleteName ?? tx('este atleta')}</strong>.{' '}
            <Link href={view === 'table' ? '/app/pipeline?view=table' : '/app/pipeline'} className="font-semibold text-brass underline">{tx('Ver todos los procesos')}</Link>
          </Notice>
        </div>
      )}

      {!cases.length ? (
        <EmptyState title="Ningún proceso todavía">
          Abre el primero: un atleta, una universidad y una temporada. A partir de ahí, cada cambio de fase queda registrado con fecha y autor.
        </EmptyState>
      ) : (
        <PipelineBoard cases={cases} view={view} sportName={sportName} actions={actions} canMove={new Set(writable.map((a) => a.id))}
          gradYearOf={gradYearOf} initialOwner={ownerFilter} />
      )}

      <Card className="mt-8">
        <CardTitle kicker={tx('Las 5 fases')}>{tx('Cómo se mueve un proceso')}</CardTitle>
        <p className="mb-4 text-sm text-muted">{tx('El tablero muestra las 5 fases. Dentro de cada una, el proceso avanza por pasos más finos, que cambias desde la ficha del proceso.')}</p>
        <ol className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
          {CASE_PHASES.map((p, i) => (
            <li key={p.id}>
              <p className="flex gap-2"><span className="font-display font-bold text-brass">{i + 1}</span><span className="font-semibold text-paper">{tx(p.label)}</span></p>
              <p className="mt-1 text-muted">{tx(p.hint)}</p>
              <ul className="mt-2 space-y-0.5 text-xs text-faint" aria-label={`${tx('Pasos de')} ${tx(p.label)}`}>
                {p.stages.map((id) => <li key={id}>· {tx(stageLabel(id))}</li>)}
              </ul>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-faint">{tx('Un proceso cerrado o en pausa sale del tablero y conserva todo su historial.')}</p>
      </Card>
    </>
  );
}
