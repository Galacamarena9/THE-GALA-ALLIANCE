import Link from 'next/link';
import { Badge, Card, CardTitle, EmptyState, Notice } from '@/components/ui';
import type { FamilyAction, FamilyDeadline } from '@/lib/domain/family';
import { GuardianVerification } from './GuardianVerification';
import { daysBetween } from '@/lib/domain/family';
import type { FamilyChildHome, GuardianLink } from '@/lib/data/family-home';
import { FamilyNotes, FamilyTaskForm } from '@/components/family/FamilyForms';

const DEADLINE_KIND: Record<FamilyDeadline['kind'], { label: string; tone: 'danger' | 'brass' | 'neutral' }> = {
  official: { label: 'Oficial', tone: 'danger' },
  personal: { label: 'Vuestra', tone: 'brass' },
  recommended: { label: 'Recomendada', tone: 'neutral' },
};
const CONTACT_STATUS: Record<string, string> = {
  pending_guardian: 'Espera tu aprobación', pending: 'Pendiente del atleta', accepted: 'Aceptado', declined: 'Rechazado', blocked: 'Bloqueado',
};
const RELATIONSHIP: Record<string, string> = {
  parent: 'Familiar', mother: 'Madre', father: 'Padre', legal_guardian: 'Tutor legal', other_guardian: 'Tutor autorizado', other_family: 'Familiar',
};
const SCOPES: [keyof GuardianLink['scopes'], string][] = [
  ['profile', 'Passport y shortlist'], ['applications', 'Candidaturas y proceso'], ['academics', 'Académico'], ['costs', 'Costes y ofertas'], ['budget', 'Presupuesto familiar'],
  ['documents', 'Documentos'], ['contacts', 'Quién contacta'], ['messages', 'Mensajes'], ['edit', 'Editar su perfil'],
];

