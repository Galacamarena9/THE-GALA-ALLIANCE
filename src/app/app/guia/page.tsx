import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { GuideIndex } from '@/components/GuideView';
import { PageHeader } from '@/components/ui';
import { getT } from '@/lib/i18n/server-t';

export const metadata: Metadata = { title: 'Centro de información' };

export default async function AppGuidePage() {
  await requireSession();
  const tx = await getT();
  return (
    <>
      <PageHeader kicker={tx('Centro de información')} title={tx('Todo lo que necesitas saber')} description={tx('Becas, documentos, el proceso, el visado, el coste real y lo que te vas a encontrar. Con fuentes oficiales en cada capítulo.')} />
      <GuideIndex base="/app/guia" locale={tx.locale} />
    </>
  );
}
