import { Notice } from '@/components/ui';
import { DATA_GAP_LABEL, gapsFor, type DataGap } from '@/lib/domain/data-gaps';

/**
 * Aviso cuando una parte de la cartera o de los procesos no se ha podido leer (loadPortfolio / loadAgencyCases → `failed`).
 * Solo cuenta los huecos que afectan a la pantalla (`only`). Sin huecos no pinta nada.
 * `tx` opcional: las pantallas que aún no traducen lo dejan en castellano.
 */
export function DataGapNotice({ failed, only, tx = (s) => s }: { failed: readonly DataGap[] | undefined; only: readonly DataGap[]; tx?: (s: string) => string }) {
  const gaps = gapsFor(failed, only);
  if (!gaps.length) return null;
  return (
    <div className="mb-4" data-gaps={gaps.join(' ')}>
      <Notice tone="warn">
        {tx('No hemos podido cargar')} {gaps.map((g) => tx(DATA_GAP_LABEL[g])).join(', ')}. {tx('Lo que ves puede estar incompleto: vuelve a cargar la página en unos minutos.')}
      </Notice>
    </div>
  );
}
