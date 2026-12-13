'use client';

import { useActionState, type ReactNode } from 'react';
import type { FormState } from '@/app/actions/auth';
import { useSubmitKeepingValues } from '@/components/form-submit';
import { Notice } from '@/components/ui';
import { useT } from '@/lib/i18n/client';

/**
 * Formulario genérico sobre una Server Action que devuelve FormState.
 * Muestra errores y confirmación, y pasa los errores de campo a los hijos.
 * Úsalo desde componentes cliente (children es una función).
 */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: (fieldErrors: Record<string, string>) => ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);
  // Si el guardado falla, lo escrito se queda en el formulario.
  const { ref, onSubmit } = useSubmitKeepingValues(formAction, state, pending);
  // Los avisos llegan en castellano (o ya traducidos): en inglés se traducen si están en el diccionario.
  const tx = useT();
  const fieldErrors = Object.fromEntries(Object.entries(state?.fieldErrors ?? {}).map(([k, v]) => [k, tx(v)]));
  return (
    <form ref={ref} action={formAction} onSubmit={onSubmit} className={className}>
      {state?.error && <div className="mb-4"><Notice tone="danger">{tx(state.error)}</Notice></div>}
      {children(fieldErrors)}
      {state?.ok && state.message && (
        <p className="stamp-in mt-3 inline-block rounded border border-ok/50 px-2 py-0.5 text-xs font-medium text-ok" role="status">
          ✓ {tx(state.message)}
        </p>
      )}
    </form>
  );
}
