import { NextResponse, type NextRequest } from 'next/server';
import { getSession } from '@/lib/session';
import { loadCrm } from '@/lib/data/athletes-crm';
import { parseCrmFilters } from '@/lib/domain/athletes-crm';
import { crmExportFilename, crmExportRows, crmToCsv } from '@/lib/domain/crm-export';
import { createClient } from '@/lib/supabase/server';
import { auditExport } from '@/lib/data/export-audit';
import type { ExportFlags } from '@/lib/domain/export-policy';

/**
 * TGA A.3 · Exporta «Mis atletas» a CSV (separador «;», BOM para Excel en español) con los filtros de la URL.
 * Se genera en el servidor con la sesión del agente: la RLS limita las filas a su agencia y a lo que cada
 * atleta comparte. Solo columnas de la tabla (CRM_EXPORT_COLUMNS): nunca notas ni datos de contacto.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return new NextResponse('No has iniciado sesión.', { status: 401 });
  if (!session.roles.includes('agent')) return new NextResponse('Solo las agencias pueden exportar su cartera.', { status: 403 });
  const sp = req.nextUrl.searchParams;
  const filters = parseCrmFilters(Object.fromEntries([...sp.keys()].map((k) => [k, sp.get(k) ?? ''])));
  let data;
  try {
    data = await loadCrm(session.userId);
  } catch {
    return new NextResponse('No hemos podido preparar la exportación. Vuelve a intentarlo.', { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
  if (data.state === 'no_agency') return new NextResponse('Primero registra tu agencia.', { status: 404 });
  const exportRows = crmExportRows(data.rows, filters);
  const supabase = await createClient();
  // H4: lo que cada atleta permite exportar (sin preferencia guardada = no). Si no se puede leer, no se exporta.
  // La función de la base de datos atiende hasta 2.000 atletas por llamada.
  const ids = [...new Set(exportRows.map((r) => r.id))];
  const flagsBy = new Map<string, ExportFlags>();
  for (let i = 0; i < ids.length; i += 2000) {
    const { data: flags, error } = await supabase.rpc('athlete_export_flags', { p_athletes: ids.slice(i, i + 2000) });
    if (error) return new NextResponse('No hemos podido preparar la exportación. Vuelve a intentarlo.', { status: 500, headers: { 'Cache-Control': 'no-store' } });
    for (const f of (flags ?? []) as ({ athlete_id: string } & ExportFlags)[]) flagsBy.set(f.athlete_id, { allow_physical: f.allow_physical === true, allow_videos: f.allow_videos === true, allow_stats: f.allow_stats === true });
  }
  const csv = crmToCsv(exportRows, flagsBy);
  // H4: sin registro de auditoría no hay archivo.
  if (!(await auditExport(supabase, 'agency_portfolio', exportRows.length))) {
    return new NextResponse('No hemos podido preparar la exportación. Vuelve a intentarlo.', { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${crmExportFilename(filters, new Date().toISOString().slice(0, 10))}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
