import type { CSSProperties } from 'react';
import { CalendarDays, ExternalLink, FileCheck2, PenLine, ShieldCheck } from 'lucide-react';
import type { DataSource } from '@/lib/types';
import type { Locale } from '@/lib/i18n/locale';
import { makeT } from '@/lib/i18n/t';
import { PROVENANCE_LABEL } from '@/lib/domain/passport';
import { PROV_ORDER, formatProvDate, provBadge, safeSourceUrl, type ProvMix } from '@/lib/domain/passport-view';
import { domainOf } from '@/lib/domain/labels';

/**
 * Etiqueta de origen de un dato del Passport (ficha dic-2026). Siempre icono + texto (nunca solo color) y, al pulsarla,
 * una ventanita con la fecha del dato (si la base de datos la tiene; si no, «Sin fecha registrada») y el enlace a la
 * fuente cuando existe. Funciona sin JavaScript (atributo `popover` del navegador).
 */
export const PROV_ICON: Record<DataSource, typeof ShieldCheck> = { club_verified: ShieldCheck, documented: FileCheck2, self_reported: PenLine };
const TONE: Record<DataSource, string> = { club_verified: 'pv-badge-club', documented: 'pv-badge-doc', self_reported: 'pv-badge-self' };

/** Qué fecha es: cuándo se añadió el dato, o cuándo se actualizó la ficha académica o el perfil al que pertenece. */
export type ProvDateKind = 'added' | 'academics' | 'profile';

function dateLine(kind: ProvDateKind, when: string, en: boolean) {
  if (kind === 'academics') return en ? `Academic record updated on ${when}` : `Ficha académica actualizada el ${when}`;
  if (kind === 'profile') return en ? `Profile updated on ${when}` : `Perfil actualizado el ${when}`;
  return en ? `Added on ${when}` : `Añadido el ${when}`;
}

export function ProvBadge({ id, source, date, dateKind = 'added', url, about, detail = false, locale = 'es' }: {
  /** Único en la página (prefijo de la zona + id de la fila). */
  id: string;
  source: string | null | undefined;
  date?: string | null;
  dateKind?: ProvDateKind;
  url?: string | null;
  /** De qué dato es (solo para lector de pantalla: en una lista hay muchas etiquetas iguales). */
  about?: string;
  /** Fecha y enlace visibles (ver showProvenanceDetail). Por defecto no: un olvido nunca enseña de más. */
  detail?: boolean;
  locale?: Locale;
}) {
  const tx = makeT(locale);
  const b = provBadge(source);
  const Icon = PROV_ICON[b.source];
  const when = detail ? formatProvDate(date, locale) : null;
  const link = detail ? safeSourceUrl(url) : null;
  const popId = `pv-pop-${id}`;
  // Ancla CSS para colocar la ventanita junto a su etiqueta (si el navegador no sabe, sale centrada).
  const anchor = { ['--pv-a' as string]: `--pv-${id}` } as CSSProperties;
  return (
    <>
      <button type="button" popoverTarget={popId} className={`pv-badge ${TONE[b.source]}`} style={anchor}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{tx(b.label)}</span>{about && <span className="sr-only">: {about}</span>}
      </button>
      <span id={popId} popover="auto" className="pv-pop" style={anchor}>
        <span className="flex items-center gap-2 font-semibold text-paper">
          <Icon className="h-4 w-4 shrink-0" aria-hidden />{tx(PROVENANCE_LABEL[b.source].long)}
        </span>
        <span className="mt-1 block text-muted">{tx(b.who)}</span>
        <span className="mt-3 flex items-center gap-2 text-muted">
          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />{!detail ? tx('La fecha y la fuente solo se muestran en fichas de mayores de 18 años.') : when ? dateLine(dateKind, when, locale === 'en') : tx('Sin fecha registrada')}
        </span>
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex items-center gap-1.5 font-semibold text-brass underline-offset-2 hover:underline">
            {b.source === 'documented' ? tx('Ver la fuente') : tx('Enlace que aportó el atleta')}: {domainOf(link)}<ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
      </span>
    </>
  );
}

/** La misma etiqueta sin interacción (leyenda). */
export function ProvChip({ source, locale = 'es' }: { source: DataSource; locale?: Locale }) {
  const tx = makeT(locale);
  const Icon = PROV_ICON[source];
  return (
    <span className={`pv-badge pv-badge-static ${TONE[source]}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>{tx(PROVENANCE_LABEL[source].badge)}</span>
    </span>
  );
}

const SWATCH: Record<DataSource, string> = { club_verified: 'bg-ok', documented: 'bg-brass', self_reported: 'bg-line-strong' };

/** Leyenda: qué significa cada etiqueta y cuántos datos de cada tipo tiene esta ficha. */
export function ProvLegend({ mix, detail = false, locale = 'es' }: { mix: ProvMix; detail?: boolean; locale?: Locale }) {
  const tx = makeT(locale);
  const en = locale === 'en';
  const summary = en
    ? `${mix.backed} of ${mix.total} data points are backed by a document or a club`
    : `${mix.backed} de ${mix.total} datos tienen respaldo de un documento o de un club`;
  return (
    <section id="origen" aria-labelledby="origen-t" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 id="origen-t" className="text-[1.6rem] leading-none text-paper sm:text-3xl">{tx('Origen de los datos')}</h2>
        {mix.total > 0 && <p className="text-sm text-muted">{summary}</p>}
      </div>
      {mix.total > 0 && (
        <div role="img" aria-label={summary} className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          {PROV_ORDER.filter((s) => mix[s] > 0).map((s) => (
            <span key={s} className={`h-full ${SWATCH[s]}`} style={{ flexGrow: mix[s], flexBasis: 0 }} />
          ))}
        </div>
      )}
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {PROV_ORDER.map((s) => (
          <li key={s} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
            <span className="flex items-center justify-between gap-3">
              <ProvChip source={s} locale={locale} />
              <span className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${SWATCH[s]}`} aria-hidden />
                <span className="font-display text-2xl leading-none tabular-nums text-paper">{mix[s]}</span>
              </span>
            </span>
            <span className="text-sm text-muted">{tx(PROVENANCE_LABEL[s].who)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">{detail ? tx('Pulsa la etiqueta de un dato para ver cuándo se añadió y, si la tiene, su fuente.') : tx('Pulsa la etiqueta de un dato para ver qué significa.')}</p>
    </section>
  );
}
