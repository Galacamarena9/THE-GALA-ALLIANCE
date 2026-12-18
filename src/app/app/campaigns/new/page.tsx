import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { myOrganizations } from '@/lib/data/orgs';
import { loadCatalog } from '@/lib/data/athlete';
import { ButtonLink, EmptyState, PageHeader } from '@/components/ui';
import { CampaignForm } from './CampaignForm';
import { getT } from '@/lib/i18n/server-t';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('Nueva oferta') };
}

export default async function NewCampaignPage() {
  const session = await requireSession(['brand']);
  const tx = await getT();
  const [orgs, catalog] = await Promise.all([myOrganizations(session.userId), loadCatalog(tx.locale)]);
  const brands = orgs.filter((o) => o.type === 'brand');
  return (
    <>
      <PageHeader kicker={tx('Marcas')} title={tx('Nueva oferta')} description={tx('Entregables, compensación y derechos de uso claros: así los atletas pueden decidir con información.')} />
      {brands.length ? <CampaignForm brands={brands} sports={catalog.sports} /> : <EmptyState title={tx('Primero da de alta tu marca')} action={<ButtonLink href="/onboarding?add=1&role=brand">{tx('Dar de alta')}</ButtonLink>} />}
    </>
  );
}
