'use client';

import Link from 'next/link';
import { useActionState, useMemo } from 'react';
import type { FormState } from '@/app/actions/auth';
import { joinWaitlist } from '@/app/actions/waitlist';
import { useSubmitKeepingValues } from '@/components/form-submit';
import { SubmitButton } from '@/components/SubmitButton';
import { Field, Notice, inputClass } from '@/components/ui';
import { FIBA_EUROPE_FEDERATIONS } from '@/content/official-sources';
import { ATHLETE_BANDS, ATHLETE_BAND_LABEL, WAITLIST_SPORTS, WAITLIST_SPORT_LABEL } from '@/lib/domain/waitlist';
import { makeT } from '@/lib/i18n/t';
import type { Locale } from '@/lib/i18n/locale';

/**
 * Formulario de la lista de espera de agencias. Casilla de consentimiento NO premarcada, enlace a privacidad,
 * texto claro del uso del email y campo trampa (honeypot) oculto para bots.
 */
export function WaitlistForm({ locale = 'es', idPrefix = 'wl' }: { locale?: Locale; idPrefix?: string }) {
  const tx = useMemo(() => makeT(locale), [locale]);
  const [state, action, pending] = useActionState<FormState, FormData>(joinWaitlist, undefined);
  // Si no se puede guardar, lo escrito se queda en el formulario para reintentar.
  const { ref, onSubmit } = useSubmitKeepingValues(action, state, pending);
  const countries = useMemo(() => {
    const names = locale === 'en' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
    return FIBA_EUROPE_FEDERATIONS
      .map((f) => ({ code: f.iso2, name: (names?.of(f.iso2) ?? f.country) || f.country }))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [locale]);
  const fe = state?.fieldErrors ?? {};
  const id = (k: string) => `${idPrefix}-${k}`;

  if (state?.ok) {
    return <div data-testid="waitlist-done"><Notice tone="ok">{state.message}</Notice></div>;
  }
  return (
    <form ref={ref} action={action} onSubmit={onSubmit} className="space-y-4" noValidate={false} data-testid="waitlist-form" aria-label={tx('Lista de espera de agencias')}>
      {state?.error && <Notice tone="danger">{state.error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx('Nombre y apellidos')} htmlFor={id('name')} error={fe.full_name}>
          <input id={id('name')} name="full_name" required minLength={2} maxLength={120} autoComplete="name" className={inputClass} />
        </Field>
        <Field label={tx('Email profesional')} htmlFor={id('email')} error={fe.email}>
          <input id={id('email')} name="email" type="email" required maxLength={254} autoComplete="email" className={inputClass} />
        </Field>
        <Field label={tx('Agencia')} htmlFor={id('agency')} error={fe.agency}>
          <input id={id('agency')} name="agency" required minLength={2} maxLength={160} autoComplete="organization" className={inputClass} />
        </Field>
        <Field label={tx('País')} htmlFor={id('country')} error={fe.country}>
          <select id={id('country')} name="country" required defaultValue="" className={inputClass}>
            <option value="" disabled>{tx('Elige el país')}</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </Field>
        <Field label={tx('Atletas que lleváis (aproximado)')} htmlFor={id('athletes')} error={fe.athletes}>
          <select id={id('athletes')} name="athletes" required defaultValue="" className={inputClass}>
            <option value="" disabled>{tx('Elige una opción')}</option>
            {ATHLETE_BANDS.map((b) => <option key={b} value={b}>{tx(ATHLETE_BAND_LABEL[b])}</option>)}
          </select>
        </Field>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm font-medium text-paper">{tx('Deporte(s) del piloto')}</legend>
          <div className="flex flex-wrap gap-4 pt-1.5">
            {WAITLIST_SPORTS.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm text-paper">
                <input type="checkbox" name="sports" value={s} className="h-4 w-4 accent-[var(--color-brass)]" />
                {tx(WAITLIST_SPORT_LABEL[s])}
              </label>
            ))}
          </div>
          {fe.sports && <p className="text-xs text-danger" role="alert">{fe.sports}</p>}
        </fieldset>
      </div>

      {/* Campo trampa: invisible para personas (y para lectores de pantalla); si llega relleno, es un bot. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={id('website')}>Website</label>
        <input id={id('website')} name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className="rounded-xl border border-line bg-ink/40 p-4 text-sm">
        <p className="text-muted">{tx('Para qué usamos tu email: solo para confirmar tu solicitud, avisarte del lanzamiento y de tu plaza en el piloto, y enviarte la guía para agencias. No lo cedemos a terceros. Puedes darte de baja con un clic en cada email.')}</p>
        <label className="mt-3 flex items-start gap-2.5 text-paper">
          <input type="checkbox" name="consent" value="yes" required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brass)]" data-testid="waitlist-consent" />
          <span>
            {tx('Acepto que The Gala Alliance trate estos datos para gestionar la lista de espera, con mi consentimiento como base jurídica (art. 6.1.a RGPD).')}{' '}
            <Link href="/legal/privacidad" className="font-semibold underline underline-offset-4" target="_blank">{tx('Política de privacidad')}</Link>
          </span>
        </label>
        {fe.consent && <p className="mt-2 text-xs text-danger" role="alert">{fe.consent}</p>}
      </div>
      <SubmitButton pendingText={tx('Enviando…')}>{tx('Apuntar a mi agencia')}</SubmitButton>
      <p className="text-xs text-faint">{tx('Te enviaremos un email para confirmar (doble opt-in). Sin confirmar, borramos la solicitud a los 30 días.')}</p>
    </form>
  );
}
