import type { Metadata } from 'next';
import { PageHeader, Notice } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { unsubscribeWaitlist } from '@/app/actions/waitlist';
import { isWaitlistToken } from '@/lib/domain/waitlist';
import { getT } from '@/lib/i18n/server-t';

export const metadata: Metadata = { title: 'Darse de baja', robots: { index: false, follow: false } };

const DONE: Record<string, { tone: 'ok' | 'neutral' | 'warn'; text: string }> = {
  unsubscribed: { tone: 'ok', text: 'Hecho: te has dado de baja. Hemos borrado tus datos de la lista de espera y no volveremos a escribirte.' },
  already: { tone: 'neutral', text: 'Ya estabas dado de baja. No tienes que hacer nada más.' },
  invalid: { tone: 'warn', text: 'Este enlace de baja no es válido. Si sigues recibiendo correos, responde a cualquiera de ellos y te daremos de baja a mano.' },
};

/** Baja de un clic, sin sesión. El botón hace POST (los escáneres de enlaces no dan de baja a nadie por error). */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string; estado?: string }> }) {
  const tx = await getT();
  const sp = await searchParams;
  const token = isWaitlistToken(sp.token) ? sp.token : null;
  const done = typeof sp.estado === 'string' ? DONE[sp.estado] ?? DONE.invalid : null;
  return (
    <div lang={tx.locale}>
      <PublicHeader locale={tx.locale} />
      <main id="main-content" className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <PageHeader kicker="The Gala Alliance" title={tx('Darse de baja')} />
        <div data-testid="unsubscribe" data-state={done ? sp.estado : token ? 'ask' : 'invalid'}>
          {done ? <Notice tone={done.tone}>{tx(done.text)}</Notice> : token ? (
            <form action={unsubscribeWaitlist} className="space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-6">
              <input type="hidden" name="token" value={token} />
              <p className="text-paper">{tx('¿Quieres dejar de recibir emails de la lista de espera de The Gala Alliance? Borraremos tu nombre, agencia, país y email; solo guardamos una huella cifrada del email para no volver a escribirte.')}</p>
              <SubmitButton variant="secondary" pendingText={tx('Procesando…')}>{tx('Darme de baja')}</SubmitButton>
            </form>
          ) : <Notice tone="warn">{tx(DONE.invalid.text)}</Notice>}
        </div>
      </main>
      <PublicFooter locale={tx.locale} audience="agent" />
    </div>
  );
}
