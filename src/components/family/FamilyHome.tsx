import Link from 'next/link';
import { Badge, Card, CardTitle, EmptyState, Notice } from '@/components/ui';
import type { FamilyAction, FamilyDeadline } from '@/lib/domain/family';
import { GuardianVerification } from './GuardianVerification';
import { daysBetween } from '@/lib/domain/family';
import type { FamilyChildHome, GuardianLink } from '@/lib/data/family-home';
import { FamilyNotes, FamilyTaskForm } from '@/components/family/FamilyForms';
import { dateLocale, makeT } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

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

const shortDate = (d: string, locale: Locale = 'es') => new Intl.DateTimeFormat(dateLocale(locale), { day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00Z`));

/**
 * Family Command Center de un hijo/a. Orden: lo que necesita a la familia → esta semana → proceso → coste → seguridad.
 * Solo muestra lo que la relación permite; cada bloque sin permiso lo dice en lugar de aparecer vacío.
 */
export function FamilyHome({ links, current, home, action, today, switchHref, verificationNotice, locale = 'es' }: {
  links: GuardianLink[];
  current: GuardianLink;
  home: FamilyChildHome | null;
  action: FamilyAction;
  today: string;
  switchHref: (athleteId: string) => string;
  verificationNotice?: string;
  locale?: Locale;
}) {
  const tx = makeT(locale);
  const s = current.scopes;
  return (
    <div className="space-y-5">
      {links.length > 1 && (
        <nav aria-label={tx('Elegir hijo o hija')} className="flex flex-wrap gap-2">
          {links.map((l) => (
            <Link key={l.id} href={switchHref(l.athleteId)} aria-current={l.id === current.id ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium ${l.id === current.id ? 'border-brass bg-brass/10 text-paper' : 'border-line text-muted hover:text-paper'}`}>
              {l.name}
            </Link>
          ))}
        </nav>
      )}

      <GuardianVerification linkId={current.id} athleteId={current.athleteId} athleteName={current.name} state={current.guardianState} notice={verificationNotice} locale={locale} />

      {!current.active && (
        <Notice tone="warn">
          {current.status === 'restricted'
            ? `${current.name} ${tx('ha pausado tu acceso. La relación sigue, pero no verás su información hasta que lo reanude.')}`
            : `${current.name} ${tx('ya es mayor de edad y debe confirmar si sigues teniendo acceso. Hasta entonces, su información no es visible.')}`}
        </Notice>
      )}

      {current.active && home && (
        <>
          <section aria-labelledby="family-action" className="stadium p-6 sm:p-8" style={{ ['--stadium-photo' as string]: 'url(/media/university-campus-sm.webp)' }}>
            <p className="stadium-tag">{tx('Acción de la familia')}{action.urgent ? ` · ${tx('urgente')}` : ''}</p>
            <h2 id="family-action" className="mt-4 flex gap-2 font-display text-3xl text-white sm:text-[2.6rem]"><span aria-hidden className="text-brass">→</span>{action.title}</h2>
            <p className="mt-1 text-sm text-muted">{action.why}</p>
            <Link href={action.href} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-brass px-5 text-sm font-semibold text-ink">
              {action.urgent ? tx('Revisar ahora') : tx('Abrir')}
            </Link>
            {home.approvals.length > 1 && <p className="mt-2 text-xs text-muted">{home.approvals.length} {tx('decisiones esperan a la familia.')} <Link href="/app/family/approvals" className="font-semibold text-paper underline">{tx('Verlas todas')}</Link></p>}
          </section>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardTitle kicker={tx('Próximos 30 días')}>{tx('Plazos')}</CardTitle>
              {home.deadlines.length ? (
                <ul className="divide-y divide-line">
                  {home.deadlines.slice(0, 6).map((d, i) => {
                    const days = daysBetween(today, d.date);
                    return (
                      <li key={`${d.date}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-paper">{d.label}</p>
                          <p className="text-xs text-muted">{shortDate(d.date, locale)} · {days === 0 ? tx('hoy') : days === 1 ? tx('mañana') : locale === 'en' ? `in ${days} days` : `en ${days} días`}</p>
                        </div>
                        <Badge tone={DEADLINE_KIND[d.kind].tone}>{tx(DEADLINE_KIND[d.kind].label)}</Badge>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted">{s.applications ? tx('No hay plazos en los próximos 30 días.') : `${current.name} ${tx('no comparte sus candidaturas contigo, así que no ves sus plazos oficiales.')}`}</p>
              )}
              <p className="mt-3 text-xs text-faint">{tx('Oficial = lo fija la universidad u organización · Vuestra = la habéis puesto vosotros · Recomendada = la sugiere el proceso.')}</p>
            </Card>

            <Card>
              <CardTitle kicker={tx('Proceso')}>{tx('Dónde está')}</CardTitle>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {([['Guardadas', home.process.saved], ['Candidaturas', home.process.applications], ['Ofertas', home.process.offers]] as const).map(([k, v]) => (
                  <div key={k} className="flex flex-col-reverse rounded-xl bg-ink/70 px-2 py-3 ring-1 ring-line/70">
                    <dt className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{tx(k)}</dt>
                    <dd className="font-display text-[1.9rem] leading-none tabular-nums text-paper">{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={`/athletes/${current.athleteId}`} className="mt-3 inline-block text-sm text-brass hover:underline">{tx('Ver su Passport')}</Link>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardTitle kicker={tx('Coste real')} action={s.costs ? <Link href={`/app/family/costs?child=${current.athleteId}`} className="text-sm text-brass hover:underline">{tx('Comparar')}</Link> : undefined}>
                {s.costs ? (home.scenarios.total ? `${home.scenarios.total} ${home.scenarios.total === 1 ? tx('opción en estudio') : tx('opciones en estudio')}` : tx('Aún sin comparar')) : tx('Sin acceso a costes')}
              </CardTitle>
              {s.costs ? (
                home.scenarios.total ? (
                  <p className="text-sm text-muted">
                    {home.scenarios.incomplete ? `${home.scenarios.incomplete} ${tx('con información incompleta: os decimos qué falta, nunca inventamos la cifra.')}` : tx('Todas tienen los costes esenciales.')}
                  </p>
                ) : (
                  <p className="text-sm text-muted">{tx('Añadid matrícula, alojamiento, comidas y la ayuda confirmada de cada opción. Lo que no sepáis, se queda como «desconocido».')}</p>
                )
              ) : (
                <p className="text-sm text-muted">{current.name} {tx('no comparte los costes contigo. Puede activarlo en sus ajustes.')}</p>
              )}
            </Card>

            <Card>
              <CardTitle kicker={tx('Documentos')} action={s.documents ? <Link href="/app/requests" className="text-sm text-brass hover:underline">{tx('Revisar solicitudes')}</Link> : undefined}>
                {s.documents ? `${home.missingDocuments} ${tx('por subir')} · ${home.pendingDocRequests} ${home.pendingDocRequests === 1 ? tx('solicitud abierta') : tx('solicitudes abiertas')}` : tx('Sin acceso a documentos')}
              </CardTitle>
              <p className="text-sm text-muted">
                {s.documents
                  ? tx('Ninguna organización ve un documento sin una concesión con finalidad y caducidad. Cada apertura queda registrada.')
                  : `${current.name} ${tx('no comparte sus documentos contigo.')}`}
              </p>
            </Card>
          </div>

          <Card>
            <CardTitle kicker={tx('Seguridad')} action={<Link href={`/app/family/safety?child=${current.athleteId}`} className="text-sm text-brass hover:underline">{tx('Centro de seguridad')}</Link>}>{tx('Quién contacta')}</CardTitle>
            {s.contacts ? (
              home.contacts.length ? (
                <ul className="divide-y divide-line">
                  {home.contacts.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-paper">{c.org}</p>
                        <p className="text-xs text-muted">
                          {c.orgVerified ? <span title={tx('Afiliación institucional verificada por The Gala Alliance. No es una recomendación ni una garantía.')}>{tx('Organización verificada ✓')}</span> : tx('Organización sin verificar')}
                          {' · '}{shortDate(c.createdAt.slice(0, 10), locale)}
                        </p>
                      </div>
                      <Badge tone={c.status === 'pending_guardian' ? 'warn' : c.status === 'accepted' ? 'ok' : 'neutral'}>{CONTACT_STATUS[c.status] ? tx(CONTACT_STATUS[c.status]) : c.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">{tx('Nadie ha pedido contactar con')} {current.name} {tx('todavía.')}</p>
              )
            ) : (
              <p className="text-sm text-muted">{current.name} {tx('no comparte contigo quién le contacta.')}</p>
            )}
            <p className="mt-3 text-xs text-faint">{tx('«Verificada» significa que hemos comprobado su afiliación institucional. No significa que recomendemos al coach ni que garanticemos la oportunidad.')}</p>
          </Card>

          {/* Herramientas de la familia: plegadas para que el panel enseñe primero lo que necesita atención. */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <details open={home.notes.length > 0}>
                <summary className="cursor-pointer list-none"><CardTitle kicker={tx('Solo familia')} action={<span className="text-sm font-semibold text-brass">{home.notes.length ? `${home.notes.length}` : tx('Añadir')}</span>}>{tx('Notas')}</CardTitle></summary>
                <FamilyNotes athleteId={current.athleteId} notes={home.notes} />
              </details>
            </Card>
            <Card>
              <details>
                <summary className="cursor-pointer list-none"><CardTitle kicker={tx('Tareas')} action={<span className="text-sm font-semibold text-brass">{tx('Crear')}</span>}>{tx('Algo que hacer')}</CardTitle></summary>
                <FamilyTaskForm athleteId={current.athleteId} />
              </details>
            </Card>
          </div>
        </>
      )}

      <Card>
        <details>
        <summary className="cursor-pointer list-none">
        <CardTitle action={<span className="text-sm font-semibold text-brass">{tx('Ver')}</span>} kicker={`${tx(RELATIONSHIP[current.relationship] ?? 'Familiar')} · ${current.verification === 'admin_verified' ? tx('verificado por The Gala Alliance') : current.verification === 'athlete_confirmed' ? tx('confirmado por el atleta') : tx('sin confirmar')}`}>
          {tx('Lo que puedes ver de')} {current.name}
        </CardTitle>
        </summary>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SCOPES.map(([k, label]) => (
            <li key={k} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
              <span className="text-paper">{tx(label)}</span>
              <span className={s[k] && current.active ? 'text-ok' : 'text-faint'}>{s[k] && current.active ? tx('Sí') : tx('No')}</span>
            </li>
          ))}
          <li className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
            <span className="text-paper">{tx('Sus notas privadas')}</span><span className="text-faint">{tx('Nunca')}</span>
          </li>
        </ul>
        <p className="mt-3 text-xs text-faint">{tx('Lo decide')} {current.name} {tx('desde sus ajustes. Si cumple 18 años, tendrá que confirmar si sigues teniendo acceso.')}</p>
        </details>
      </Card>
    </div>
  );
}

export function FamilyWelcome({ locale = 'es' }: { locale?: Locale } = {}) {
  const tx = makeT(locale);
  return (
    <EmptyState title={tx('Bienvenido a The Gala Alliance')}>
      {tx('Cuando tu hijo o hija acepte la invitación, aquí verás lo importante: documentos, costes, plazos, quién le contacta y qué permisos hay.')}
      {' '}{tx('Sin contraseñas compartidas: cada uno con su propia cuenta.')}
    </EmptyState>
  );
}

/** 10D · Bienvenida en 4 puntos tras aceptar la invitación. Corta: luego, directos al panel. */
export function FamilyOnboarding({ name, scopes, locale = 'es' }: { name: string; scopes: GuardianLink['scopes']; locale?: Locale }) {
  const tx = makeT(locale);
  // «Passport» es nombre de producto: en inglés no se pasa a minúsculas.
  const can = SCOPES.filter(([k]) => scopes[k]).map(([, l]) => (locale === 'en' ? tx(l).replace(/^(?!Passport)\w/, (c) => c.toLowerCase()) : l.toLowerCase()));
  return (
    <section aria-labelledby="family-welcome" className="stadium mb-5 p-6 sm:p-8" style={{ ['--stadium-photo' as string]: 'url(/media/founder-entrance-sm.webp)' }}>
      <h2 id="family-welcome" className="font-display text-3xl text-white sm:text-4xl">{tx('Ya estáis vinculados')}</h2>
      <ol className="mt-5 grid gap-3 text-sm text-muted sm:grid-cols-2">
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">{tx('1 · Con quién:')}</span> {name}.</li>
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">{tx('2 · Qué puedes ver:')}</span> {can.length ? can.join(', ') : tx('nada todavía')}. {name} {tx('puede cambiarlo cuando quiera.')}</li>
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">{tx('3 · Qué necesita tu aprobación:')}</span> {tx('si es menor, los contactos de organizaciones, los documentos que pidan y la participación en trials.')}</li>
        <li className="rounded-xl bg-ink/60 p-3.5 backdrop-blur-sm"><span className="font-semibold text-lime">{tx('4 · Cómo se protege:')}</span> {tx('ninguna organización ve un documento sin vuestro permiso, y el presupuesto familiar nunca se enseña a nadie.')}</li>
      </ol>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <Link href="/app/notifications" className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-ink/40 px-4 text-paper hover:border-brass">{tx('Elegir qué avisos recibir')}</Link>
        <Link href="/app/family" className="inline-flex min-h-11 items-center rounded-full bg-brass px-4 font-semibold text-ink">{tx('Ir al panel')}</Link>
      </div>
    </section>
  );
}
