import type { Locale } from '@/lib/i18n/locale';
import { makeT } from '@/lib/i18n/t';
import type { StatRow } from '@/lib/data/athlete';
import { formatProvDate, groupStatsBySeason, provBadge, statBarPct, statScale } from '@/lib/domain/passport-view';
import { ProvBadge } from './ProvBadge';

/**
 * Estadísticas del Passport por temporada (ficha dic-2026). Cada cifra lleva su etiqueta de origen; la barra solo
 * aparece cuando hay con qué compararla (porcentajes sobre 100, o la mejor temporada del propio atleta). Debajo,
 * la misma información en una tabla para quien prefiera leerla así o use lector de pantalla.
 */
export function PassportStats({ stats, detail = false, locale = 'es' }: { stats: StatRow[]; detail?: boolean; locale?: Locale }) {
  const tx = makeT(locale);
  const en = locale === 'en';
  const num = (v: unknown) => (en ? String(v) : String(v).replace('.', ','));
  const label = (s: StatRow) => (en ? s.sport_stat_definitions?.label_en : null) ?? s.sport_stat_definitions?.label_es ?? '—';
  const unit = (s: StatRow) => s.sport_stat_definitions?.unit ?? '';
  const groups = groupStatsBySeason(stats);
  const scale = statScale(stats);
  const anyBar = stats.some((s) => statBarPct(s, scale) != null);

  return (
    <div className="space-y-8">
      {groups.map((g, gi) => (
        <div key={g.season}>
          <h3 className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-2xl tabular-nums text-paper">{g.season}</span>
            {gi === 0 && groups.length > 1 && <span className="text-xs font-semibold text-muted">{tx('Última temporada')}</span>}
          </h3>
          <div className="mt-3 space-y-3">
            {g.blocks.map((b) => (
              <div key={b.key} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <p className="border-b border-line px-4 py-2.5 text-sm">
                  <span className="font-semibold text-paper">{b.team || tx('Equipo')}</span>
                  {b.competition && <span className="text-muted">, {b.competition}</span>}
                </p>
                <ul className="divide-y divide-line">
                  {b.rows.map((s) => {
                    const pct = statBarPct(s, scale);
                    return (
                      <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(8rem,13rem)_minmax(0,1fr)_6.5rem_minmax(0,auto)]">
                        <span className="col-start-1 row-start-1 text-sm text-muted">{label(s)}</span>
                        <span className={`col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1 ${pct == null ? 'hidden sm:block' : 'block'}`} aria-hidden>
                          {pct != null && (
                            <span className="block h-2 w-full rounded-[2px] bg-surface-2">
                              <span className="block h-2 rounded-r-[4px] bg-brass" style={{ width: `${pct}%` }} />
                            </span>
                          )}
                        </span>
                        <span className="col-start-2 row-start-1 text-right font-display text-2xl leading-none tabular-nums text-paper sm:col-start-3">
                          {num(s.value)}{unit(s) && <span className={`text-sm font-sans not-italic font-semibold normal-case text-muted ${unit(s) === '%' ? '' : 'ml-1'}`}>{unit(s)}</span>}
                        </span>
                        <span className="col-span-2 row-start-3 justify-self-start sm:col-span-1 sm:col-start-4 sm:row-start-1 sm:justify-self-end">
                          <ProvBadge id={`st-${s.id}`} about={`${label(s)}, ${s.season}`} source={s.source} date={s.created_at} url={s.source_url} detail={detail} locale={locale} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ))}

      {anyBar && <p className="text-xs text-muted">{tx('Las barras de porcentaje van sobre 100; el resto se compara con la mejor temporada del propio atleta (la barra llena es su mejor marca). Sin otra temporada con la que comparar, no hay barra.')}</p>}

      <details className="rounded-2xl border border-line bg-surface">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-paper">{tx('Ver las estadísticas en tabla')}</summary>
        <div className="overflow-x-auto border-t border-line" tabIndex={0} role="region" aria-label={tx('Estadísticas en tabla')}>
          <table className={`w-full text-left text-sm ${detail ? 'min-w-[40rem]' : 'min-w-[34rem]'}`}>
            <caption className="sr-only">{detail ? tx('Estadísticas por temporada, con su origen y fecha') : tx('Estadísticas por temporada, con su origen')}</caption>
            <thead className="text-xs text-muted">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">{tx('Temporada')}</th>
                <th scope="col" className="px-4 py-2 font-semibold">{tx('Equipo')}</th>
                <th scope="col" className="px-4 py-2 font-semibold">{tx('Competición')}</th>
                <th scope="col" className="px-4 py-2 font-semibold">{tx('Estadística')}</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">{tx('Valor')}</th>
                <th scope="col" className="px-4 py-2 font-semibold">{tx('Origen')}</th>
                {detail && <th scope="col" className="px-4 py-2 font-semibold">{tx('Añadido')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {groups.flatMap((g) => g.blocks.flatMap((b) => b.rows)).map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2 tabular-nums">{s.season}</td>
                  <td className="px-4 py-2">{s.team || '—'}</td>
                  <td className="px-4 py-2">{s.competition || '—'}</td>
                  <td className="px-4 py-2">{label(s)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{num(s.value)}{unit(s) && `${unit(s) === '%' ? '' : ' '}${unit(s)}`}</td>
                  <td className="px-4 py-2">{tx(provBadge(s.source).label)}</td>
                  {detail && <td className="px-4 py-2 tabular-nums">{formatProvDate(s.created_at, locale) ?? '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
