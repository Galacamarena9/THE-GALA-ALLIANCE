'use client';

import { ActionForm } from '@/components/ActionForm';
import { SubmitButton } from '@/components/SubmitButton';
import { inputClass } from '@/components/ui';
import { setFlag } from '@/app/actions/admin-ops';

export function FlagForm({ flagKey, enabled }: { flagKey: string; enabled: boolean }) {
  return (
    <ActionForm action={setFlag}>
      {() => (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <input type="hidden" name="key" value={flagKey} /><input type="hidden" name="enabled" value={enabled ? 'no' : 'yes'} />
          <label className="flex-1 text-xs text-muted">Motivo (obligatorio, queda auditado)<input name="reason" required minLength={10} className={`${inputClass} mt-1 py-1.5`} /></label>
          <SubmitButton variant={enabled ? 'secondary' : 'primary'} pendingText="Guardando…">{enabled ? 'Desactivar' : 'Activar'}</SubmitButton>
        </div>
      )}
    </ActionForm>
  );
}
