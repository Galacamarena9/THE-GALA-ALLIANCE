import { bestEffort } from '@/lib/supabase/must';
import Anthropic from '@anthropic-ai/sdk';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { loadCatalog } from '@/lib/data/athlete';
import { DEFAULT_PREFS, handle, provider, type AiPrefs } from '@/lib/ai/orchestrator';
import { log } from '@/lib/observability/log';
import { warnNotConfigured } from '@/lib/integrations';

export const runtime = 'nodejs';

const bodySchema = z.object({
  mode: z.enum(['chat', 'search']).default('chat'),
  page: z.string().regex(/^\/[A-Za-z0-9/_-]{0,120}$/).optional(),
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(2000) }))
    .min(1)
    .max(16),
  /** Conversación guardada a la que añadir (solo si el usuario activó el historial). */
  conversationId: z.string().uuid().optional(),
});

const MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-5-5';

/**
 * Gala IA.
 * - Requiere sesión y respeta límites atómicos en base de datos (40/día, 6/minuto).
 * - Por defecto no guarda las conversaciones (minimización): solo métricas técnicas sin contenido (ai_events).
 *   Si el usuario activa el historial en sus preferencias, se guardan en ai_conversations/ai_messages (solo él las ve; 90 días).
 * - Modo "chat": orquestador con herramientas internas de solo lectura (RLS) → eventos NDJSON.
 *   Sin ANTHROPIC_API_KEY responde con datos reales de forma determinista (sin modelo).
 * - Modo "search": traduce lenguaje natural a filtros VISIBLES del escaparate.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'auth_required' }, { status: 401 });

  if (!provider.available()) warnNotConfigured('ai', '/api/gala-ia');
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  if (parsed.data.messages.at(-1)?.role !== 'user') return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  // Sin clave de Anthropic la búsqueda no puede funcionar: se avisa antes de gastar la cuota diaria del usuario.
  if (parsed.data.mode === 'search' && !process.env.ANTHROPIC_API_KEY) {
    warnNotConfigured('ai', '/api/gala-ia');
    return NextResponse.json({ error: 'La búsqueda en lenguaje natural no está activada. Usa los filtros.' }, { status: 503 });
  }

  const supabase = await createClient();
  // 16 · Interruptor de emergencia: Gala puede apagar la IA sin tumbar el resto de la plataforma.
  const { data: aiOn } = await supabase.rpc('flag_enabled', { p_key: 'gala_ai' });
  if (aiOn === false) return NextResponse.json({ error: 'Gala IA está en pausa temporalmente. El resto de la plataforma funciona con normalidad.' }, { status: 503 });
  const { data: allowed, error: quotaError } = await supabase.rpc('consume_ai_request');
  if (quotaError) {
    log('error', 'ai.quota_check_failed', { code: quotaError.code });
    return NextResponse.json({ error: 'Gala IA no está disponible ahora mismo. Inténtalo en unos minutos.' }, { status: 503 });
  }
  if (!allowed) return NextResponse.json({ error: 'Has llegado al límite de Gala IA (40 al día, 6 por minuto). Espera un momento.' }, { status: 429 });

  if (parsed.data.mode === 'search') {
    const client = new Anthropic();
    const catalog = await loadCatalog();
    const positionCodes = catalog.positions.map((p) => `${p.sport_id}:${p.name_es}=${p.id}`).join(', ');
    let response: Anthropic.Message;
    // Si el proveedor falla (clave inválida, sin saldo, caído), se dice claramente y se ofrecen los filtros: nunca un 500.
    try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: 400,
      system: `Conviertes peticiones de búsqueda de talento deportivo en filtros estructurados. Solo usa valores existentes. Posiciones disponibles (deporte:nombre=id): ${positionCodes}. Deportes: ${catalog.sports.map((s) => s.id).join(', ')}. No infieras datos sensibles (etnia, salud, religión) ni filtres por ellos.`,
      tools: [
        {
          name: 'set_filters',
          description: 'Aplica filtros al escaparate de atletas.',
          input_schema: {
            type: 'object',
            properties: {
              sport: { type: 'string', enum: catalog.sports.map((s) => s.id) },
              position: { type: 'integer', description: 'id de posición' },
              grad: { type: 'integer', minimum: 2024, maximum: 2040 },
              division: { type: 'string', enum: ['ncaa_d1', 'ncaa_d2', 'ncaa_d3', 'naia', 'njcaa'] },
              gpa: { type: 'string', enum: ['2.3', '2.5', '3.0', '3.5'] },
              video: { type: 'boolean' },
              explanation: { type: 'string', description: 'Frase corta en español explicando los filtros aplicados.' },
            },
            required: ['explanation'],
          },
        },
      ],
      tool_choice: { type: 'tool', name: 'set_filters' },
      messages: [{ role: 'user', content: parsed.data.messages.at(-1)!.content }],
    });
    } catch (e) {
      const status = typeof (e as { status?: unknown })?.status === 'number' ? (e as { status: number }).status : 0;
      log('error', 'ai.search_failed', { status });
      return NextResponse.json({ error: 'La búsqueda en lenguaje natural no responde ahora mismo. Usa los filtros.' }, { status: 503 });
    }
    const tool = response.content.find((b) => b.type === 'tool_use');
    if (!tool || tool.type !== 'tool_use') return NextResponse.json({ error: 'no_filters' }, { status: 502 });
    const f = tool.input as Record<string, unknown>;
    const params = new URLSearchParams();
    if (typeof f.sport === 'string') params.set('sport', f.sport);
    if (typeof f.position === 'number' && catalog.positions.some((p) => p.id === f.position)) params.set('position', String(f.position));
    if (typeof f.grad === 'number') params.set('grad', String(f.grad));
    if (typeof f.division === 'string') params.set('division', f.division);
    if (typeof f.gpa === 'string') params.set('gpa', f.gpa);
    if (f.video === true) params.set('video', '1');
    return NextResponse.json({ url: `/app/discover?${params.toString()}`, explanation: String(f.explanation ?? '') });
  }

  // Preferencias e historial (opcional y controlado por el usuario).
  const { data: prefRow } = await supabase.from('ai_preferences').select('save_history, language, answer_style').eq('user_id', session.userId).maybeSingle();
  const prefs: AiPrefs = prefRow ? { language: prefRow.language as AiPrefs['language'], answer_style: prefRow.answer_style as AiPrefs['answer_style'] } : DEFAULT_PREFS;
  const question = parsed.data.messages.at(-1)!.content;
  let conversationId: string | null = null;
  if (prefRow?.save_history) {
    if (parsed.data.conversationId) {
      const { data: own } = await supabase.from('ai_conversations').select('id').eq('id', parsed.data.conversationId).maybeSingle();
      conversationId = own?.id ?? null;
    }
    if (!conversationId) {
      const { data: created } = await supabase.from('ai_conversations').insert({ user_id: session.userId, title: question.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Conversación' }).select('id').single();
      conversationId = created?.id ?? null;
    }
    if (conversationId) bestEffort(await supabase.from('ai_messages').insert({ conversation_id: conversationId, user_id: session.userId, role: 'user', content: question.slice(0, 8000) }), 'ai_messages.insert');
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
      let meta: { requestId: string; intent: string; mode: string; model?: string } | null = null;
      let answer = '';
      if (conversationId) send({ type: 'conversation', id: conversationId });
      try {
        for await (const ev of handle(session, parsed.data.messages, parsed.data.page, prefs)) {
          if (ev.type === 'meta') meta = ev;
          if (ev.type === 'text') answer += ev.delta;
          send(ev);
          if (ev.type === 'done' && conversationId && answer.trim()) {
            bestEffort(await supabase.from('ai_messages').insert({ conversation_id: conversationId, user_id: session.userId, role: 'assistant', content: answer.slice(0, 8000) }), 'ai_messages.insert');
          }
          if (ev.type === 'done' && meta) {
            bestEffort(await supabase.rpc('log_ai_event', {
              p_id: meta.requestId, p_intent: meta.intent, p_mode: meta.mode, p_outcome: ev.usage.outcome,
              p_provider: meta.mode === 'model' ? provider.name : null, p_model: meta.mode === 'model' ? meta.model ?? provider.model : null,
              p_input: ev.usage.input, p_output: ev.usage.output, p_tools: ev.usage.tools, p_latency: ev.usage.latencyMs, p_page: parsed.data.page ?? null,
            }), 'rpc.log_ai_event');
          }
        }
      } catch {
        send({ type: 'error', message: 'Se ha interrumpido la respuesta. Inténtalo de nuevo.' });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
}
