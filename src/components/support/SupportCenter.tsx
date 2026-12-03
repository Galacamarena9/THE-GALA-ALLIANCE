import Link from 'next/link';
import { Badge, Card, CardTitle, EmptyState, Notice, PageHeader } from '@/components/ui';
import { NewTicketForm, ReplyForm } from '@/components/support/SupportForms';
import { SUPPORT_CATEGORIES, SUPPORT_CATEGORY_LABEL, SUPPORT_PRIORITY_LABEL, SUPPORT_STATUS_USER_LABEL, USER_PRIORITIES, type SupportCategory, type SupportStatus } from '@/lib/domain/support';
import type { T } from '@/lib/i18n/t';

export type UserTicket = {
  id: string;
  subject: string;
  body: string;
  category: string;
  status: string;
  created_at: string;
  messages: { id: string; body: string; from: 'staff' | 'me'; created_at: string }[];
};

const TONE: Partial<Record<SupportStatus, 'warn' | 'ok' | 'neutral'>> = { waiting_user: 'warn', resolved: 'ok' };

/**
 * §9 Ayuda: ruta clara a soporte humano, abrir un ticket y ver su estado y el historial de respuestas.
 * Solo recibe los tickets de la persona (la RLS ya lo garantiza) y nunca notas internas.
 */
export function SupportCenter({ tickets, error = false, tx, locale = 'es', demo = false, notice = null }: { tickets: UserTicket[]; error?: boolean; tx: T; locale?: string; demo?: boolean; notice?: { readonly ok: boolean; readonly text: string } | null }) {
  const date = (d: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d));
  return (
    <>
      <PageHeader kicker={tx('Ayuda')} title={tx('¿En qué te ayudamos?')} description={tx('Escríbenos y te respondemos aquí. Nunca te pediremos tu contraseña ni códigos de acceso.')} />
      {demo && <div className="mb-5"><Notice tone="neutral">{tx('Ejemplo con datos ficticios.')}</Notice></div>}
      {notice && <div className="mb-5" role="status"><Notice tone={notice.ok ? 'ok' : 'danger'}>{tx(notice.text)}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardTitle kicker={tx('Nuevo ticket')}>{tx('Cuéntanos qué pasa')}</CardTitle>
          <NewTicketForm categories={SUPPORT_CATEGORIES.map((c) => [c, tx(SUPPORT_CATEGORY_LABEL[c])] as const)} priorities={USER_PRIORITIES.map((p) => [p, tx(SUPPORT_PRIORITY_LABEL[p])] as const)} tx={tx} />
        </Card>
        <Card aria-labelledby="human-support">
          <CardTitle kicker={tx('Soporte humano')}><span id="human-support">{tx('Te responde una persona')}</span></CardTitle>
          <ul className="space-y-3 text-sm text-muted">
            <li>{tx('Cada ticket lo lee y lo contesta una persona del equipo de Gala, no un robot. Verás la respuesta aquí y te avisaremos.')}</li>
            <li>{tx('¿Sois una agencia y empezáis? Elige «Ayuda para empezar (agencias)» y te acompañamos en el alta.')}</li>
            <li>{tx('Si algo pone en riesgo a un menor, denúncialo desde el perfil o la conversación: esas denuncias se revisan primero.')} <Link href="/seguridad" className="text-brass underline underline-offset-2">{tx('Cómo protegemos a los menores')}</Link></li>
          </ul>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 font-display text-xl font-bold uppercase text-paper">{tx('Tus tickets')}</h2>
      {error ? (
        <Notice tone="danger">{tx('No hemos podido cargar tus tickets. Recarga la página en un momento.')}</Notice>
      ) : tickets.length === 0 ? (
        <EmptyState title={tx('Aún no tienes tickets')}>{tx('Cuando nos escribas, verás aquí el estado y cada respuesta.')}</EmptyState>
      ) : (
        <ul className="space-y-3" aria-label={tx('Tus tickets')}>
          {tickets.map((c) => {
            const status = c.status as SupportStatus;
            return (
              <li key={c.id} data-ticket={c.status}>
                <Card>
                  <CardTitle kicker={`${date(c.created_at)} · ${tx(SUPPORT_CATEGORY_LABEL[c.category as SupportCategory] ?? 'Otro')}`}
                    action={<Badge tone={TONE[status] ?? 'neutral'}>{tx(SUPPORT_STATUS_USER_LABEL[status] ?? c.status)}</Badge>}>{c.subject}</CardTitle>
                  <p className="whitespace-pre-line text-sm text-muted">{c.body}</p>
                  <ol className="mt-3 space-y-2 text-sm" aria-label={tx('Historial de respuestas')}>
                    {c.messages.map((m) => (
                      <li key={m.id} className={`rounded-xl p-3 ${m.from === 'me' ? 'ml-6 border border-line' : 'mr-6 bg-surface-2'}`}>
                        <span className="text-xs text-faint">{m.from === 'me' ? tx('Tú') : tx('Equipo de Gala')} · {date(m.created_at)}</span>
                        <p className="mt-1 whitespace-pre-line text-paper">{m.body}</p>
                      </li>
                    ))}
                  </ol>
                  {!c.messages.some((m) => m.from === 'staff') && <p className="mt-2 text-sm text-muted">{tx('Aún sin respuesta. Te avisaremos.')}</p>}
                  {c.status === 'closed'
                    ? <p className="mt-3 text-xs text-faint">{tx('Ticket cerrado. Si necesitas algo más, abre uno nuevo.')}</p>
                    : <ReplyForm caseId={c.id} tx={tx} />}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
