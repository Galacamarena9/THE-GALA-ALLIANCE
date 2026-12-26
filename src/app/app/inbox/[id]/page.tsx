import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { bestEffort } from '@/lib/supabase/must';
import { Card, PageHeader, cx } from '@/components/ui';
import { DiscomfortButton } from '@/components/inbox/DiscomfortButton';
import { ThreadPausedNotice } from '@/components/inbox/ThreadPausedNotice';
import { getT } from '@/lib/i18n/server-t';
import { MessageForm, ReportButton } from '@/components/forms';
import { BlockButton } from '@/components/BlockButton';
import { LiveThread } from '@/components/LiveThread';
import { loadThreadContext } from '@/lib/data/inbox';
import { ThreadContext } from '@/components/inbox/AgentInbox';

export const metadata: Metadata = { title: 'Conversación' };

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const session = await requireSession();
  const supabase = await createClient();
  const { data: req } = await supabase
    .from('contact_requests')
    .select('id, status, message, athlete_id, requested_by, is_minor_at_request, organization_id, organizations(name)')
    .eq('id', id)
    .maybeSingle();
  if (!req) notFound();
  const { data: messages } = await supabase.from('contact_messages').select('id, sender_id, body, created_at').eq('request_id', id).order('created_at');
  const senderIds = [...new Set((messages ?? []).map((m) => m.sender_id))];
  const { data: senders } = senderIds.length ? await supabase.from('profiles').select('id, display_name').in('id', senderIds) : { data: [] };
  const nameOf = new Map((senders ?? []).map((s) => [s.id, s.display_name]));
  const org = req.organizations as unknown as { name: string } | null;

  // La otra persona de la conversación: para el atleta o su familia, quien la abrió; para la organización, el atleta.
  // Quien es miembro de la organización está en ese lado aunque también tenga cuenta de familia (igual que en la BD).
  const { data: member } = session.roles.includes('parent') && session.userId !== req.athlete_id
    ? await supabase.from('organization_members').select('user_id').eq('organization_id', req.organization_id).eq('user_id', session.userId).maybeSingle()
    : { data: null };
  const onAthleteSide = session.userId === req.athlete_id || (session.roles.includes('parent') && !member);
  const otherId: string = onAthleteSide ? req.requested_by : req.athlete_id;
  const [{ data: otherProfile }, { data: blocked }, { data: frozenData }, { data: orgMay }, tx] = await Promise.all([
    supabase.from('profiles').select('display_name').eq('id', otherId).maybeSingle(),
    supabase.rpc('has_block_with', { p_other: otherId }),
    // Menor sin tutor activo: la conversación queda en pausa para todos (lo exige la BD; aquí solo se explica).
    req.is_minor_at_request ? supabase.rpc('contact_thread_frozen', { p_request: id }) : Promise.resolve({ data: false }),
    // Por la organización escribe quien tiene permiso de contacto, y nunca si está suspendida (lo exige la BD).
    onAthleteSide ? Promise.resolve({ data: true }) : supabase.rpc('org_may_message', { p_request: id }),
    getT(),
  ]);
  const frozen = frozenData === true;
  const isAthlete = session.userId === req.athlete_id;
  const showDiscomfort = isAthlete && (session.isMinor || req.is_minor_at_request);
  const otherName = otherProfile?.display_name ?? (onAthleteSide ? 'esta persona' : 'este atleta');
  // Agente: panel de contexto (fase, siguiente acción, documentos) y la misma regla de permiso que aplica la base de datos.
  const ctx = !onAthleteSide && session.roles.includes('agent')
    ? await loadThreadContext(session.userId, req.athlete_id, req.organization_id as string, otherProfile?.display_name ?? 'Atleta')
    : null;
  const repEnded = ctx ? !ctx.canMessage : false;
  const canWrite = !repEnded && orgMay !== false;
  // Marca de lectura para los «no leídos» de la bandeja de la agencia (solo quien participa; nunca bloquea la página).
  if (!onAthleteSide) bestEffort(await supabase.rpc('contact_mark_read', { p_request: id }), 'rpc.contact_mark_read');

  return (
    <div className={ctx ? 'grid gap-6 lg:grid-cols-[1fr_320px]' : undefined}>
     <div className="min-w-0">
      <PageHeader kicker="Conversación" title={org?.name ?? 'Organización'} description={req.is_minor_at_request
        ? frozen ? tx('Conversación con un menor, en pausa: ahora mismo no tiene un tutor activo.') : tx('Conversación con un menor: la familia vinculada la ve. No se permiten emails, teléfonos ni redes.')
        : undefined} />
      <Card className="mb-4">
        <p className="text-xs text-faint">Mensaje inicial</p>
        <p className="mt-1 text-sm text-muted">{req.message}</p>
      </Card>
      <LiveThread requestId={id} />
      <p className="mb-3 inline-flex items-center gap-2 text-xs text-faint"><span className="live-dot" aria-hidden /> Los mensajes nuevos aparecen solos</p>
      <ul className="mb-5 space-y-3" aria-live="polite">
        {(messages ?? []).map((m) => {
          const mine = m.sender_id === session.userId;
          return (
            <li key={m.id} className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
              <div className={cx('max-w-[80%] rounded-2xl px-4 py-2.5 text-sm', mine ? 'bg-brass/15 text-paper' : 'border border-line bg-surface text-paper')}>
                <p className="mb-0.5 text-xs text-faint">{mine ? 'Tú' : nameOf.get(m.sender_id) ?? 'Participante'} · {new Date(m.created_at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</p>
                <p className="whitespace-pre-line">{m.body}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {frozen ? (
        <ThreadPausedNotice side={isAthlete ? 'athlete' : onAthleteSide ? 'family' : 'organization'} />
      ) : blocked ? (
        <p className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-muted">Hay un bloqueo entre vosotros: no se pueden enviar mensajes. Si lo pusiste tú, puedes quitarlo en Ajustes.</p>
      ) : req.status === 'accepted' && canWrite ? <MessageForm requestId={id} isMinor={req.is_minor_at_request} /> : req.status === 'accepted' ? <p className="text-sm text-muted">{repEnded ? 'No puedes escribir en esta conversación: la representación ya no está activa.' : tx('No puedes escribir en esta conversación: tu rol no incluye contactar con atletas o tu organización no puede hacerlo ahora mismo.')}</p> : <p className="text-sm text-muted">La conversación no está abierta.</p>}
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <Link href="/app/inbox" className="text-sm text-muted hover:text-paper">← Mensajes</Link>
        <div className="flex flex-wrap items-start gap-4">
          {showDiscomfort && <DiscomfortButton requestId={id} />}
          {!blocked && otherId !== session.userId && <BlockButton userId={otherId} name={otherName} />}
          <ReportButton entityType="contact_request" entityId={id} label="Denunciar esta conversación" />
        </div>
      </div>
     </div>
      {ctx && <ThreadContext d={ctx} />}
    </div>
  );
}
