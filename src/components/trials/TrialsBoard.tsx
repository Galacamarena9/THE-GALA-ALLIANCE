import Link from 'next/link';
import { eventWhen } from '@/lib/domain/trials';
import { makeT } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

export type TrialSummary = {
  id: string; title: string; type: string; status: string; start_at: string | null; timezone: string | null; place: string | null;
  confirmed: number; pending: number; waitlist: number; missingDocs: number; toReview: number;
};

const TYPE: Record<string, string> = { tryout: 'Trial', camp_showcase: 'Campus / showcase', club_recruitment: 'Captación', academy: 'Programa de academia', development_program: 'Programa de desarrollo' };
const STATUS: Record<string, string> = { draft: 'Borrador', pending_review: 'En revisión', published: 'Publicado', paused: 'En pausa', expired: 'Cerrado', rejected: 'Rechazado' };

/**
 * Tarjetas de trial para el móvil: lo que importa antes de abrirlo (cuándo, dónde, confirmados, pendientes, documentos)
 * y una sola acción principal. Las cifras vienen de la base de datos; si algo es cero no se rellena con nada.
 */
export function TrialsBoard({ trials, past = false, locale = 'es' }: { trials: TrialSummary[]; past?: boolean; locale?: Locale }) {
  const tx = makeT(locale);
  return (
    <ul className="space-y-3">
      {trials.map((t) => (
        <li key={t.id} className="overflow-hidden rounded-[var(--radius-card)] bg-surface shadow-[var(--shadow-elevated)]">
          <div className="stadium !rounded-none px-4 pb-4 pt-4" style={{ ['--stadium-photo' as string]: 'url(/media/club-training-sm.webp)' }}>
            <div className="min-w-0">
              <p className="stadium-tag">{TYPE[t.type] ? tx(TYPE[t.type]) : t.type}{t.status !== 'published' ? ` · ${STATUS[t.status] ? tx(STATUS[t.status]) : t.status}` : ''}</p>
              <p className="mt-3 font-display text-xl font-bold uppercase leading-tight text-white">{t.title}</p>
              <p className="mt-1 text-xs text-muted">{eventWhen(t.start_at, t.timezone, locale)}{t.place ? ` · ${t.place}` : ''}</p>
            </div>
          </div>
          <div className="p-4 pt-3">
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-night p-2"><dt className="text-[10px] font-semibold uppercase text-[#cfe3d9]">{tx('Confirmados')}</dt><dd className="font-display text-2xl font-bold text-lime">{t.confirmed}</dd></div>
            <div className="rounded-xl bg-surface-2 p-2"><dt className="text-[10px] font-semibold uppercase text-muted">{tx('Pendientes')}</dt><dd className="font-display text-2xl font-bold text-paper">{t.pending}</dd></div>
            <div className="rounded-xl bg-surface-2 p-2"><dt className="text-[10px] font-semibold uppercase text-muted">{past ? tx('Lista de espera') : tx('Docs. pendientes')}</dt><dd className={`font-display text-2xl font-bold ${!past && t.missingDocs ? 'text-warn' : 'text-paper'}`}>{past ? t.waitlist : t.missingDocs}</dd></div>
          </dl>
          {t.toReview > 0 && <p className="mt-2 text-xs font-semibold text-brass">{tx(`${t.toReview} candidatura${t.toReview === 1 ? '' : 's'} sin revisar`)}</p>}
          <Link href={`/app/opportunities/${t.id}${t.toReview > 0 ? '#candidaturas' : '#participantes'}`} className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-brass px-4 text-sm font-semibold text-ink">
            {past ? tx('Ver seguimiento') : t.toReview > 0 ? tx('Revisar candidaturas') : tx('Abrir trial')}
          </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
