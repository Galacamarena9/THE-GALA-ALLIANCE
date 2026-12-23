import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { loadAgencyCases } from '@/lib/data/agency-cases';
import { casesToCsv } from '@/lib/domain/agency-cases';
import { createClient } from '@/lib/supabase/server';
import { auditExport } from '@/lib/data/export-audit';
import { gapsFor } from '@/lib/domain/data-gaps';

/** Exportación CSV de los procesos de las agencias del usuario. La RLS limita las filas a sus agencias. */
export async function GET() {
  const session = await getSession();
  if (!session) return new NextResponse('Unauthorized', { status: 401 });
  if (!session.roles.includes('agent')) return new NextResponse('Forbidden', { status: 403 });
  const data = await loadAgencyCases(session.userId);
  // Un archivo con procesos de menos (o sin nombres ni responsables) parecería completo: si algo no cargó, no se exporta.
  if (gapsFor(data.failed, ['procesos', 'representaciones', 'fichas', 'equipo']).length) {
    return new NextResponse('No hemos podido leer todos los procesos. Vuelve a intentarlo en unos minutos.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  const supabase = await createClient();
  const { data: sports } = await supabase.from('sports').select('id, name_es');
  const sportName = new Map(((sports ?? []) as { id: string; name_es: string }[]).map((s) => [s.id, s.name_es]));
  const csv = casesToCsv(data.cases.map((c) => ({
    athlete: c.athleteName, institution: c.institutionName, sport: c.sportId ? sportName.get(c.sportId) ?? c.sportId : null,
    cycle: c.cycle, stage: c.stage, owner: c.ownerName, nextAction: c.nextAction, nextActionDue: c.nextActionDue, updatedAt: c.updatedAt,
  })));
  // H4: sin registro de auditoría no hay archivo.
  if (!(await auditExport(supabase, 'agency_cases', data.cases.length))) {
    return new NextResponse('No hemos podido preparar la exportación. Vuelve a intentarlo.', { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(`﻿${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="procesos-${day}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
