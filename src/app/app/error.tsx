'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useT } from '@/lib/i18n/client';
import { buttonClass } from '@/components/ui';

/**
 * Error dentro de la app (fase 7, U4): se pinta dentro del layout de /app, así que la barra lateral,
 * la navegación móvil y la sesión siguen ahí. Sin detalles técnicos; código para soporte si lo hay.
 */
export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const tx = useT();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <section role="alert" aria-labelledby="app-error-title" className="page-enter mx-auto max-w-xl overflow-hidden rounded-[var(--radius-card)] bg-surface text-center ring-1 ring-line/70">
      <div className="stadium flex h-16 items-center justify-center !rounded-none" aria-hidden><span className="block h-3.5 w-11 -skew-x-12 bg-lime" /></div>
      <div className="px-6 pb-8 pt-6 sm:px-10">
        <h1 id="app-error-title" className="font-display text-[1.7rem] leading-none text-paper sm:text-3xl">{tx('Algo no ha ido bien')}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">{tx('No es culpa tuya. Si estabas guardando algo, no se ha guardado: vuelve a intentarlo. Si se repite, escríbenos y lo arreglamos.')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => retry()} className={buttonClass('primary')}>{tx('Reintentar')}</button>
          <Link href="/app" className={buttonClass('secondary')}>{tx('Ir a mi inicio')}</Link>
          <Link href="/app/support" className={buttonClass('ghost')}>{tx('Escribir a soporte')}</Link>
        </div>
        {error.digest && <p className="mt-6 text-xs text-faint">{tx('Código para soporte:')} {error.digest}</p>}
      </div>
    </section>
  );
}
