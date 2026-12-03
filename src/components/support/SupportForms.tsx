import { SubmitButton } from '@/components/SubmitButton';
import { inputClass } from '@/components/ui';
import { openSupportCase, replySupportCase } from '@/app/actions/support';
import type { T } from '@/lib/i18n/t';

type Option = readonly [value: string, label: string];

/**
 * Formularios de Ayuda como formularios de servidor (sin JavaScript propio en el navegador): la acción valida,
 * guarda y vuelve a /app/support con un aviso. Las opciones llegan ya traducidas.
 */
export function NewTicketForm({ categories, priorities, tx, defaultCategory = 'other' }: { categories: Option[]; priorities: Option[]; tx: T; defaultCategory?: string }) {
  return (
    <form action={openSupportCase} className="space-y-3">
      <label className="block text-sm text-muted">{tx('Asunto')}
        <input name="subject" required minLength={3} maxLength={200} className={`${inputClass} mt-1`} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-muted">{tx('Tema')}
          <select name="category" className={`${inputClass} mt-1`} defaultValue={defaultCategory}>
            {categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="text-sm text-muted">{tx('Prioridad')}
          <select name="priority" className={`${inputClass} mt-1`} defaultValue="normal">
            {priorities.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm text-muted">{tx('¿Qué ha pasado?')}
        <textarea name="body" required minLength={10} maxLength={4000} rows={4} className={`${inputClass} mt-1`} />
      </label>
      <p className="text-xs text-faint">{tx('Nunca te pediremos tu contraseña ni códigos de acceso.')}</p>
      <SubmitButton pendingText={tx('Enviando…')}>{tx('Enviar a una persona del equipo')}</SubmitButton>
    </form>
  );
}

/** Responder dentro de un ticket propio. */
export function ReplyForm({ caseId, tx }: { caseId: string; tx: T }) {
  return (
    <form action={replySupportCase} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={caseId} />
      <label className="block text-sm text-muted">{tx('Tu respuesta')}
        <textarea name="body" required minLength={2} maxLength={4000} rows={2} className={`${inputClass} mt-1`} />
      </label>
      <SubmitButton variant="secondary" size="sm" pendingText={tx('Enviando…')}>{tx('Responder')}</SubmitButton>
    </form>
  );
}