const shortDate = (d: string) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00Z`));

/**
 * Family Command Center de un hijo/a. Orden: lo que necesita a la familia → esta semana → proceso → coste → seguridad.
 * Solo muestra lo que la relación permite; cada bloque sin permiso lo dice en lugar de aparecer vacío.
 */
export function FamilyHome({ links, current, home, action, today, switchHref, verificationNotice }: {
  links: GuardianLink[];
  current: GuardianLink;
  home: FamilyChildHome | null;
  action: FamilyAction;
  today: string;
  switchHref: (athleteId: string) => string;
  verificationNotice?: string;
}) {
  const s = current.scopes;
  return (
    <div className="space-y-5">
      {links.length > 1 && (
        <nav aria-label="Elegir hijo o hija" className="flex flex-wrap gap-2">
          {links.map((l) => (
            <Link key={l.id} href={switchHref(l.athleteId)} aria-current={l.id === current.id ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${l.id === current.id ? 'border-brass bg-brass/10 text-paper' : 'border-line text-muted hover:text-paper'}`}>
              {l.name}
            </Link>
          ))}
        </nav>
      )}

      <GuardianVerification linkId={current.id} athleteId={current.athleteId} athleteName={current.name} state={current.guardianState} notice={verificationNotice} />

      {!current.active && (
        <Notice tone="warn">
          {current.status === 'restricted'
            ? `${current.name} ha pausado tu acceso. La relación sigue, pero no verás su información hasta que lo reanude.`
            : `${current.name} ya es mayor de edad y debe confirmar si sigues teniendo acceso. Hasta entonces, su información no es visible.`}
        </Notice>
      )}

      {current.active && home && (
        <>
          <section aria-labelledby="family-action" className="stadium p-6 sm:p-8" style={{ ['--stadium-photo' as string]: 'url(/media/university-campus-sm.webp)' }}>
            <p className="stadium-tag">Acción de la familia{action.urgent ? ' · urgente' : ''}</p>
            <h2 id="family-action" className="mt-4 flex gap-2 font-display text-3xl text-white sm:text-[2.6rem]"><span aria-hidden className="text-brass">→</span>{action.title}</h2>
            <p className="mt-1 text-sm text-muted">{action.why}</p>
            <Link href={action.href} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-brass px-5 text-sm font-semibold text-ink">
              {action.urgent ? 'Revisar ahora' : 'Abrir'}
            </Link>
            {home.approvals.length > 1 && <p className="mt-2 text-xs text-muted">{home.approvals.length} decisiones esperan a la familia. <Link href="/app/family/approvals" className="font-semibold text-paper underline">Verlas todas</Link></p>}
          </section>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardTitle kicker="Próximos 30 días">Plazos</CardTitle>
              {home.deadlines.length ? (
                <ul className="divide-y divide-line">
                  {home.deadlines.slice(0, 6).map((d, i) => {
                    const days = daysBetween(today, d.date);
                    return (
                      <li key={`${d.date}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-paper">{d.label}</p>
                          <p className="text-xs text-muted">{shortDate(d.date)} · {days === 0 ? 'hoy' : days === 1 ? 'mañana' : `en ${days} días`}</p>
                        </div>
                        <Badge tone={DEADLINE_KIND[d.kind].tone}>{DEADLINE_KIND[d.kind].label}</Badge>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted">{s.applications ? 'No hay plazos en los próximos 30 días.' : `${current.name} no comparte sus candidaturas contigo, así que no ves sus plazos oficiales.`}</p>
              )}
              <p className="mt-3 text-xs text-faint">Oficial = lo fija la universidad u organización · Vuestra = la habéis puesto vosotros · Recomendada = la sugiere el proceso.</p>
            </Card>

            <Card>
              <CardTitle kicker="Proceso">Dónde está</CardTitle>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {([['Guardadas', home.process.saved], ['Candidaturas', home.process.applications], ['Ofertas', home.process.offers]] as const).map(([k, v]) => (
                  <div key={k} className="flex flex-col-reverse rounded-xl bg-ink/70 px-2 py-3 ring-1 ring-line/70">
                    <dt className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{k}</dt>
                    <dd className="font-display text-[1.9rem] leading-none tabular-nums text-paper">{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={`/athletes/${current.athleteId}`} className="mt-3 inline-block text-sm text-brass hover:underline">Ver su Passport</Link>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardTitle kicker="Coste real" action={s.costs ? <Link href={`/app/family/costs?child=${current.athleteId}`} className="text-sm text-brass hover:underline">Comparar</Link> : undefined}>
                {s.costs ? (home.scenarios.total ? `${home.scenarios.total} ${home.scenarios.total === 1 ? 'opción' : 'opciones'} en estudio` : 'Aún sin comparar') : 'Sin acceso a costes'}
              </CardTitle>
              {s.costs ? (
                home.scenarios.total ? (
                  <p className="text-sm text-muted">
                    {home.scenarios.incomplete ? `${home.scenarios.incomplete} con información incompleta: os decimos qué falta, nunca inventamos la cifra.` : 'Todas tienen los costes esenciales.'}
                  </p>
                ) : (
                  <p className="text-sm text-muted">Añadid matrícula, alojamiento, comidas y la ayuda confirmada de cada opción. Lo que no sepáis, se queda como «desconocido».</p>
                )
              ) : (
                <p className="text-sm text-muted">{current.name} no comparte los costes contigo. Puede activarlo en sus ajustes.</p>
              )}
            </Card>

            <Card>
              <CardTitle kicker="Documentos" action={s.documents ? <Link href="/app/requests" className="text-sm text-brass hover:underline">Revisar solicitudes</Link> : undefined}>
                {s.documents ? `${home.missingDocuments} por subir · ${home.pendingDocRequests} ${home.pendingDocRequests === 1 ? 'solicitud abierta' : 'solicitudes abiertas'}` : 'Sin acceso a documentos'}
              </CardTitle>
              <p className="text-sm text-muted">
                {s.documents
                  ? 'Ninguna organización ve un documento sin una concesión con finalidad y caducidad. Cada apertura queda registrada.'
                  : `${current.name} no comparte sus documentos contigo.`}
              </p>
            </Card>
          </div>

          <Card>
            <CardTitle kicker="Seguridad" action={<Link href={`/app/family/safety?child=${current.athleteId}`} className="text-sm text-brass hover:underline">Centro de seguridad</Link>}>Quién contacta</CardTitle>
            {s.contacts ? (
              home.contacts.length ? (
                <ul className="divide-y divide-line">
                  {home.contacts.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-paper">{c.org}</p>
                        <p className="text-xs text-muted">
                          {c.orgVerified ? <span title="Afiliación institucional verificada por The Gala Alliance. No es una recomendación ni una garantía.">Organización verificada ✓</span> : 'Organización sin verificar'}
                          {' · '}{shortDate(c.createdAt.slice(0, 10))}
                        </p>
                      </div>
                      <Badge tone={c.status === 'pending_guardian' ? 'warn' : c.status === 'accepted' ? 'ok' : 'neutral'}>{CONTACT_STATUS[c.status] ?? c.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Nadie ha pedido contactar con {current.name} todavía.</p>
              )
            ) : (
              <p className="text-sm text-muted">{current.name} no comparte contigo quién le contacta.</p>
            )}
            <p className="mt-3 text-xs text-faint">«Verificada» significa que hemos comprobado su afiliación institucional. No significa que recomendemos al coach ni que garanticemos la oportunidad.</p>
          </Card>

          {/* Herramientas de la familia: plegadas para que el panel enseñe primero lo que necesita atención. */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <details open={home.notes.length > 0}>
                <summary className="cursor-pointer list-none"><CardTitle kicker="Solo familia" action={<span className="text-sm font-semibold text-brass">{home.notes.length ? `${home.notes.length}` : 'Añadir'}</span>}>Notas</CardTitle></summary>
                <FamilyNotes athleteId={current.athleteId} notes={home.notes} />
              </details>
            </Card>
            <Card>
              <details>
                <summary className="cursor-pointer list-none"><CardTitle kicker="Tareas" action={<span className="text-sm font-semibold text-brass">Crear</span>}>Algo que hacer</CardTitle></summary>
                <FamilyTaskForm athleteId={current.athleteId} />
              </details>
            </Card>
          </div>
        </>
      )}

      <Card>
        <details>
        <summary className="cursor-pointer list-none">
        <CardTitle action={<span className="text-sm font-semibold text-brass">Ver</span>} kicker={`${RELATIONSHIP[current.relationship] ?? 'Familiar'} · ${current.verification === 'admin_verified' ? 'verificado por The Gala Alliance' : current.verification === 'athlete_confirmed' ? 'confirmado por el atleta' : 'sin confirmar'}`}>
          Lo que puedes ver de {current.name}
        </CardTitle>
        </summary>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SCOPES.map(([k, label]) => (
            <li key={k} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
              <span className="text-paper">{label}</span>
              <span className={s[k] && current.active ? 'text-ok' : 'text-faint'}>{s[k] && current.active ? 'Sí' : 'No'}</span>
            </li>
          ))}
          <li className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
            <span className="text-paper">Sus notas privadas</span><span className="text-faint">Nunca</span>
          </li>
        </ul>
        <p className="mt-3 text-xs text-faint">Lo decide {current.name} desde sus ajustes. Si cumple 18 años, tendrá que confirmar si sigues teniendo acceso.</p>
        </details>
      </Card>
    </div>
  );
}

export function FamilyWelcome() {
  return (
    <EmptyState title="Bienvenido a The Gala Alliance">
      Cuando tu hijo o hija acepte la invitación, aquí verás lo importante: documentos, costes, plazos, quién le contacta y qué permisos hay.
      Sin contraseñas compartidas: cada uno con su propia cuenta.
    </EmptyState>
  );
}

/** 10D · Bienvenida en 4 puntos tras aceptar la invitación. Corta: luego, directos al panel. */
export function FamilyOnboarding({ name, scopes }: { name: string; scopes: GuardianLink['scopes'] }) {
  const can = SCOPES.filter(([k]) => scopes[k]).map(([, l]) => l.toLowerCase());
  return (
    <section aria-labelledby="family-welcome" className="stadium mb-5 p-6 sm:p-8" style={{ ['--stadium-photo' as string]: 'url(/media/founder-entrance-sm.webp)' }}>
      <h2 id="family-welcome" className="font-display text-3xl text-white sm:text-4xl">Ya estáis vinculados</h2>
      <ol className="mt-5 grid gap-3 text-sm text-muted sm:grid-cols-2">
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">1 · Con quién:</span> {name}.</li>
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">2 · Qué puedes ver:</span> {can.length ? can.join(', ') : 'nada todavía'}. {name} puede cambiarlo cuando quiera.</li>
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">3 · Qué necesita tu aprobación:</span> si es menor, los contactos de organizaciones, los documentos que pidan y la participación en trials.</li>
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">4 · Cómo se protege:</span> ninguna organización ve un documento sin vuestro permiso, y el presupuesto familiar nunca se enseña a nadie.</li>
      </ol>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <Link href="/app/notifications" className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-ink/40 px-4 text-paper hover:border-brass">Elegir qué avisos recibir</Link>
        <Link href="/app/family" className="inline-flex min-h-11 items-center rounded-full bg-brass px-4 font-semibold text-ink">Ir al panel</Link>
      </div>
    </section>
  );
}
