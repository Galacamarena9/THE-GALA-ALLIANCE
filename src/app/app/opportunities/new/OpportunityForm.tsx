'use client';

import { useMemo, useState } from 'react';
import { ActionForm } from '@/components/ActionForm';
import { SubmitButton } from '@/components/SubmitButton';
import { Card, CardTitle, Field, inputClass } from '@/components/ui';
import { createOpportunity } from '@/app/actions/opportunities';
import { DIVISION_LABEL, OPPORTUNITY_TYPE_LABEL } from '@/lib/domain/labels';
import { CLUB_TYPES, PROGRAM_TYPES } from '@/lib/domain/trials';
import { opportunityTypeAllowed, needsDivision } from '@/lib/domain/ncaa';
import { useLocale, useT } from '@/lib/i18n/client';
import { CONTACT_METHOD_LABEL, INTERNATIONAL_LABEL, REQUIRED_MATERIAL_LABEL, SCHOLARSHIP_LABEL } from '@/lib/domain/recruit';

interface Props {
  orgs: { id: string; name: string; type: string; verification_status: string; division?: string | null }[];
  /** Necesidades internas activas por organización (nunca se publican solas). */
  needs?: { id: string; organization_id: string; title: string }[];
  catalog: { sports: { id: string; name_es: string }[]; positions: { id: number; sport_id: string; name_es: string }[] };
}

