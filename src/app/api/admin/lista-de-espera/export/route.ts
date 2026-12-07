import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getAal } from '@/lib/mfa';
import { createClient } from '@/lib/supabase/server';
import { auditExport } from '@/lib/data/export-audit';
import { WAITLIST_LEAD_COLUMNS, confirmedLeadsCsv, type WaitlistLeadRow } from '@/lib/domain/waitlist';

/** CSV de las agencias CONFIRMADAS (doble opt-in). Solo admin con doble factor; la RLS vuelve a filtrar. */
export async function GET() {
  const session = await getSession();
  if (!session) return new NextResponse('Unauthorized', { status: 401 });
  if (!session.roles.includes('admin')) return new NextResponse('Forbidden', { status: 403 });
  if ((await getAal()).current !== 'aal2') return new NextResponse('MFA required', { status: 403 });
  const supabase = await createClient();
  const { data, error } = await supabase.from('waitlist_leads').select(WAITLIST_LEAD_COLUMNS).eq('status', 'confirmed').order('confirmed_at');
  if (error) return new NextResponse('Error', { status: 500 });
  // H4: sin registro de auditoría no hay archivo.
  if (!(await auditExport(supabase, 'waitlist', (data ?? []).length))) return new NextResponse('Error', { status: 500 });
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(`﻿${confirmedLeadsCsv((data ?? []) as WaitlistLeadRow[])}`, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="lista-espera-confirmados-${day}.csv"`, 'Cache-Control': 'no-store' },
  });
}
