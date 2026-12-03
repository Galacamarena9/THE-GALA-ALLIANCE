'use client';

import { ActionForm } from '@/components/ActionForm';
import { SubmitButton } from '@/components/SubmitButton';
import { inputClass } from '@/components/ui';
import { openSupportCase, replySupportCase } from '@/app/actions/support';
import { SUPPORT_CATEGORIES, SUPPORT_CATEGORY_LABEL, SUPPORT_PRIORITY_LABEL, USER_PRIORITIES } from '@/lib/domain/support';
import { useT } from '@/lib/i18n/client';

/** Abrir un ticket: tema, prioridad y descripción. */
export function NewTicketForm({ defaultCategory = 'other' }: { defaultCategory?: string }) {
  const tx = useT();
  return (
    <ActionForm action={openSupportCase} className="space-y-3">
      {(errors) => (
        <>
          <label className="block text-sm text-muted">{tx('Asunto')}
            <input name="subject" required minLength={3} maxLength={200} className={`${inputClass} mt-1`} aria-invalid={errors.subject ? true : undefined} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-muted">{tx('Tema')}
              <select name="category" className={`${inputClass} mt-1`} defaultValue={defaultCategory}>
                {SUPPORT_CATEGORIES.map((c) => <option key={c} value={c}>{tx(SUPPORT_CATEGORY_LABEL[c])}</option>)}
              </select>
            </label>
            <label className="text-sm text-muted">{tx('Prioridad')}
              <select name="priority" className={`${inputClass} mt-1`} defaultValue="normal">
                {USER_PRIORITIES.map((p) => <option key={p} value={p}>{tx(SUPPORT_PRIORITY_LABEL[p])}</option>)}
              </select>
            </label>
          </div>
          <label className="block text-sm text-muted">{tx('¿Qué ha pasado?')}
            <textarea name="body" required minLength={10} maxLength={4000} rows={4} className={`${inputClass} mt-1`} />
          </label>
          <p className="text-xs text-faint">{tx('Nunca te pediremos tu contraseña ni códigos de acceso.')}</p>
          <SubmitButton pendingText={tx('Enviando…')}>{tx('Enviar a una persona del equipo')}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}

/** Responder dentro de un ticket propio. */
export function ReplyForm({ caseId }: { caseId: string }) {
  const tx = useT();
  return (
    <ActionForm action={replySupportCase} className="mt-3 space-y-2">
      {() => (
        <>
          <input type="hidden" name="id" value={caseId} />
          <label className="block text-sm text-muted">{tx('Tu respuesta')}
            <textarea name="body" required minLength={2} maxLength={4000} rows={2} className={`${inputClass} mt-1`} />
          </label>
          <SubmitButton variant="secondary" size="sm" pendingText={tx('Enviando…')}>{tx('Responder')}</SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
