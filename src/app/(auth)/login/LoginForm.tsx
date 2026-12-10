'use client';

import { useT } from '@/lib/i18n/client';
import { useActionState } from 'react';
import { Captcha } from '@/components/Captcha';
import Link from 'next/link';
import { signIn, type FormState } from '@/app/actions/auth';
import { Field, inputClass, Notice } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { useSubmitKeepingValues } from '@/components/form-submit';

export function LoginForm({ next }: { next?: string }) {
  const tx = useT();
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, undefined);
  // Si falla, el email se queda escrito; la contraseña se vacía.
  const { ref, onSubmit } = useSubmitKeepingValues(action, state, pending, { clearOnError: ['password'] });
  return (
    <form ref={ref} action={action} onSubmit={onSubmit} className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}
      {state?.error && <Notice tone="danger">{tx(state.error)}</Notice>}
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label={tx('Contraseña')} htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <p className="-mt-2 text-right text-sm"><Link href="/forgot-password" className="text-brass hover:underline">{tx('¿Olvidaste tu contraseña?')}</Link></p>
      <Captcha />
      <SubmitButton className="w-full" pendingText={tx('Entrando…')}>{tx('Entrar')}</SubmitButton>
      <p className="text-center text-sm text-muted">
        {tx('¿Aún no tienes cuenta?')}{' '}<Link href="/signup" className="text-brass hover:underline">{tx('Crear cuenta')}</Link>
      </p>
    </form>
  );
}
