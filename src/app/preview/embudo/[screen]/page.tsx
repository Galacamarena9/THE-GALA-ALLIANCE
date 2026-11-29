import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AgencyGuideView } from '@/components/waitlist/AgencyGuideView';
import { WaitlistAdminView } from '@/app/app/admin/lista-de-espera/WaitlistAdminView';
import { getT } from '@/lib/i18n/server-t';
import type { WaitlistLeadRow } from '@/lib/domain/waitlist';

export const metadata: Metadata = { title: 'Preview · embudo', robots: { index: false, follow: false } };

/** Datos FICTICIOS solo para el probador (ENABLE_PREVIEW=1). Nunca se muestran en pantallas reales. */
const LEADS: WaitlistLeadRow[] = [
  { id: '00000000-0000-0000-0000-000000000001', status: 'confirmed', email: 'ana@agencia-ejemplo.test', full_name: 'Ana Ejemplo', agency_name: 'Agencia Ejemplo', country: 'ES', athletes_band: '6-15', sports: ['basketball', 'tennis'], locale: 'es', email_status: 'sent', consent_version: '2026-11-waitlist-v1', consented_at: '2026-11-20T10:00:00Z', confirmed_at: '2026-11-20T10:05:00Z', created_at: '2026-11-20T10:00:00Z', confirmation_send_count: 1 },
  { id: '00000000-0000-0000-0000-000000000002', status: 'pending', email: 'luca@ficticia.test', full_name: 'Luca Ficticio', agency_name: 'Ficticia Sports', country: 'IT', athletes_band: '1-5', sports: ['football'], locale: 'en', email_status: 'not_configured', consent_version: '2026-11-waitlist-v1', consented_at: '2026-11-21T10:00:00Z', confirmed_at: null, created_at: '2026-11-21T10:00:00Z', confirmation_send_count: 0 },
  { id: '00000000-0000-0000-0000-000000000003', status: 'unsubscribed', email: null, full_name: null, agency_name: null, country: null, athletes_band: null, sports: null, locale: 'es', email_status: 'not_sent', consent_version: '2026-11-waitlist-v1', consented_at: '2026-11-19T10:00:00Z', confirmed_at: null, created_at: '2026-11-19T10:00:00Z', confirmation_send_count: 1 },
];

export default async function EmbudoPreview({ params }: { params: Promise<{ screen: string }> }) {
  if (process.env.ENABLE_PREVIEW !== '1') notFound();
  const { screen } = await params;
  const tx = await getT();
  if (screen === 'guia') return <main id="main-content" className="mx-auto max-w-6xl px-5 py-12 sm:px-8"><AgencyGuideView tx={tx} unsubscribeHref="/baja" /></main>;
  if (screen === 'admin' || screen === 'admin-vacio') {
    return <main id="main-content" className="mx-auto max-w-6xl px-5 py-8 sm:px-8"><WaitlistAdminView rows={screen === 'admin' ? LEADS : []} tx={tx} emailReady={false} aviso={null} demo /></main>;
  }
  notFound();
}
