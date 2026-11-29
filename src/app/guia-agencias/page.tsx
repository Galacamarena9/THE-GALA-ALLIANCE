import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { ButtonLink, PageHeader } from '@/components/ui';
import { PublicFooter, PublicHeader } from '@/components/PublicShell';
import { AgencyGuideView } from '@/components/waitlist/AgencyGuideView';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { GUIDE_COOKIE, isWaitlistToken } from '@/lib/domain/waitlist';
import { getT } from '@/lib/i18n/server-t';

export const metadata: Metadata = { title: 'Guía para agencias', robots: { index: false, follow: false } };

/** Lead magnet: solo con el acceso que da confirmar el email (enlace ?token=… o cookie de este navegador). */
export default async function AgencyGuidePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const tx = await getT();
  const sp = await searchParams;
  const candidate = isWaitlistToken(sp.token) ? sp.token : (await cookies()).get(GUIDE_COOKIE)?.value;
  let ok = false;
  if (isWaitlistToken(candidate) && isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.rpc('waitlist_guide_access', { p_token: candidate });
      ok = data === true;
    } catch { ok = false; }
  }
  return (
    <div lang={tx.locale}>
      <div className="no-print"><PublicHeader locale={tx.locale} /></div>
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        {ok ? <AgencyGuideView tx={tx} unsubscribeHref={`/baja?token=${candidate}`} /> : (
          <div data-testid="agency-guide-locked">
            <PageHeader kicker={tx('Guía para agencias')} title={tx('Esta guía es para las agencias de la lista de espera')}
              description={tx('Apúntate y confirma tu email: en cuanto lo confirmes tendrás acceso a la guía, imprimible en PDF.')} photo="/media/agent-workspace-sm.webp"
              action={<ButtonLink href="/lista-de-espera" className="px-6 py-3">{tx('Apunta a tu agencia')}</ButtonLink>} />
          </div>
        )}
      </main>
      <div className="no-print"><PublicFooter locale={tx.locale} audience="agent" /></div>
    </div>
  );
}