export function OpportunityForm({ orgs, catalog, needs = [] }: Props) {
  const tx = useT();
  const locale = useLocale();
  const [org, setOrg] = useState(orgs[0]?.id ?? '');
  const orgType = orgs.find((o) => o.id === org)?.type;
  const isCollege = needsDivision(orgType);
  // Universidades/colleges: sin «Prueba» (tryout). NO COMPROBADO normativamente: pendiente del abogado NCAA.
  const typeOptions = Object.entries(OPPORTUNITY_TYPE_LABEL).filter(([k]) => opportunityTypeAllowed(orgType, k));
  const [typeChoice, setType] = useState(Object.keys(OPPORTUNITY_TYPE_LABEL)[0]);
  const type = typeOptions.some(([k]) => k === typeChoice) ? typeChoice : typeOptions[0]?.[0] ?? typeChoice;
  const [fee, setFee] = useState<'free' | 'paid' | 'price_not_provided'>('price_not_provided');
  const [acc, setAcc] = useState('unknown');
  const isTrial = (CLUB_TYPES as readonly string[]).includes(type);
  const isProgram = (PROGRAM_TYPES as readonly string[]).includes(type);
  const orgNeeds = needs.filter((n) => n.organization_id === org);
  const [sport, setSport] = useState(catalog.sports[0]?.id ?? '');
  const positions = useMemo(() => catalog.positions.filter((p) => p.sport_id === sport), [catalog.positions, sport]);
  const year = new Date().getFullYear();

  return (
    <ActionForm action={createOpportunity} className="space-y-5">
      {(fe) => (
        <>
          <Card>
            <CardTitle kicker="1">{tx('Qué ofrecéis')}</CardTitle>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={tx('Organización')} htmlFor="organization_id">
                <select id="organization_id" name="organization_id" value={org} onChange={(e) => setOrg(e.target.value)} className={inputClass}>
                  {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}{o.verification_status !== 'verified' ? ` ${tx('(pendiente de verificar)')}` : ''}</option>)}
                </select>
              </Field>
              <Field label={tx('Tipo')} htmlFor="type" error={fe.type}>
                <select id="type" name="type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
                  {typeOptions.map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}
                </select>
              </Field>
            </div>
            {isCollege && <p className="mt-3 text-xs text-muted">{tx('Universidades y colleges: no se publican pruebas (tryouts) por las normas NCAA. Usa «Campus / Showcase».')}</p>}
            <div className="mt-5 space-y-5">
              <Field label={tx('Título')} htmlFor="title" hint={tx('Ej.: Beca deportiva · Base · Clase 2027')} error={fe.title}>
                <input id="title" name="title" required maxLength={160} className={inputClass} />
              </Field>
              <Field label={tx('Descripción')} htmlFor="description" hint={tx('Qué buscáis, nivel, rol en el equipo, cómo es el programa.')} error={fe.description}>
                <textarea id="description" name="description" rows={5} required className={inputClass} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardTitle kicker="2">{tx('A quién buscáis')}</CardTitle>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label={tx('Deporte')} htmlFor="sport_id">
                <select id="sport_id" name="sport_id" value={sport} onChange={(e) => setSport(e.target.value)} className={inputClass}>
                  {catalog.sports.map((s) => <option key={s.id} value={s.id}>{s.name_es}</option>)}
                </select>
              </Field>
              <Field label={tx('División')} htmlFor="division">
                <select id="division" name="division" defaultValue="" className={inputClass}>
                  <option value="">—</option>
                  {Object.entries(DIVISION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <Field label={tx('Nota mínima (escala 4.0)')} htmlFor="min_gpa_4" error={fe.min_gpa_4}>
                <input id="min_gpa_4" name="min_gpa_4" type="number" step="0.1" min={0} max={4} className={inputClass} />
              </Field>
            </div>
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium text-paper">{tx('Posiciones (vacío = cualquiera)')}</legend>
              <div key={sport} className="flex flex-wrap gap-2">
                {positions.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-sm text-paper has-[:checked]:border-brass has-[:checked]:text-brass">
                    <input type="checkbox" name="position_ids" value={p.id} className="accent-[var(--color-brass)]" />{p.name_es}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium text-paper">{tx('Años de graduación (vacío = cualquiera)')}</legend>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 5 }, (_, i) => year + i).map((y) => (
                  <label key={y} className="flex cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-sm text-paper has-[:checked]:border-brass has-[:checked]:text-brass">
                    <input type="checkbox" name="graduation_years" value={y} className="accent-[var(--color-brass)]" />{y}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Field label={tx('Inglés requerido')} htmlFor="english_required" hint={tx('Ej.: TOEFL 79 o equivalente')}>
                <input id="english_required" name="english_required" className={inputClass} />
              </Field>
              <Field label={tx('Plazas')} htmlFor="places" error={fe.places}>
                <input id="places" name="places" type="number" min={1} max={500} className={inputClass} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardTitle kicker="3">{tx('Coste y ayuda (transparencia)')}</CardTitle>
            <p className="-mt-2 mb-5 text-sm text-muted">{tx('Las familias comparan por coste neto. Si no conocéis una cifra, dejadla vacía: se mostrará como «sin dato», nunca como cero.')}</p>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label={tx('Coste anual total (USD)')} htmlFor="annual_cost_usd" hint={tx('Matrícula + alojamiento + comidas + tasas.')} error={fe.annual_cost_usd}>
                <input id="annual_cost_usd" name="annual_cost_usd" type="number" min={0} step={100} className={inputClass} />
              </Field>
              <Field label={tx('Ayuda anual (USD)')} htmlFor="aid_amount_usd" error={fe.aid_amount_usd}>
                <input id="aid_amount_usd" name="aid_amount_usd" type="number" min={0} step={100} className={inputClass} />
              </Field>
              <Field label={tx('Tipo de ayuda')} htmlFor="aid_kind">
                <select id="aid_kind" name="aid_kind" className={inputClass}>
                  <option value="unknown">{tx('Por determinar')}</option>
                  <option value="partial">{tx('Parcial')}</option>
                  <option value="full">{tx('Completa')}</option>
                </select>
              </Field>
            </div>
            <Field label={tx('Información de beca')} htmlFor="scholarship_status" error={fe.scholarship_status}
              hint={tx('Así lo verá el atleta. «Confirmada» solo existe dentro de una oferta real, nunca en un anuncio.')}>
              <select id="scholarship_status" name="scholarship_status" defaultValue="not_provided" className={inputClass}>
                {(['not_provided', 'potentially_available', 'amount_stated'] as const).map((k) => <option key={k} value={k}>{tx(SCHOLARSHIP_LABEL[k])}</option>)}
              </select>
            </Field>
            <div className="mt-5 grid gap-5 sm:grid-cols-3">
              <Field label={tx('Ubicación')} htmlFor="location"><input id="location" name="location" className={inputClass} /></Field>
              <Field label={locale === 'en' ? 'Start' : 'Inicio'} htmlFor="start_term" hint={tx('Ej.: Otoño 2027')}><input id="start_term" name="start_term" className={inputClass} /></Field>
              <Field label={tx('Plazo de candidatura')} htmlFor="deadline"><input id="deadline" name="deadline" type="date" className={inputClass} /></Field>
            </div>
          </Card>

          {isTrial && (
            <Card>
              <CardTitle kicker={isProgram ? tx('Programa') : 'Trial'}>{tx('Fecha, lugar y coste')}</CardTitle>
              <p className="-mt-2 mb-5 text-sm text-muted">{tx('Las familias y los agentes deciden con esta información. El coste se muestra siempre antes de inscribirse; no anunciéis plazas limitadas si no tenéis una capacidad confirmada.')}</p>
              <div className="grid gap-5 sm:grid-cols-4">
                <Field label={tx('Fecha de inicio')} htmlFor="ev_start"><input id="ev_start" name="ev_start" type="date" className={inputClass} /></Field>
                <Field label={tx('Fecha de fin')} htmlFor="ev_end" error={fe.ev_end}><input id="ev_end" name="ev_end" type="date" className={inputClass} /></Field>
                <Field label={tx('Hora local')} htmlFor="ev_time"><input id="ev_time" name="ev_time" type="time" className={inputClass} /></Field>
                <Field label={tx('Zona horaria')} htmlFor="ev_tz" hint={tx('Ej.: Europe/Madrid')} error={fe.ev_tz}><input id="ev_tz" name="ev_tz" defaultValue="Europe/Madrid" maxLength={60} className={inputClass} /></Field>
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-4">
                <Field label={tx('País (ISO)')} htmlFor="ev_country" hint={tx('ES, FR, US…')} error={fe.ev_country}><input id="ev_country" name="ev_country" maxLength={2} className={`${inputClass} uppercase`} /></Field>
                <Field label={tx('Ciudad')} htmlFor="ev_city"><input id="ev_city" name="ev_city" maxLength={80} className={inputClass} /></Field>
                <Field label={tx('Instalación')} htmlFor="ev_venue"><input id="ev_venue" name="ev_venue" maxLength={120} className={inputClass} /></Field>
                <Field label={tx('Categoría')} htmlFor="ev_cat" hint={tx('U16, U18, Senior…')}><input id="ev_cat" name="ev_cat" maxLength={40} className={inputClass} /></Field>
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-4">
                <Field label={tx('Edad mínima')} htmlFor="ev_age_min"><input id="ev_age_min" name="ev_age_min" type="number" min={5} max={45} className={inputClass} /></Field>
                <Field label={tx('Edad máxima')} htmlFor="ev_age_max" error={fe.ev_age_max}><input id="ev_age_max" name="ev_age_max" type="number" min={5} max={45} className={inputClass} /></Field>
                <Field label={tx('Capacidad confirmada')} htmlFor="ev_capacity" hint={tx('Vacío si no la sabéis (nunca se mostrará «ilimitada»)')}><input id="ev_capacity" name="ev_capacity" type="number" min={1} max={10000} className={inputClass} /></Field>
                {isProgram ? (
                  <Field label={tx('Calendario')} htmlFor="ev_calendar">
                    <select id="ev_calendar" name="ev_calendar" defaultValue="fixed_term" className={inputClass}>
                      <option value="fixed_term">{tx('Fechas fijas')}</option><option value="rolling">{tx('Admisión continua')}</option><option value="seasonal">{tx('Por temporada')}</option><option value="one_off">{tx('Puntual')}</option>
                    </select>
                  </Field>
                ) : (
                  <Field label={tx('Inscripción')} htmlFor="ev_mode">
                    <select id="ev_mode" name="ev_mode" defaultValue="direct" className={inputClass}>
                      <option value="direct">{tx('Directa')}</option><option value="application_required">{tx('Con candidatura previa')}</option><option value="invitation_only">{tx('Solo por invitación')}</option>
                    </select>
                  </Field>
                )}
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-4">
                <Field label={tx('Coste')} htmlFor="ev_price">
                  <select id="ev_price" name="ev_price" value={fee} onChange={(e) => setFee(e.target.value as typeof fee)} className={inputClass}>
                    <option value="price_not_provided">{tx('Sin indicar (no se podrá publicar)')}</option><option value="free">{tx('Gratis')}</option><option value="paid">{tx('De pago')}</option>
                  </select>
                </Field>
                {fee === 'paid' && <>
                  <Field label={isProgram ? tx('Cuota del programa') : tx('Inscripción')} htmlFor="ev_amount" error={fe.ev_amount}><input id="ev_amount" name="ev_amount" type="number" min={0} step="0.01" required className={inputClass} /></Field>
                  <Field label={tx('Moneda')} htmlFor="ev_currency" error={fe.ev_currency}><input id="ev_currency" name="ev_currency" defaultValue="EUR" maxLength={3} required className={`${inputClass} uppercase`} /></Field>
                  <Field label={tx('Reembolso')} htmlFor="ev_refund">
                    <select id="ev_refund" name="ev_refund" defaultValue="unknown" className={inputClass}>
                      <option value="unknown">{tx('Sin indicar')}</option><option value="yes">{tx('Reembolsable')}</option><option value="partial">{tx('Parcial')}</option><option value="no">{tx('No reembolsable')}</option>
                    </select>
                  </Field>
                </>}
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-4">
                {([['ev_acc', tx('Alojamiento'), ['unknown', 'included', 'available_paid', 'not_included']], ['ev_meals', tx('Comidas'), ['unknown', 'included', 'not_included']], ['ev_travel', tx('Viaje'), ['unknown', 'included', 'not_included']]] as const).map(([n, l, opts]) => (
                  <Field key={n} label={l} htmlFor={n}>
                    <select id={n} name={n} defaultValue="unknown" onChange={n === 'ev_acc' ? (e) => setAcc(e.target.value) : undefined} className={inputClass}>
                      {opts.map((o) => <option key={o} value={o}>{tx({ unknown: 'Sin información', included: 'Incluido', available_paid: 'Disponible (de pago)', not_included: 'No incluido' }[o])}</option>)}
                    </select>
                  </Field>
                ))}
                {acc === 'available_paid' && <Field label={tx('Alojamiento (opcional)')} htmlFor="ev_acc_amount" hint={tx('Importe en la misma moneda')}><input id="ev_acc_amount" name="ev_acc_amount" type="number" min={0} step="0.01" className={inputClass} /></Field>}
                {isProgram && <>
                  <Field label={tx('Residencia')} htmlFor="ev_residential">
                    <select id="ev_residential" name="ev_residential" defaultValue="unknown" className={inputClass}>
                      <option value="unknown">{tx('Sin indicar')}</option><option value="residential">{tx('Residencial')}</option><option value="non_residential">{tx('No residencial')}</option><option value="both">{tx('Ambas opciones')}</option>
                    </select>
                  </Field>
                  <Field label={tx('Apoyo educativo')} htmlFor="ev_education">
                    <select id="ev_education" name="ev_education" defaultValue="unknown" className={inputClass}><option value="unknown">{tx('Sin indicar')}</option><option value="yes">{tx('Sí')}</option><option value="no">{tx('No')}</option></select>
                  </Field>
                  <Field label={tx('Ayudas')} htmlFor="ev_aid" hint={tx('Que la academia ofrezca ayudas no significa que un atleta las tenga')}>
                    <select id="ev_aid" name="ev_aid" defaultValue="unknown" className={inputClass}><option value="unknown">{tx('Sin indicar')}</option><option value="available">{tx('Puede haber ayudas')}</option><option value="not_available">{tx('Sin ayudas')}</option></select>
                  </Field>
                </>}
                <Field label={tx('Menores')} htmlFor="ev_minor">
                  <select id="ev_minor" name="ev_minor" defaultValue="guardian_consent_required" className={inputClass}>
                    <option value="guardian_consent_required">{tx('Con aprobación familiar')}</option><option value="adults_only">{tx('Solo mayores de edad')}</option>
                  </select>
                </Field>
              </div>
            </Card>
          )}

          <Card>
            <CardTitle kicker="4">{tx('Requisitos y proceso')}</CardTitle>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-paper">{tx('Qué tendrá que aportar el atleta')}</legend>
              <div className="flex flex-wrap gap-2">
                {Object.entries(REQUIRED_MATERIAL_LABEL).map(([k, v]) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-sm text-paper has-[:checked]:border-brass has-[:checked]:text-brass">
                    <input type="checkbox" name="required_materials" value={k} className="accent-[var(--color-brass)]" />{tx(v)}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">{tx('Pide solo lo necesario. Un documento subido al Passport no se comparte con vosotros salvo que el atleta (o su familia, si es menor) lo autorice.')}</p>
            </fieldset>
            <div className="mt-5 grid gap-5 sm:grid-cols-3">
              <Field label={tx('Atletas internacionales')} htmlFor="international_eligible">
                <select id="international_eligible" name="international_eligible" defaultValue="unknown" className={inputClass}>
                  {Object.entries(INTERNATIONAL_LABEL).map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}
                </select>
              </Field>
              <Field label={tx('Condiciones para internacionales')} htmlFor="international_conditions" hint={tx('Obligatorio si eliges «con condiciones». No des por hecho visado, viaje ni alojamiento.')} error={fe.international_conditions}>
                <input id="international_conditions" name="international_conditions" maxLength={1000} className={inputClass} />
              </Field>
              <Field label={tx('Contacto')} htmlFor="contact_method">
                <select id="contact_method" name="contact_method" defaultValue="gala" className={inputClass}>
                  {Object.entries(CONTACT_METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}
                </select>
              </Field>
              <Field label={tx('Caduca el')} htmlFor="expires_at" hint={tx('Después deja de mostrarse como activa. No se renueva sola.')} error={fe.expires_at}>
                <input id="expires_at" name="expires_at" type="date" className={inputClass} />
              </Field>
            </div>
            {orgNeeds.length > 0 && (
              <Field label={tx('Necesidad interna vinculada (opcional)')} htmlFor="need_id" hint={tx('Solo para vuestro equipo: el atleta no ve la necesidad interna.')}>
                <select id="need_id" name="need_id" defaultValue="" className={inputClass}>
                  <option value="">—</option>
                  {orgNeeds.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
                </select>
              </Field>
            )}
          </Card>

          <p className="text-sm text-muted">{tx('Después de guardar podrás ver la oportunidad')} <strong className="text-paper">{tx('tal como la verá un atleta')}</strong> {tx('antes de enviarla a revisión.')}</p>
          <div className="flex flex-wrap gap-3">
            <SubmitButton name="submit" value="review">{tx('Enviar a revisión')}</SubmitButton>
            <SubmitButton name="submit" value="draft" variant="secondary">{tx('Guardar borrador')}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}
