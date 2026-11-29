import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader, Notice, ButtonLink } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { confirmWaitlist } from '@/app/actions/waitlist';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { isWaitlistToken } from '@/lib/domain/waitlist';
import { getT } from '@/lib/i18n/server-t';

export const metadata: Metadata = { title: 'Confirmar email', robots: { index: false, follow: false } };

const MESSAGES: Record<string, string> = {
  invalid: 'Este enlace no es válido. Puede que ya te hayas dado de baja o que el enlace esté incompleto.',
  expired: 'Este enlace ha caducado (dura 48 horas). Vuelve a apuntarte y te enviaremos uno nuevo.',
  used: 'Este enlace ya se usó: tu email ya está confirmado.',
};

/**
 * Doble opt-in. Abrir el enlace NO confirma (los escáneres de correo abren enlaces): se confirma con el botón (POST).
 */
export default async function ConfirmWaitlistPage({ searchParams }: { searchParams: Promise<{ token?: string; estado?: string; acceso?: string }> }) {
  const tx = await getT();
  const sp = await searchParams;
  const token = isWaitlistToken(sp.token) ? sp.token : null;
  let state = typeof sp.estado === 'string' ? sp.estado : null;
  if (!state) {
    state = 'invalid';
    if (token && isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const { data } = await supabase.rpc('waitlist_token_status', { p_token: token, p_purpose: 'confirm' });
        if (typeof data === 'string') state = data;
      } catch { state = 'invalid'; }
    }
  }
  const access = isWaitlistToken(sp.acceso) ? sp.acceso : null;
  return (
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <PageHeader kicker={tx('Lista de espera para agencias')} title={tx('Confirma tu email')} photo="/media/agent-workspace-sm.webp" />
        <div className="space-y-5" data-testid="waitlist-confirm" data-state={state}>
          {state === 'valid' && token && (
            <form action={confirmWaitlist} className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-6">
              <input type="hidden" name="token" value={token} />
              <p className="text-paper">{tx('Pulsa el botón para confirmar que este email es tuyo y que quieres entrar en la lista de espera.')}</p>
              <SubmitButton pendingText={tx('Confirmando…')}>{tx('Confirmar mi email')}</SubmitButton>
            </form>
          )}
          {state === 'confirmed' && (
            <>
              <Notice tone="ok">{tx('¡Hecho! Tu email está confirmado y tu agencia está en la lista de espera. Te avisaremos cuando abramos el piloto.')}</Notice>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href={access ? `/guia-agencias?token=${access}` : '/guia-agencias'}>{tx('Abrir la guía para agencias')}</ButtonLink>
              </div>
              <p className="text-xs text-faint">{tx('Guarda este enlace: la guía está disponible durante 180 días desde este navegador o con el enlace.')}</p>
            </>
          )}
          {state !== 'valid' && state !== 'confirmed' && (
            <>
              <Notice tone={state === 'used' ? 'neutral' : 'warn'}>{tx(MESSAGES[state] ?? MESSAGES.invalid)}</Notice>
              <p><Link href="/lista-de-espera" className="font-semibold underline underline-offset-4">{tx('Volver a la lista de espera')}</Link></p>
            </>
          )}
        </div>
      </main>
      <PublicFooter locale={tx.locale} audience="agent" />
    </div>
  );
}
