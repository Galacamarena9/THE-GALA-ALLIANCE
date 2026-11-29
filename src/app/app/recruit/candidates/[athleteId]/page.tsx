import type { ApplicationStatus } from '@/lib/types';
import { PIPELINE_STATUS_LABEL } from '@/lib/domain/labels';
import { formatHeight } from '@/lib/i18n/format';
import { getT } from '@/lib/i18n/server-t';
import { dateLocale } from '@/lib/i18n/t';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadCatalog } from '@/lib/data/athlete';
import { currentRecruitOrg, loadCandidate } from '@/lib/data/recruit';
import { loadInvitableTrials } from '@/lib/data/trials';
import { canInviteToTrials, eventWhen } from '@/lib/domain/trials';
import { InviteToTrialButton } from '@/components/trials/TrialApply';
import { INFO_KIND_LABEL, INTERNAL_STAGES, INTERNAL_STAGE_LABEL, needFit, type InternalStage, type NeedCriteria } from '@/lib/domain/recruit';
import { PROVENANCE_LABEL } from '@/lib/domain/passport';
import { Badge, Card, CardTitle, Notice, PageHeader, buttonClass } from '@/components/ui';
import { MediaSwitcher } from '@/components/recruit/MediaSwitcher';
import { RecruitShell } from '@/components/recruit/RecruitShell';
import { AddToShortlist, InfoRequestForm, OrgNoteForm, OrgOfferForm, OrgTaskForm } from '@/components/recruit/RecruitForms';
import { ContactRequestForm, ReportButton } from '@/components/forms';
import { addCandidate, deleteOrgNote, openSharedDocument, toggleOrgTask, updateCandidate } from '@/app/actions/recruit';
import type { DataSource } from '@/lib/types';
import { effectiveNcaaDivision, ncaaWindow, needsDivision } from '@/lib/domain/ncaa';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('Candidato') };
}

const ACT: Record<string, string> = {
  candidate_created: 'Entró en el pipeline', stage_changed: 'Cambio de etapa', assigned: 'Asignado', shortlisted: 'Añadido a shortlist', unshortlisted: 'Quitado de shortlist',
  reviewed: 'Revisado', note_added: 'Nota interna', task_created: 'Tarea creada', task_done: 'Tarea hecha', info_requested: 'Información solicitada',
  info_shared: 'El atleta compartió información', info_declined: 'El atleta rechazó la solicitud', document_accessed: 'Documento consultado', offer_recorded: 'Oferta registrada',
};
const Locked = ({ what, suffix }: { what: string; suffix: string }) => <p className="flex items-center gap-2 text-sm text-muted">🔒 {what}: {suffix}</p>;

