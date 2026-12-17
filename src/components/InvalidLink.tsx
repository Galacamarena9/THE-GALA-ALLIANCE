import type { ReactNode } from 'react';
import { ButtonLink, Notice } from '@/components/ui';

/**
 * QA total: estado «enlace no válido» de las páginas con token (invitaciones, roster, difusión).
 * Antes era un callejón sin salida sin título: ahora tiene encabezado y una salida clara.
 */
export function InvalidLink({ children, tone = 'danger', title = 'Este enlace no funciona', homeLabel = 'Ir a la portada' }: { children: ReactNode; tone?: 'danger' | 'warn'; title?: string; homeLabel?: string }) {
  return (
    <>
      <h1 className="mt-2 text-2xl text-paper">{title}</h1>
      <div className="mt-3"><Notice tone={tone}>{children}</Notice></div>
      <div className="mt-6 flex flex-wrap gap-2">
        <ButtonLink href="/" variant="secondary">{homeLabel}</ButtonLink>
      </div>
    </>
  );
}
