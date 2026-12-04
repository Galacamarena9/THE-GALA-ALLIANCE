import { must, bestEffort } from '@/lib/supabase/must';
import { createClient } from '@supabase/supabase-js';
import { planByCode } from '@/content/plans';
import { log } from '@/lib/observability/log';
import { stripeRequest, verifyStripeSignature } from '@/lib/billing/stripe';
import { warnNotConfigured } from '@/lib/integrations';

/**
 * Webhook de Stripe: concede el plan automáticamente al confirmarse el pago y lo retira si se reembolsa.
 * Única pieza del servidor que usa la clave secreta de Supabase (SUPABASE_SECRET_KEY): nunca llega al navegador.
 * Idempotente: la referencia (id de la sesión de pago) es única por origen, así que un reintento de Stripe no duplica
 * ni el plan ni los avisos; los eventos de suscripción los deduplica billing_apply_event por id de evento.
 * Sin configurar responde 503 (Stripe reintenta durante 3 días) y deja un aviso en los logs.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface StripeEvent {
  id: string;
  type: string;
  created: number;
  livemode?: boolean;
  data: { object: Record<string, unknown> };
}

/** 15 · Eventos de suscripción, facturas, reembolsos y disputas: los aplica la base de datos (idempotente y
 *  tolerante al desorden, ver billing_apply_event). Aquí solo se verifica la firma y se reenvía. */
const DB_EVENTS = new Set([
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'invoice.paid', 'invoice.payment_failed', 'charge.refunded', 'charge.dispute.created', 'charge.dispute.closed',
]);

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY;
  if (!secret || !url || !serviceKey) {
    warnNotConfigured('stripeWebhook', '/api/stripe/webhook');
    return new Response('not configured', { status: 503 });
  }

  const payload = await req.text();
  if (!verifyStripeSignature(payload, req.headers.get('stripe-signature'), secret)) {
    log('warn', 'stripe_webhook_bad_signature', { route: '/api/stripe/webhook' });
    return new Response('bad signature', { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(payload) as StripeEvent;
    if (!event?.type || !event.data?.object) throw new Error('shape');
  } catch {
    return new Response('bad payload', { status: 400 });
  }
  // Launch Suite G6: un entorno solo acepta eventos de su modo (test en staging, live en producción).
  const live = process.env.STRIPE_MODE === 'live';
  if (Boolean(event.livemode) !== live) {
    log('warn', 'stripe_webhook_mode_mismatch', { type: event.type, livemode: Boolean(event.livemode) });
    return Response.json({ ignored: 'mode_mismatch' });
  }
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  if (DB_EVENTS.has(event.type)) {
    const { data, error } = await db.rpc('billing_apply_event', { p_event: event });
    if (error) {
      log('error', 'stripe_webhook_failed', { type: event.type, code: error.code });
      return new Response('db error', { status: 500 }); // Stripe reintentará; el id de evento evita duplicar.
    }
    log('info', 'stripe_webhook', { type: event.type, outcome: String(data) });
    // El reembolso de un pago único también retira el plan concedido (lógica de abajo).
    if (event.type !== 'charge.refunded') return Response.json({ outcome: data });
  }

  if (event.type === 'checkout.session.completed') {
    const s = event.data.object as { id: string; payment_status?: string; metadata?: Record<string, string>; client_reference_id?: string };
    const userId = s.metadata?.user_id ?? s.client_reference_id;
    const plan = planByCode(s.metadata?.plan_code ?? '');
    if (s.payment_status !== 'paid' || !userId || !plan || plan.cta !== 'checkout') return Response.json({ ignored: true });

    // El plan es familiar: se concede a quien paga y a los atletas que tiene vinculados y aprobados.
    const { data: links } = await db.from('parent_athlete_links').select('athlete_id').eq('parent_id', userId).eq('status', 'approved');
    const users = [userId, ...(links ?? []).map((l) => l.athlete_id as string)];
    const rows = users.map((u) => ({ user_id: u, plan_code: plan.code, source: 'stripe', reference: u === userId ? s.id : `${s.id}:${u}` }));
    const { data: inserted, error } = await db.from('entitlements').upsert(rows, { onConflict: 'source,reference', ignoreDuplicates: true }).select('user_id');
    if (error) {
      log('error', 'stripe_webhook_failed', { type: event.type, code: error.code });
      return new Response('db error', { status: 500 }); // Stripe reintentará.
    }
    // Reintento de un evento ya aplicado: nada nuevo que avisar ni auditar.
    if (!inserted?.length) return Response.json({ granted: 0, duplicate: true });
    bestEffort(await db.from('audit_logs').insert({ actor_id: null, action: 'entitlement.granted', entity: 'entitlements', details: { plan: plan.code, checkout: s.id, users: users.length } }), 'audit_logs.insert');
    bestEffort(await db.from('notifications').insert(users.map((u) => ({ user_id: u, kind: 'system', title: `Plan ${plan.name} activado`, body: 'Ya tienes acceso a todo lo incluido. Empieza en Mi plan.', link: '/app/plan' }))), 'notifications.insert');
    return Response.json({ granted: users.length });
  }

  if (event.type === 'charge.refunded') {
    const c = event.data.object as { refunded?: boolean; metadata?: Record<string, string>; payment_intent?: string };
    if (!c.refunded || !c.payment_intent) return Response.json({ ignored: true });
    // Buscamos la sesión de pago asociada para retirar el plan concedido con esa referencia.
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      warnNotConfigured('stripe', '/api/stripe/webhook');
      return new Response('stripe key missing', { status: 503 }); // Stripe reintentará cuando esté la clave.
    }
    const list = await stripeRequest<{ data?: { id: string }[] }>(`/checkout/sessions?payment_intent=${encodeURIComponent(c.payment_intent)}&limit=1`, key);
    if (!list.ok) return new Response('stripe error', { status: 502 }); // reintento de Stripe
    const sessionId = list.data.data?.[0]?.id;
    if (!sessionId) return Response.json({ ignored: true });
    must(await db.from('entitlements').update({ revoked_at: new Date().toISOString() }).eq('source', 'stripe').or(`reference.eq.${sessionId},reference.like.${sessionId}:%`), 'entitlements.update');
    bestEffort(await db.from('audit_logs').insert({ actor_id: null, action: 'entitlement.revoked', entity: 'entitlements', details: { checkout: sessionId, reason: 'refund' } }), 'audit_logs.insert');
    return Response.json({ revoked: true });
  }

  return Response.json({ ignored: true });
}
