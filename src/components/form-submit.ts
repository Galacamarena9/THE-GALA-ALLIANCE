'use client';

import { startTransition, useEffect, useRef, type FormEvent } from 'react';

/** ¿El resultado de la acción trae un error (general o de campo)? */
export function actionFailed(state: unknown): boolean {
  if (!state || typeof state !== 'object') return false;
  const s = state as { error?: unknown; fieldErrors?: unknown };
  if (s.error) return true;
  return Boolean(s.fieldErrors && typeof s.fieldErrors === 'object' && Object.keys(s.fieldErrors).length > 0);
}

/**
 * Envío de un formulario con useActionState que NO borra lo escrito cuando la acción falla.
 *
 * Con `<form action={fn}>`, React 19 vacía el formulario al terminar la acción, también si
 * devuelve un error: la persona pierde todo lo que había escrito. Con este `onSubmit` el envío
 * sigue siendo una transición (el botón muestra «Guardando…» con useFormStatus), pero el
 * formulario solo se vacía cuando la acción termina sin error, como hasta ahora.
 *
 * `clearOnError` nombra los campos que sí se vacían al fallar (las contraseñas, por prudencia).
 *
 * Se mantiene `action={dispatch}` en el `<form>` para que funcione antes de cargar el JavaScript.
 */
export function useSubmitKeepingValues(
  dispatch: (formData: FormData) => void,
  state: unknown,
  pending: boolean,
  { resetOnSuccess = true, clearOnError = [] }: { resetOnSuccess?: boolean; clearOnError?: readonly string[] } = {},
) {
  const ref = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  const toClear = clearOnError.join('\n');

  useEffect(() => {
    if (pending) {
      sent.current = true;
      return;
    }
    if (!sent.current) return;
    sent.current = false;
    const form = ref.current;
    if (!form) return;
    if (!actionFailed(state)) {
      if (resetOnSuccess) form.reset();
      return;
    }
    for (const name of toClear ? toClear.split('\n') : []) {
      const el = form.elements.namedItem(name);
      if (el instanceof HTMLInputElement) el.value = '';
    }
  }, [pending, state, resetOnSuccess, toClear]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(e.currentTarget, submitter ?? undefined);
    // Chrome/Edge 111 y anteriores ignoran el segundo argumento: se añade a mano el botón pulsado
    // (p. ej. «Enviar a revisión» frente a «Guardar borrador»), como hace React en su envío propio.
    if ((submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement) && submitter.name && !formData.has(submitter.name)) {
      formData.append(submitter.name, submitter.value);
    }
    startTransition(() => dispatch(formData));
  };

  return { ref, onSubmit };
}
