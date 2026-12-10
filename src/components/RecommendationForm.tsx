'use client';

import { useActionState } from 'react';
import { writeRecommendation } from '@/app/actions/recommendations';
import type { FormState } from '@/app/actions/auth';
import { inputClass } from '@/components/ui';
import { SubmitButton } from '@/components/SubmitButton';
import { useSubmitKeepingValues } from '@/components/form-submit';
import { useT } from '@/lib/i18n/client';

export function RecommendationForm({ athleteId, organizationId, current }: { athleteId: string; organizationId: string; current?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(writeRecommendation, undefined);
  const { ref, onSubmit } = useSubmitKeepingValues(action, state, pending);
  const tx = useT();
  return (
    <form ref={ref} action={action} onSubmit={onSubmit} className="space-y-2">
      <input type="hidden" name="athlete_id" value={athleteId} />
      <input type="hidden" name="organization_id" value={organizationId} />
      <label className="sr-only" htmlFor={`rec-${athleteId}`}>{tx('Recomendación')}</label>
      <textarea id={`rec-${athleteId}`} name="body" rows={3} defaultValue={current} maxLength={1200} placeholder={tx('Qué tipo de jugador y compañero es, cómo ha evolucionado y en qué destaca.')} className={inputClass} />
      <div className="flex items-center gap-3">
        <SubmitButton pendingText={tx('Enviando…')}>{current ? tx('Actualizar') : tx('Enviar recomendación')}</SubmitButton>
        {state?.ok && <span className="text-xs text-ok" role="status">{state.message && tx(state.message)}</span>}
        {state?.error && <span className="text-xs text-danger" role="alert">{tx(state.error)}</span>}
      </div>
    </form>
  );
}
