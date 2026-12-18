'use client';

import { ActionForm } from '@/components/ActionForm';
import { SubmitButton } from '@/components/SubmitButton';
import { Card, Field, Notice, inputClass } from '@/components/ui';
import { createCampaign } from '@/app/actions/marketplace';
import { CAMPAIGN_KIND_LABEL, COMPENSATION_LABEL } from '@/lib/domain/labels';
import { useT } from '@/lib/i18n/client';

export function CampaignForm({ brands, sports }: { brands: { id: string; name: string; verification_status: string }[]; sports: { id: string; name_es: string }[] }) {
  const tx = useT();
  return (
    <ActionForm action={createCampaign} className="space-y-5">
      {(fe) => (
        <>
          <Card className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={tx('Marca')} htmlFor="brand_org_id">
                <select id="brand_org_id" name="brand_org_id" className={inputClass}>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.verification_status !== 'verified' ? ` (${tx('pendiente de verificar')})` : ''}</option>)}
                </select>
              </Field>
              <Field label={tx('Tipo de colaboración')} htmlFor="kind">
                <select id="kind" name="kind" className={inputClass}>{Object.entries(CAMPAIGN_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}</select>
              </Field>
            </div>
            <Field label={tx('Título')} htmlFor="title" error={fe.title}><input id="title" name="title" maxLength={160} required className={inputClass} /></Field>
            <Field label={tx('Descripción')} htmlFor="description" error={fe.description}><textarea id="description" name="description" rows={4} required className={inputClass} /></Field>
            <Field label={tx('Entregables')} htmlFor="deliverables" hint={tx('Qué tiene que hacer el atleta, cuántas veces y en qué plazo.')} error={fe.deliverables}>
              <textarea id="deliverables" name="deliverables" rows={3} required className={inputClass} />
            </Field>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-paper">{tx('Deportes (vacío = todos)')}</legend>
              <div className="flex flex-wrap gap-2">
                {sports.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-sm text-paper has-[:checked]:border-brass has-[:checked]:text-brass">
                    <input type="checkbox" name="sport_ids" value={s.id} className="accent-[var(--color-brass)]" />{s.name_es}
                  </label>
                ))}
              </div>
            </fieldset>
          </Card>
          <Card className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label={tx('Compensación')} htmlFor="compensation_kind">
                <select id="compensation_kind" name="compensation_kind" className={inputClass}>{Object.entries(COMPENSATION_LABEL).map(([k, v]) => <option key={k} value={k}>{tx(v)}</option>)}</select>
              </Field>
              <Field label={tx('Importe (USD)')} htmlFor="compensation_usd" error={fe.compensation_usd} hint={tx('Desde 600 $, los atletas NCAA D-I lo declaran en NIL Go.')}><input id="compensation_usd" name="compensation_usd" type="number" min={0} className={inputClass} /></Field>
              <Field label={tx('Plazo de candidatura')} htmlFor="application_deadline"><input id="application_deadline" name="application_deadline" type="date" className={inputClass} /></Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label={tx('Producto (si lo hay)')} htmlFor="product_description" hint={tx('Producto no es dinero: se mostrará así.')}><input id="product_description" name="product_description" maxLength={500} className={inputClass} /></Field>
              <Field label={tx('Valor del producto (USD)')} htmlFor="product_value_usd"><input id="product_value_usd" name="product_value_usd" type="number" min={0} className={inputClass} /></Field>
              <Field label={tx('Meses de uso de la imagen')} htmlFor="usage_months"><input id="usage_months" name="usage_months" type="number" min={0} max={60} className={inputClass} /></Field>
              <Field label={tx('Canales de uso')} htmlFor="usage_channels" hint={tx('Separados por comas')}><input id="usage_channels" name="usage_channels" placeholder="instagram, web" className={inputClass} /></Field>
              <Field label={tx('Exclusividad: categoría')} htmlFor="exclusivity_category" hint={tx('Vacío = sin exclusividad')}><input id="exclusivity_category" name="exclusivity_category" maxLength={120} className={inputClass} /></Field>
              <Field label={tx('Exclusividad: días')} htmlFor="exclusivity_days"><input id="exclusivity_days" name="exclusivity_days" type="number" min={0} max={730} className={inputClass} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" name="paid_media" /> {tx('La imagen del atleta se usará también en publicidad pagada')}</label>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={tx('Otras condiciones de uso')} htmlFor="usage_rights"><textarea id="usage_rights" name="usage_rights" rows={2} className={inputClass} /></Field>
              <Field label={tx('Territorio')} htmlFor="territory"><input id="territory" name="territory" placeholder={tx('España, UE, global…')} className={inputClass} /></Field>
            </div>
            <Notice>{tx('Cada atleta seleccionado recibe tu oferta con estas condiciones desglosadas y decide. La plataforma no firma contratos ni procesa pagos. No se permiten ofertas que condicionen el rendimiento deportivo ni el fichaje por un equipo.')}</Notice>
          </Card>
          <div className="flex gap-3">
            <SubmitButton name="submit" value="review">{tx('Enviar a revisión')}</SubmitButton>
            <SubmitButton name="submit" value="draft" variant="secondary">{tx('Guardar borrador')}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}
