import type { ReactNode } from 'react';
import { ButtonLink, Notice } from '@/components/ui';

/**
 * QA total: estado «enlace no válido» de las páginas con token (invitaciones, roster, difusión).
 * Antes era un callejón sin salida sin título: ahora tiene encabezado y una salida clara.
 */
export function InvalidLink({ children, tone = 'danger', title = 'Este enlace no funciona' }: { children: ReactNode; tone?: 'danger' | 'warn'; title?: string }) {
  return (
    <>
      <h1 className="mt-2 text-2xl text-paper">{title}</h1>
      <div className="mt-3"><Notice tone={tone}>{children}</Notice></div>
      <div className="mt-6 flex flex-wrap gap-2">
        <ButtonLink href="/" variant="secondary">Ir a la portada</ButtonLink>
      </div>
    </>
  );
}