export default async function CandidatePage({ params, searchParams }: { params: Promise<{ athleteId: string }>; searchParams: Promise<{ org?: string; need?: string }> }) {
  const tx = await getT();
  const fmt = new Intl.DateTimeFormat(dateLocale(tx.locale), { day: 'numeric', month: 'short' });
  const session = await requireSession();
  const [{ athleteId }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(athleteId)) notFound();
  const { orgs, org } = await currentRecruitOrg(session.userId, sp.org);
  if (!org) notFound();
  const [d, catalog] = await Promise.all([loadCandidate(org, athleteId), loadCatalog()]);
  if (!d) {
    return (<><PageHeader kicker={tx('Candidato')} title={tx('Perfil no disponible')} /><Notice tone="warn">{tx('Este atleta no comparte su perfil con vuestra organización (o ya no está disponible). Gala no muestra datos que no tengas permiso para ver.')}</Notice></>);
  }
  const supabase = await createClient();
  const [{ data: minorRow }, { data: needs }, { data: lists }] = await Promise.all([
    supabase.rpc('viewer_is_minor', { p_user: athleteId }),
    supabase.from('recruiting_needs').select('id, title, sport_id, position_ids, class_years, min_height_cm, requires_video, requires_documented_academics, countries').eq('organization_id', org.id).eq('status', 'active'),
    supabase.from('org_shortlists').select('id, name').eq('organization_id', org.id).is('archived_at', null),
  ]);
  const minor = minorRow !== false;
  // «Invitar a prueba»: solo clubes y academias verificados con permiso de contacto (nunca universidades/colleges).
  const invitable = org.caps.has('contact') && canInviteToTrials([org]) ? await loadInvitableTrials(session.userId) : { allowed: false, trials: [] };
  const orgTrials = invitable.trials.filter((t) => t.organization_id === org.id).map((t) => ({ id: t.id, title: t.title, when: eventWhen(t.start_at, t.timezone) }));
  const need = (needs ?? []).find((n) => n.id === sp.need) ?? (needs ?? [])[0];
  const verifiedStats = d.stats.filter((s) => s.source !== 'self_reported').length;
  const fit = need ? needFit(need as NeedCriteria, { ...d.dir, academics_documented: d.academics ? d.academics.gpa_source !== 'self_reported' : null, verified_stats: d.stats.length ? verifiedStats : null }) : null;
  const pos = catalog.positions.find((p) => p.id === d.dir.primary_position_id)?.name_es;
  const sport = catalog.sports.find((s) => s.id === d.dir.sport_id)?.name_es;
  const memberName = new Map(d.members.map((m) => [m.id, m.name]));
  const c = d.candidate;
  const highlight = d.videos.find((v) => v.kind === 'highlight') ?? d.videos[0];
  // QA coach #7 · Ventana NCAA visible antes de escribir (espejo de public.ncaa_contact_closed; la BD es quien bloquea).
  const isCollege = needsDivision(org.type);
  const ncaa = isCollege ? ncaaWindow(d.dir.graduation_year ?? null, effectiveNcaaDivision(org.type, org.division), d.dir.sport_id ?? null) : null;
  const ncaaClosed = !!ncaa && !ncaa.open;
  const opensLabel = ncaa?.opensOn ? new Intl.DateTimeFormat(dateLocale(tx.locale), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${ncaa.opensOn}T12:00:00Z`)) : '';
  const ncaaBadge = ncaa && (ncaaClosed
    ? <Badge tone="warn">{tx('Contacto desde')} {opensLabel}</Badge>
    : <Badge tone="ok">{tx('Contacto disponible')}</Badge>);
  const ncaaNotice = ncaaClosed && (
    <Notice tone="warn">
      {tx('Ventana de contacto NCAA cerrada hasta el')} {opensLabel}. {tx('Hasta entonces no se pueden enviar solicitudes de contacto, de información ni invitaciones.')}
      {!org.division && <> {tx('Vuestra organización no tiene división declarada: se aplica la regla D-I.')}</>}
    </Notice>
  );

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/app/recruit/candidates" className="text-muted hover:text-brass">{tx('← Pipeline')}</Link></p>
      <PageHeader kicker={[sport, pos, d.dir.graduation_year && `${tx('Clase')} ${d.dir.graduation_year}`].filter(Boolean).join(' · ') || tx('Candidato')} title={d.dir.display_name}
        description={<>{d.dir.country ?? ''}{d.dir.height_cm ? ` · ${formatHeight(d.dir.height_cm, tx.locale)}` : ''}{d.dir.current_team ? ` · ${d.dir.current_team}` : ''}</>}
        action={<span className="flex flex-wrap items-center gap-2">{ncaaBadge}<Link href={`/athletes/${athleteId}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-paper">{tx('Passport completo')}</Link><AddToShortlist athlete={athleteId} lists={(lists ?? []).map((l) => ({ id: l.id, name: l.name }))} fit={fit?.score ?? null} /></span>} />
      <RecruitShell org={org} orgs={orgs} active="/app/recruit/candidates">
        {minor && <Notice tone="brass">{tx('🛡️ Protecciones de menor activas: sin datos de contacto directos; cualquier contacto o solicitud pasa por Gala y su familia.')}</Notice>}
        <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
          <div className="min-w-0 space-y-6">
            {/* Vídeo primero: es lo primero que mira un coach. */}
            <Card>
              <CardTitle kicker={tx('Vídeo')}>{highlight ? highlight.title || tx('Highlight reel') : tx('Vídeo')}</CardTitle>
              {highlight ? (
                <>
                  <MediaSwitcher videos={d.videos} athlete={d.dir.display_name ?? tx('Atleta')} />
                  {!d.videos.some((v) => v.kind === 'full_game') && <p className="mt-2 text-xs text-warn">{tx('⚠ Sin partido completo compartido. Puedes solicitarlo abajo.')}</p>}
                </>
              ) : d.dir.has_video ? <p className="text-sm text-muted">{tx('Vídeo disponible en el Passport.')}</p> : <Locked what={tx('Vídeo')} suffix={tx('privado o no compartido con vuestra organización.')} />}
            </Card>

            {fit && need && (
              <Card>
                <CardTitle kicker={tx(`Encaje con «${need.title}»`)}>{fit.blocked ? tx('No cumple un requisito') : fit.score != null ? `${fit.score}%` : tx('Datos insuficientes')}</CardTitle>
                <ul className="grid gap-1 text-sm sm:grid-cols-2">
                  {fit.met.map((x) => <li key={x.key} className="text-ok">✓ {tx(x.label)}</li>)}
                  {fit.unmet.map((x) => <li key={x.key} className="text-danger">✕ {tx(x.label)}</li>)}
                  {fit.missing.map((x) => <li key={x.key} className="text-warn">⚠ {tx(x.label)}: {tx('no disponible')}</li>)}
                </ul>
                <p className="mt-2 text-[11px] text-faint">{tx('Compatibilidad con criterios registrados, no valoración del talento ni ranking.')}</p>
                {(needs ?? []).length > 1 && <p className="mt-2 flex flex-wrap gap-2 text-xs">{(needs ?? []).map((n) => <Link key={n.id} href={`?need=${n.id}`} className={n.id === need.id ? 'font-semibold text-brass' : 'text-muted'}>{n.title}</Link>)}</p>}
              </Card>
            )}

            <Card>
              <CardTitle kicker={tx('Rendimiento')}>{tx('Estadísticas')}</CardTitle>
              {d.stats.length ? (
                <ul className="divide-y divide-line text-sm">
                  {d.stats.map((s, i) => {
                    const def = s.sport_stat_definitions as unknown as { label_es: string; label_en?: string | null; unit: string | null } | null;
                    return <li key={i} className="flex justify-between gap-2 py-2"><span className="text-paper">{(tx.locale === 'en' ? def?.label_en : null) ?? def?.label_es} <span className="text-xs text-muted">· {s.season}{s.competition ? ` · ${s.competition}` : ''}</span></span><span className="font-semibold text-paper">{s.value}{def?.unit ? ` ${def.unit}` : ''} <Badge tone={s.source === 'self_reported' ? 'neutral' : 'ok'}>{PROVENANCE_LABEL[s.source as DataSource]?.short ?? s.source}</Badge></span></li>;
                  })}
                </ul>
              ) : <Locked what={tx('Estadísticas')} suffix={tx('privado o no compartido con vuestra organización.')} />}
              {d.achievements.length > 0 && <ul className="mt-3 space-y-1 text-sm text-paper">{d.achievements.map((a, i) => <li key={i}>🏅 {a.title}{a.year ? ` (${a.year})` : ''}</li>)}</ul>}
            </Card>

            <Card>
              <CardTitle kicker={tx('Académico')}>{tx('Información autorizada')}</CardTitle>
              {d.academics && org.caps.has('academic') ? (
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <dt className="text-muted">{tx('Nota (sistema original)')}</dt><dd className="text-paper">{d.academics.grade_display ?? (d.academics.gpa != null ? `${d.academics.gpa}/${d.academics.gpa_scale}` : '—')} <Badge tone={d.academics.gpa_source === 'self_reported' ? 'neutral' : 'ok'}>{PROVENANCE_LABEL[d.academics.gpa_source as DataSource]?.short && tx(PROVENANCE_LABEL[d.academics.gpa_source as DataSource].short)}</Badge></dd>
                  <dt className="text-muted">{tx('Sistema educativo')}</dt><dd className="text-paper">{d.academics.education_system ?? '—'}</dd>
                  <dt className="text-muted">{tx('Inglés')}</dt><dd className="text-paper">{d.academics.english_test ? `${d.academics.english_test} ${d.academics.english_score ?? ''}` : tx('Sin certificado')} {d.academics.english_test && <Badge tone={d.academics.english_source === 'self_reported' ? 'neutral' : 'ok'}>{PROVENANCE_LABEL[d.academics.english_source as DataSource]?.short}</Badge>}</dd>
                  {(d.academics.sat_score || d.academics.act_score) && (<><dt className="text-muted">SAT / ACT</dt><dd className="text-paper">{d.academics.sat_score ?? '—'} / {d.academics.act_score ?? '—'}</dd></>)}
                </dl>
              ) : <Locked what={tx('Académico')} suffix={tx('privado o no compartido con vuestra organización.')} />}
              <p className="mt-2 text-[11px] text-faint">{tx('Contexto internacional: Gala muestra la nota en su sistema original y no hace equivalencias oficiales de GPA. La evaluación oficial corresponde a admisiones o al centro de elegibilidad.')}</p>
            </Card>

            <Card>
              <CardTitle kicker={tx('Historial')}>{tx('Actividad del equipo')}</CardTitle>
              {d.activity.length ? (
                <ol className="relative space-y-3 border-l border-line pl-5">
                  {d.activity.map((a) => {
                    const det = a.detail as Record<string, string>;
                    return (
                      <li key={a.id} className="relative text-sm">
                        <span className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full bg-brass" aria-hidden />
                        <span className="text-paper">{tx(ACT[a.kind] ?? a.kind)}{a.kind === 'stage_changed' ? `: ${tx(INTERNAL_STAGE_LABEL[det.to as InternalStage] ?? det.to)}` : ''}{det.list ? ` · ${det.list}` : ''}{det.kind ? ` · ${INFO_KIND_LABEL[det.kind] ?? det.kind}` : ''}</span>
                        <span className="block text-xs text-faint">{fmt.format(new Date(a.created_at))} · {a.actor_id ? memberName.get(a.actor_id) ?? 'Atleta / sistema' : tx('Sistema')}</span>
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="text-sm text-muted">{tx('Sin actividad todavía.')}</p>}
            </Card>
          </div>

          <aside className="space-y-6" aria-label={tx('Recruiting')}>
            <Card>
              <CardTitle kicker={tx('Pipeline interno')}>{c ? tx(INTERNAL_STAGE_LABEL[c.internal_stage as InternalStage]) : tx('Fuera del pipeline')}</CardTitle>
              {c ? (
                org.caps.has('pipeline') ? (
                  <div className="space-y-2">
                    <form action={updateCandidate} className="flex gap-2"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="athlete" value={athleteId} /><input type="hidden" name="op" value="stage" />
                      <label className="sr-only" htmlFor="cs">{tx('Etapa')}</label>
                      <select id="cs" name="stage" defaultValue={c.internal_stage} className="min-h-11 flex-1 rounded-lg border border-line bg-ink/40 px-2 text-sm text-paper">{INTERNAL_STAGES.map((s) => <option key={s} value={s}>{tx(INTERNAL_STAGE_LABEL[s])}</option>)}</select>
                      <button className={buttonClass('secondary', 'sm')}>{tx('Cambiar')}</button>
                    </form>
                    <form action={updateCandidate} className="flex gap-2"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="athlete" value={athleteId} /><input type="hidden" name="op" value="assign" />
                      <label className="sr-only" htmlFor="ca">{tx('Asignado a')}</label>
                      <select id="ca" name="assignee" defaultValue={c.assigned_to ?? ''} className="min-h-11 flex-1 rounded-lg border border-line bg-ink/40 px-2 text-sm text-paper"><option value="">{tx('Sin asignar')}</option>{d.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
                      <button className={buttonClass('secondary', 'sm')}>{tx('Asignar')}</button>
                    </form>
                    <form action={updateCandidate}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="athlete" value={athleteId} /><input type="hidden" name="op" value={c.archived_at ? 'restore' : 'archive'} /><button className="text-xs text-muted hover:text-paper">{c.archived_at ? tx('Recuperar') : tx('Archivar')}</button></form>
                  </div>
                ) : <p className="text-sm text-muted">{tx('Asignado')}: {c.assigned_to ? memberName.get(c.assigned_to) : '—'}</p>
              ) : org.caps.has('pipeline') && (
                <form action={addCandidate}><input type="hidden" name="org" value={org.id} /><input type="hidden" name="athlete" value={athleteId} /><button className="min-h-11 rounded-full bg-brass px-4 text-xs font-semibold text-ink">{tx('Añadir al pipeline')}</button></form>
              )}
              {d.applications.length > 0 && (
                <div className="mt-3 border-t border-line pt-2 text-xs">
                  <p className="font-semibold text-faint">{tx('Candidaturas (estado que ve el atleta)')}</p>
                  {d.applications.map((a) => <p key={a.id} className="text-paper">{(a.opportunities as unknown as { title: string }).title} · {PIPELINE_STATUS_LABEL[a.status as ApplicationStatus] ? tx(PIPELINE_STATUS_LABEL[a.status as ApplicationStatus]) : a.status}</p>)}
                </div>
              )}
              {d.lists.length > 0 && <p className="mt-2 text-xs text-muted">{tx('En shortlists:')} {d.lists.map((l) => (l.org_shortlists as unknown as { name: string } | null)?.name).filter(Boolean).join(', ')}</p>}
            </Card>

            {org.caps.has('notes') && (
              <Card>
                <CardTitle kicker={tx('🔒 Interno')}>{tx('Notas del staff')}</CardTitle>
                {d.notes.length > 0 && (
                  <ul className="mb-3 space-y-2">
                    {d.notes.map((n) => (
                      <li key={n.id} className="rounded-xl bg-ink/40 p-2.5 text-sm">
                        <p className="whitespace-pre-line text-paper">{n.body}</p>
                        <p className="mt-1 text-[11px] text-faint">{n.author_id ? memberName.get(n.author_id) ?? tx('Antiguo miembro') : '—'} · {fmt.format(new Date(n.created_at))}
                          {n.author_id === session.userId && <form action={deleteOrgNote} className="ml-2 inline"><input type="hidden" name="id" value={n.id} /><input type="hidden" name="athlete" value={athleteId} /><button className="hover:text-danger">{tx('Eliminar')}</button></form>}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <OrgNoteForm org={org.id} athlete={athleteId} />
              </Card>
            )}

            {org.caps.has('tasks') && (
              <Card>
                <CardTitle kicker={tx('Equipo')}>{tx('Tareas')}</CardTitle>
                {d.tasks.length > 0 && (
                  <ul className="mb-3 space-y-1.5 text-sm">
                    {d.tasks.map((t) => (
                      <li key={t.id} className="flex items-center gap-2">
                        <form action={toggleOrgTask}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="athlete" value={athleteId} /><input type="hidden" name="done" value={t.status === 'done' ? '0' : '1'} /><button aria-label={t.status === 'done' ? tx('Reabrir') : tx('Hecha')} className={`grid h-6 w-6 place-items-center rounded-md border ${t.status === 'done' ? 'border-brass bg-brass text-ink' : 'border-line'}`}>{t.status === 'done' ? '✓' : ''}</button></form>
                        <span className={`flex-1 ${t.status === 'done' ? 'text-muted line-through' : 'text-paper'}`}>{t.title}</span>
                        <span className="text-xs text-muted">{t.assignee_id ? memberName.get(t.assignee_id) : ''} {t.due_date ?? ''}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <OrgTaskForm org={org.id} athlete={athleteId} members={d.members.map((m) => ({ id: m.id, name: m.name }))} />
              </Card>
            )}

            <Card>
              <CardTitle kicker={tx('Documentos')}>{tx('Solicitudes de información')}</CardTitle>
              {d.requests.length > 0 && (
                <ul className="mb-3 space-y-2 text-sm">
                  {d.requests.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-paper">{tx(INFO_KIND_LABEL[r.kind])}</span>
                      <span className="flex items-center gap-2">
                        <Badge tone={r.status === 'shared' ? 'ok' : r.status === 'declined' || r.status === 'revoked' ? 'danger' : 'warn'}>{({ pending: tx('Pendiente'), pending_guardian: tx('Pendiente (familia)'), shared: tx(`Compartido hasta ${r.shared_until}`), declined: tx('Rechazada'), revoked: tx('Retirado'), expired: tx('Caducado') } as Record<string, string>)[r.status as string] ?? r.status}</Badge>
                        {r.status === 'shared' && r.document_id && <form action={openSharedDocument}><input type="hidden" name="request" value={r.id} /><button className="text-xs font-semibold text-brass">{tx('Abrir')}</button></form>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mb-2 text-[11px] text-faint">{tx('«Disponible en el Passport» no significa «compartido con vosotros»: solo verás documentos que el atleta (o su familia) comparta, y hasta la fecha que elija.')}</p>
              {!org.caps.has('request_info') ? <p className="text-xs text-muted">{tx('Tu rol no permite solicitar información.')}</p>
                : ncaaClosed ? ncaaNotice : <InfoRequestForm org={org.id} athlete={athleteId} minor={minor} />}
            </Card>

            {org.caps.has('contact') && (
              <Card>
                <CardTitle kicker={tx('Comunicación segura')}>{tx('Contactar en Gala')}</CardTitle>
                <p className="mb-2 text-xs text-muted">{minor ? tx('Al ser menor, la solicitud llega primero a su familia. Nunca se muestran teléfono ni email personales.') : tx('El atleta decide si acepta. La conversación queda en Gala, con historial y opción de denuncia.')}</p>
                {ncaaClosed ? ncaaNotice : <ContactRequestForm organizations={[{ id: org.id, name: org.name }]} athleteId={athleteId} isMinor={minor} />}
              </Card>
            )}

            {invitable.allowed && (
              <Card>
                <CardTitle kicker={tx('Trials')}>{tx('Invitar a prueba')}</CardTitle>
                <InviteToTrialButton athleteId={athleteId} trials={orgTrials} isMinor={minor} source={c ? 'shortlist' : 'discovery'} />
              </Card>
            )}

            {c && org.caps.has('offers') && ['active', 'offer', 'call', 'contact'].includes(c.internal_stage) && (
              <Card>
                <CardTitle kicker={tx('Oferta')}>{tx('Registrar oferta real')}</CardTitle>
                <OrgOfferForm candidate={c.id} athlete={athleteId} />
              </Card>
            )}
            <div className="text-right"><ReportButton entityType="athlete_profile" entityId={athleteId} label={tx('Reportar un problema con este perfil')} /></div>
          </aside>
        </div>
      </RecruitShell>
    </>
  );
}
