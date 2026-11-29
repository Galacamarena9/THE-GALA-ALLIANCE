# CHANGELOG · agente fundador USA

> Registro de ciclos del método `gala-usa-autonomous-founder`. Cada entrada: evidencia, cambios, pruebas **realmente
> ejecutadas**, métricas y siguiente gate. No se declara ejecución que no ocurrió.

## [Ciclo 0] 2026-11-24 · Línea base documental (solo lectura)

### Hecho
- Lectura de la skill (`SKILL.md`, `references/*.md`, `references/001_core_schema.sql`).
- Inspección de solo lectura del repo en el commit `b01dff9`: `README.md`, `docs/` (estrategia, negocio, analítica,
  Gala IA, agentes, representación, NCAA-1, facturación, despliegue, auditoría de arquitectura), nombres de las 85
  migraciones y SQL relevante (agency core, 12A/12B, pricing v2/v3, autoridad de mensajes, discovery del agente,
  billing, gala_ai), `src/lib/domain/` (agent-home, us-readiness, csv-import), `src/content/plans.ts`,
  `src/lib/events.ts`, `src/app/actions/{marketplace,billing}.ts`, `src/lib/ai/tools.ts`.
- Creación de los 11 documentos de `/docs/agent-usa/` **fuera del repo**, en `/tmp/agent-usa-docs/` (el repo lo edita
  otro agente; no se ha escrito nada dentro).

### No hecho (y por qué)
- **No** se ejecutaron lint, typecheck, unitarias, RLS, Playwright, accesibilidad, escaneo de secretos/dependencias ni
  build: instrucción de solo lectura y edición concurrente. Los recuentos de pruebas citados vienen de los docs del repo.
- **No** se crearon ramas, migraciones ni PR.
- **No** hubo entrevistas con clientes: toda la evidencia de cliente es hipótesis (desk research / role-play).

### Contexto de PR recientes incorporados (de `git log`)
| PR | Cambio | Efecto en estos documentos |
|---|---|---|
| #104 | «Acompañamiento» + atestación de tarifas | P3 del ledger; propuesta P-03 |
| #105 | Stripe Checkout listo para cobrar | Gate: claves live + Tax |
| #106 | Demo coherente | Confianza en la venta (H6) |
| #107 | «Listo para EE. UU.» 6 hitos | P5 resuelto en v1 |
| #108 | Precios v3 de agencias | `BUSINESS_MODEL.md`; inconsistencias I1–I5 |

### Hallazgos clave
1. La agencia no puede importar su cartera: `guard_recruiting_case()` exige representación activa (E1 en curso por otro agente).
2. Outreach a coaches sin envío ni seguimiento; `recruiting_case_activities` es manual.
3. Las acciones de procesos de agencia no emiten ningún evento; `subscription_started` y `passport_completed` reservados sin emitir.
4. Atestación de tarifas solo en `product_events.props`.
5. Catálogo cobra precio fundador sin cupo; `agent_scale` 249 € vs «desde 449 €»; `free_until` sigue activo.
6. Gala IA sin herramientas para el rol agente; `ai_events` sin versión de prompt ni IDs fuente.
7. Conflicto de foco de deportes (D-03 vs D-04) y de hosting (D-07).

### Métricas
Ninguna medida en este ciclo (sin acceso a datos de producción/staging).

### Siguiente acción y gate pendiente
- Siguiente acción: ciclo 1 de `ROADMAP.md` (E1), coordinado con el agente que ya lo construye.
- Gates de Gala: Stripe live + Tax; Supabase Pro producción; dominio + Resend; entidad/NIF + términos B2B + DPA;
  abogado NCAA en EE. UU.; decisión de hosting (D-07).

---

## [Ciclo 2] 2026-11-24 · Escribir a coaches y saber quién responde
Evidencia de cliente: ninguna entrevista real todavía (hipótesis del `PROBLEM_LEDGER.md`, problema nº 2).
Problema atacado y predicción: el agente no tiene dónde escribir al coach ni saber si abrió el perfil. Métrica: tasa de respuesta por proceso contactado y procesos `contacted → response_received` por agencia/semana. Primero línea base; sin objetivo inventado.
Cambios: rama `feat/coach-outreach`; migración `20261216000100_coach_outreach.sql` (tabla `case_outreach` sin escrituras directas; RPC `case_outreach_create/mark/list`; `guard_recruiting_link` admite la RPC; eventos `coach_outreach_sent`, `coach_reply_logged`; ROLLBACK en cabecera). Plantilla en inglés (`coach-outreach.ts`), panel «Escribir al coach» en cada proceso, aviso NCAA orientativo, «Necesita atención» a los 10 días sin respuesta.
Pruebas: unit 264/264; RLS 436/436 (C2-1…C2-4: otra agencia, atleta, escritura directa, sin permiso, sin aprobar, representación terminada); e2e completo + `coach-outreach.spec.ts` con axe; build OK.
Seguridad y menores: el email guarda el marcador, no el enlace; menores con nombre e inicial; tope de 100 emails/día por agencia; baja en cada email.
Riesgos abiertos: envío por Resend con dominio propio (D-06); DPA de la agencia para contactos de coaches; revisión legal NCAA.

## [Ciclo 3] 2026-11-24 · Declaración de tarifas auditable + cupo fundador + medición de suscripciones
Evidencia de cliente: ninguna entrevista real todavía (riesgo regulatorio y de cobro, no de demanda).
Problema atacado y predicción: la atestación solo vivía en `product_events` y el precio fundador se cobraba a todas. Métrica: % de propuestas con declaración (objetivo técnico 100 % de las nuevas) y suscripciones iniciadas por semana (línea base).
Cambios: rama `feat/fee-attestation-founder-cap`; migración `20261217000100_fee_attestation_founder_cap.sql` (tabla `representation_fee_attestations` append-only, `representation_attest_fees`, `fee_statement`; catálogo v4 79/199 € y v3 fundador oculto; `agency_founder_status`, `checkout_plan`; `billing_apply_event` respeta `metadata.plan_version` y emite `subscription_started`; ROLLBACK en cabecera). Propuesta del atleta y de la familia muestran la declaración con fecha y versión; facturación y /precios muestran «quedan X de 15 plazas»; texto antiguo de /precios («gratis hasta 31-mar-2027, 50 %») corregido.
Pruebas: unit 266/266; RLS 438/438 (C3-1, C3-2); e2e 370 OK + `founder-pricing.spec.ts`; build OK.
Riesgos abiertos: representaciones anteriores sin declaración (se muestran con aviso «pídesela»); claves Stripe live y `free_until` (gate de Gala); validación legal NCAA del texto.

## [QA agente] 2026-11-26 · Prueba visible, contratar sin callejones, mensajes y bandeja que dicen a quién contestar
Origen: QA de la vista del agente (`/tmp/qa/agente.md`, hallazgos 1-8, 10, 11 y 20). GALA MONSTER OS: 05 Engineering, revisa 06 QA. Riesgo L3 (fuera de producción); migración aditiva.
Cambios (rama `fix/agente-flujos`):
- Prueba y cupo: aviso en Hoy y en Mis atletas con días que quedan y atletas usados/límite, urgente con ≤ 5 días, rojo sin plan y con plan contratado solo al acercarse al límite (`planBanner`, `PlanBanner`). Acceso directo a Facturación.
- Checkout: Stripe ya no regala otros 30 días. La prueba enviada es la que queda de la app; 0 si terminó o si la agencia ya tuvo suscripción (`checkoutTrialDays`, con prueba unitaria). Botón «Contratar» con «sin cargo hasta que acabe tu prueba» solo cuando es verdad.
- Sin claves de Stripe: «Solicitar alta» registra la solicitud con el flujo existente (`requestPlan` → `service_requests`, evento `plan_requested`); `requestPlan` acepta ahora los planes de agencia.
- Ficha 360: «Mensaje» abre la conversación de la agencia o, si no existe, `/app/inbox/nuevo` para escribir el primer mensaje (`openAgencyThread`; con menores la base de datos lo manda a la familia). Ya no lleva al perfil público, y sin permiso `messages.participate` no se ofrece.
- Bandeja: cada hilo muestra al atleta (y «su familia» si es menor), extracto del último mensaje y de quién es, no leídos y «Te toca responder»; primero lo que espera respuesta. Migración `20261223000500_contact_thread_reads.sql` (marca de lectura propia, solo vía `contact_mark_read`, sin escritura directa; ROLLBACK en cabecera).
- Cartera vacía: Hoy y Mis atletas proponen primero «Importar mi cartera (Excel/CSV)» (ancla `#importar`); «Buscar talento» queda secundario. El texto de importación ya no promete un envío que no existe: «te damos un enlace por atleta para que se lo envíes».
- Misma siguiente acción en Hoy y Mis atletas (`nextStepFor`; una oferta que caduca manda). Contadores de Hoy «Ofertas» y «Necesitan atención» filtran Mis atletas; «Revisar oferta» abre la pestaña de oportunidades.
- Tablero: botones accesibles «fase anterior / siguiente» en cada tarjeta (`moveCase`, que ya no falla en silencio).
- Fuentes oficiales según el deporte: FIBA, EuroLeague y federación de baloncesto solo para baloncesto.
Pruebas: unit 306/306; RLS 455/455 (nueva: marcas de lectura); tsc OK; build OK.
Pendiente de Gala (L5): claves Stripe live; si quiere envío real de invitaciones por email (Resend) y que reclamar la invitación acepte la representación.

## [Embudo de lanzamiento] 2026-11-29 · Lista de espera de agencias con doble opt-in, guía en 5 fases y baja de un clic

### Hecho
- Formulario público en `/lista-de-espera` y en `/para/agentes` (nombre, email, agencia, país, nº aproximado de atletas, deportes del
  piloto). Casilla de consentimiento no premarcada con enlace a privacidad; honeypot + límite por hash de IP (nunca la IP en claro).
- Migración `20261229000100_waitlist_leads.sql`: `waitlist_leads`, `waitlist_tokens`, `waitlist_attempts` (RLS deny-by-default, grants
  explícitos), funciones SECURITY DEFINER (alta, emisión de tokens solo servidor/admin, confirmación 48 h de un solo uso, guía, baja),
  eventos `lead_created`/`lead_confirmed` sin PII y retención en `run_retention()`.
- Correo de confirmación por Resend con `List-Unsubscribe` de un clic; sin clave, el lead queda pendiente y el panel lo marca.
- Guía `/guia-agencias` (imprimible) solo con contenido del repo; ventana NCAA marcada «pendiente de revisar».
- Panel `/app/admin/lista-de-espera` (MFA): contadores, CSV de confirmados y reenvío.

### Pruebas ejecutadas
- Unitarias (incluye `waitlist.test.ts`), RLS (WL-1…WL-5), `tsc`, `next build`, e2e `embudo.spec.ts` + specs relacionados.

### Decisiones L5 de Gala
- Dominio de envío verificado en Resend (`EMAIL_FROM`), texto legal final y plazos de retención.

## [QA web · mensaje] 2026-11-27 · Marketing honesto, una propuesta por audiencia y un solo vocabulario de fases

### Hecho
- **Afirmaciones sin respaldo fuera** (QA web #10/#14/#15): /inversores sin «Opera sola… coste marginal tiende a cero»,
  sin «Un LinkedIn del deporte», sin «Pagos automáticos integrados» ni «Ingresos desde el primer día con Stripe»
  (el cobro online depende de los textos legales), sin «efecto red» ni «IA sin coste humano». La automatización que se
  cita es la que existe en `20261113000800_autonomous_operations.sql`. La cifra NCAA de la portada enlaza a su fuente.
- **Agencias = cliente**: /inversores y /para/familias ya no culpan a «agencias que cobran miles de euros»; la tesis es
  «el sistema de trabajo de las agencias que llevan talento europeo a la NCAA» y el modelo dice «La agencia paga».
- **Una página y un CTA por audiencia** (`src/content/audiences.ts`): /para/agentes, atletas, familias, **clubes** (nueva),
  universidades, coaches y marcas, cada una con su alta con rol, su línea de precio y su CTA en el pie. Cabecera, pie,
  menú móvil y sitemap usan esa lista (agencias primero). Portada: el botón destacado del hero es «Soy agencia».
- **Demo y fixtures**: solo deportes del piloto (baloncesto, fútbol, tenis); Sofía Martín pasa de voleibol a fútbol.
- **Fases**: canónico `CASE_PHASES` en `src/lib/domain/agency-cases.ts` (5 fases visibles); los 13 valores de
  `CASE_STAGES` son «pasos» internos. `PIPELINE_BUCKETS` reutiliza `CASE_PHASES`. Precios, tablero, ficha 360, ficha del
  proceso, formulario (pasos agrupados por fase) y vista del atleta dicen lo mismo. Sin cambios de BD.
- **SEO**: `publicMeta()` (`src/lib/seo/page-meta.ts`) da title, description, canonical y og/twitter únicos con imagen y
  alt a todas las páginas públicas; 404 con su título.
- e2e nuevo `e2e/web-mensaje.spec.ts`; smoke incluye /para/clubes y /demo/agente.

## [Diseño «Estadio» en todas las pantallas] 2026-11-27 · Bandas verdes con foto, fichas de cifras y tablas claras

### Hecho
- **Acceso** (/login, /signup, /forgot-password): en escritorio, panel «Estadio» con foto propia, titular de marca y chips; en móvil, igual que antes.
- **Webs públicas**: /para/*, /precios, /oportunidades, /guia y /calculadora abren con la banda verde con foto (`PageHeader`).
- **Passport y ficha pública**: sin negros fijos (#0a0a0c, #121216): tiles con tokens (`bg-surface`, `text-night`), cabecera con foto de estadio y la cifra principal destacada en flúor. `.passport` pasa a degradado verde (tarjeta del command center).
- **Ficha 360**: cabecera en banda «Estadio» (`.stadium-open` para no recortar el menú «Más»).
- **Fichas de cifras** (`.stat-tile`, `.is-hero`): uso del plan, difusión y trials (confirmados en verde con número flúor).
- **Tablas**: clase `.data-table` (cabecera verde suave en mayúsculas) en las tablas de la app y la calculadora.
- **Estados vacíos**: `EmptyState` con franja de foto propia y acción clara (afecta a todas las pantallas que lo usan).
- **Bandeja/conversación**, **coste real**, **bienvenida de familia**, **alta (onboarding)**, **respuesta a la difusión** y **protección de menores** con bandas y tarjetas sin borde.
- Sin migraciones ni cambios de lógica; solo fotos de `/public/media`. Comparativa: `/tmp/qa/diseno/comparativa.html`.

## [QA web-admin] 2026-11-26 · Menú móvil, MFA en todo el admin, dominio de organizaciones y camino de compra de agencias

### Hecho
- **Menú móvil público**: el panel se pinta con un portal en `<body>` (dentro de la cabecera con `backdrop-filter`
  medía 49 px). Verificado con Playwright a 390 px en /precios, /para/agentes, /guia, /legal/terminos, /herramientas
  y la portada tras scroll: panel de 390×780 px, los 14 enlaces visibles, cierra con Escape.
- **MFA admin**: guarda única `requireAdmin()` (`src/lib/admin-guard.ts`: rol admin + aal2) en `app/app/admin/layout.tsx`,
  en cada página de /app/admin/* y en todas las server actions de admin (admin, admin-ops, safety, outreach, guardian,
  showcase, growth, universities, autonomy). Tras el reto MFA se vuelve a la pantalla de origen.
- **Dominio al verificar organizaciones**: `emailDomainMatchesWebsite` (mismo host o subdominio con punto; test
  unitario). Si no coincide, «Verificar» exige marcar la confirmación y el servidor lo vuelve a comprobar.
- **DSA**: cerrar una denuncia exige motivo ≥ 10; «Actuar» exige medida y la registra con `moderation_act`.
  Borrar organización (doble aprobación) muestra nombre, tipo, miembros, oportunidades y quién lo pidió, y pide escribir
  el nombre. Las acciones de admin que fallan vuelven con `?aviso=`.
- **/precios**: agencias primero; «Probar 30 días gratis» → `/signup?role=agent&plan=<plan>`; «Solicitar plaza» → alta
  con plan y vuelta a /precios para enviar la solicitud (y mailto a la fundadora si `NEXT_PUBLIC_INVESTOR_EMAIL` existe).
  Pie de /para/agentes y /demo/agente con CTA de agencia.
- **/test-opciones** con `OptionsQuiz`; `id="main-content"` en todas las páginas públicas; demo del agente `inert`;
  `<html lang>` sigue al idioma en las pantallas traducidas.

### Pruebas ejecutadas
- Unitarias 301/301 · RLS 454/454 (BD propia) · `tsc` sin errores · `next build` OK · Playwright 390 px (arriba).

## [QA trials/familia] 2026-11-26 · Candidatura a trials, «Invitar a prueba» y encaje capado por el coste

### Hecho
- **Trials «primero candidatura» (crítica, QA atleta #2):** el atleta ya puede presentar la candidatura desde la ficha
  del trial (`TrialApplyForm` + action `applyToTrial`, inserta en `applications` con la RLS existente). Si es menor, se
  le avisa de que la familia aprobará la participación; el club la ve y la acepta en «Candidaturas» y
  `application_org_decide` crea la inscripción (pendiente de la familia si es menor). Estados «en revisión / no
  continúa / retirada» visibles para el atleta. Corregido el estado familiar de la candidatura (`granted`, no `approved`).
- **«Invitar a prueba» (QA club #8):** botón en `/athletes/[id]` y en la ficha de candidato para staff de **clubes y
  academias verificados** (selector de trials publicados + mensaje opcional), conectado a `inviteToTrial`. No se ofrece
  a universidades/colleges (y la action lo rechaza); la función SQL `trial_org_invite` no se toca.
- **Encaje y coste (QA familia #5, #6, #9):** una dimensión al 0 % es «no encaja» (no «parcial»); coste por encima del
  presupuesto capa la etiqueta (rules-1.1: como mucho «Exigente» + badge «Fuera de vuestro presupuesto»; Gala Match:
  como mucho «Encaje parcial», «Buen encaje» si está a ≤ 25 %). La comparación de costes de la familia pasa a tarjetas
  en móvil (< 640 px) y sus textos usan `tx()`.

### Pruebas ejecutadas
- `npm run -s test:unit` (nuevo `trial-participation.test.ts`, 12 pruebas) · `npm run -s test:rls` (455 OK, nueva
  prueba del flujo de candidatura) · `npx tsc --noEmit -p .` · `next build --webpack`.

## [QA coach-club] 2026-11-26 · Ventana de contacto NCAA en todo contacto de una universidad
Origen: QA coach-club, hallazgos #1 (crítica), #2, #3, #4, #7 y #13. GALA MONSTER OS: 05 Engineering, revisa 06 QA. Riesgo L3, fuera de producción.
Cambios:
- `20261223000200_ncaa_window_everywhere.sql`: función interna `ncaa_contact_closed(org, atleta)` (sin acceso para anon/authenticated); la usan `guard_contact_request`, `guard_info_request` (antes no comprobaba la ventana) y `trial_org_invite` (antes tampoco). Universidad/college sin división → regla D-I (conservadora). ROLLBACK en cabecera.
- Onboarding: la división es obligatoria para universidad/college (select `required`, validación en la action, textos ES/EN).
- «Hoy» (/app): universidad y coach van directos a /app/recruit; los enlaces al escaparate apuntan a /app/recruit/discover.
- Ficha de candidato: badge «Contacto disponible / Contacto desde <fecha>» y formularios de contacto e información sustituidos por un aviso con la ventana cerrada.
- Nueva oportunidad: una universidad/college no ve ni puede crear «Prueba» (tryout). NO COMPROBADO normativamente: revisar con el abogado NCAA.
Pruebas: RLS 458/458 (4 nuevas); unit 300/300; tsc OK; build (webpack) OK.
Pendiente de Gala / compliance: validar con el abogado NCAA la regla tryout y la decisión «división null → D-I»; atletas sin `graduation_year` no se bloquean; faltan excepciones por deporte (football, hockey…).

## [QA menores] 2026-11-26 · Un menor no se desvincula de su tutor, no paga y no es visible sin familia

### Hecho (migración `20261223000100_minor_guardian_protection.sql`)
- CRÍTICA: trigger `guard_minor_guardian_change`: un atleta menor no puede revocar ni pausar a un tutor adulto con vínculo
  activo (también por `family_link_restrict`). Error `guardian_change_requires_guardian`. El tutor puede renunciar,
  el adulto decide, soporte (admin) puede pausar; reanudar sigue permitido. UI: sin «Pausar/Desvincular» para menores,
  con enlace a soporte; pausar (adultos) pide confirmación.
- ALTA: `startCheckout` y `requestPlan` rechazan a atletas menores; `/precios`, `PlanUnlocks` y `/app/plan` muestran
  «Pídeselo a tu familia» (→ `/app/settings#familia`).
- ALTA: `can_view_athlete`: menor sin `minor_has_active_family` → invisible para reclutadores verificados.
- Presupuesto: el tutor activo de un menor con permiso de presupuesto lo fija sin «editar perfil»
  (`guardian_sets_family_budget`); la lectura no cambia (nunca clubes ni agentes).

### Pruebas ejecutadas
- RLS 462/462 · unitarias 302/302 (nueva `minor-guard.test.ts`) · `tsc --noEmit` sin errores.

### Pendiente / decisión de Gala (L5)
- Edad mínima de alta (13) y consentimiento parental por país (RGPD art. 8): sin cambios.

## [i18n completo] 2026-11-29 · Coach, universidad y web pública en inglés sin mezclas

- Inicio de la app, publicar oportunidad, portal de club, escaparate antiguo, TrialPanel/TrialsBoard, ficha pública del atleta (Passport), formularios de contacto («Solicitar contacto»), denuncia, búsqueda guardada y Gala IA, en inglés con `tx()`/`getT()`.
- Páginas públicas en inglés con selector: /oportunidades, /oportunidades/[id], /organizaciones/[id], /para/*, /guia (capítulos con versión inglesa en `src/content/guide-en.ts`), /herramientas, /calculadora, /seguridad, /test-opciones.
- Avisos de las Server Actions de contacto, recruiting, oportunidades y trials (incluido el NCAA) en el idioma de quien actúa (`src/lib/i18n/action-text.ts`); `ActionForm` traduce también en cliente.
- Unidades: altura en pies/pulgadas (tarjetas, ficha, candidatos, Discover, listas), libras, dólares `$18,000`, fechas e importes de trials en formato inglés.
- Prueba `src/lib/i18n/i18n-coverage.test.ts` (tx, constantes de pantalla, avisos de acciones, etiquetas de dominio, unidades y guía) y e2e `e2e/i18n-english.spec.ts` (sin castellano visible a 1440/390).
## [QA familia] 2026-11-27 · Avisos del vínculo, conversaciones en pausa, «Esto me incomoda», coste real en euros y a 4 años, informe propio

### Hecho
- **Avisos del vínculo familiar** (migración `20261227000200_family_trust_notices.sql`, trigger `family_link_notify_change`):
  aviso in-app (`public.notify`, categoría esencial) cuando el tutor renuncia, soporte pausa/retira, el atleta adulto
  pausa/retira, se reanuda o el atleta confirma tras cumplir 18. Tarea diaria `family_notify_lapsed_access` (pg_cron,
  idempotente) cuando la revisión de los 18 vence sin respuesta. Nunca se avisa a quien actúa.
- **Conversaciones congeladas**: un menor sin tutor adulto activo no recibe ni envía mensajes nuevos con organizaciones
  (trigger `guard_contact_frozen` con error `conversation_frozen_no_guardian` + condición en la policy `cmsg_insert`).
  `contact_thread_frozen()` solo responde a participantes. Aviso a la organización (sin datos de la familia) al pausar y
  al reanudar. La conversación explica el motivo a cada lado.
- **«Esto me incomoda»** en las conversaciones del atleta menor (`contact_flag_discomfort`): denuncia `child_safety`
  (prioridad 0 en la cola de moderación) y aviso a sus tutores activos; una sola vez mientras siga abierta; no desvincula.
- **Coste real**: seguro médico y viajes son esenciales (vacío = «Sin dato»; sin ellos, «coste mínimo conocido» con todo lo
  que falta), total a 4 años y euros con el tipo de cambio que indica la familia (`family_cost_settings`: tipo, fecha y
  fuente; sin valor por defecto → solo USD con aviso). Presupuesto y tipo siguen invisibles para clubes/agentes/universidades.
- **/print/informe-familia** para tutor activo y atleta (sin agente): aprobaciones pendientes, plazos, ofertas, coste real,
  quién tiene acceso a documentos y quién contacta, según sus permisos (RLS). Sin presupuesto.
- **Un solo nombre** para el % de perfil: «Passport listo» (`READINESS_LABEL`), en %, en todas las pantallas del atleta y la familia.

### Pruebas ejecutadas
- RLS 475/475 (7 nuevas FT-1…FT-7), unit 334/334, tsc, next build, e2e family + smoke (239 + 20 + 9 OK).

## [QA coach-club] 2026-11-27 · Encontrar talento rápido: buscador pro, búsquedas guardadas, comparar con valores, un solo buscador y listas, organización pública
Origen: QA coach NCAA / club europeo (`/tmp/qa/coach-club.md`, hallazgos 7, 9, 11, 12, 14 y 15). GALA MONSTER OS: 05 Engineering, revisa 06 QA. Riesgo L3 (fuera de producción); migración aditiva `20261227000100_coach_discover_pro.sql` (ROLLBACK en cabecera).
Cambios (rama `feat/coach-club-pro`):
- Discover (`/app/recruit/discover`): filtros de GPA mínimo (estimado 4.0), nivel de inglés (B1…C2), test de inglés, división objetivo, incorporación (Fall/Spring), «abierto a ofertas como las vuestras» y «contacto NCAA ya abierto»; orden por encaje (con necesidad), promoción o actividad reciente. Promoción −3…+5 (graduados europeos de 19-20). Badge «Contacto disponible / desde <fecha>» en cada tarjeta. Todo en `discover_athlete_ids` (security definer, lista cerrada, cada filtro solo sobre atletas que permiten filtrar ese bloque con `athlete_field_allows`; menores no filtrables por nota; nunca presupuesto familiar). El orden por encaje replica `needFit` en SQL con los permisos de «match».
- Búsquedas guardadas: la tabla `org_saved_searches` (ya existía, RLS deny-by-default por organización) acepta las claves nuevas; «Guardar esta búsqueda» (privada o de staff) y tarjeta «Búsquedas guardadas» en Hoy del recruiting para relanzarlas. Sin emails.
- Comparar: valores reales lado a lado (posición, promoción, altura, país, nivel, nota original + GPA est., inglés con test y nivel, ▶ highlight, estadísticas con ✓ de club, verificación), respetando `allow_compare`; `?org` respetado; tabla en escritorio y tarjetas en móvil.
- Un solo buscador y un solo sistema de listas: para miembros de universidad/college/club/academia, `/app/discover` → `/app/recruit/discover` y `/app/lists` → `/app/recruit/shortlists` (agentes y marcas siguen igual). La ficha pública guarda en las shortlists del equipo. Las listas personales no se borran: se pueden copiar a una shortlist. «Listas personales» sale del menú de la organización.
- `/organizaciones/[id]`: estilo Estadio (PageHeader) con tipo, división, conferencia, deportes, ubicación, descripción, apoyo internacional, oportunidades, verificación y CTA de staff, en ES/EN. Arreglo: la página daba 404 siempre porque pedía `org_status`, que anon no puede leer desde la fase 8; ahora usa `organization_is_public(id)`.
- Actividad del panel: «Marta añadió una nota sobre Lucía» (quién y qué atleta).
Pruebas: unit 335/335 (nuevo `recruit-search.test.ts`); RLS 474/474 (nuevas CC-1…CC-6); tsc OK; build OK; e2e `coach-club.spec.ts` 10/10 + navigation/smoke/discovery/phase4/phase9 299 OK.
Pendiente de Gala (L5): emails/alertas de búsquedas guardadas; si «abierto a ofertas» debe usar también el estado «comprometido» del atleta (hoy no se expone a organizaciones).

## [Fase 8 auditoría] 2026-11-25 · Mínimo privilegio y pulido
Origen: auditoría integral (hallazgos S7, U5–U8). GALA MONSTER OS: 05 Engineering, 06 QA, 03 Design consultado. Riesgo L4 (privilegios) en staging.
Cambios:
- S7: `20261222000100_phase8_least_privilege.sql` retira los privilegios por defecto de Supabase sobre el esquema public y vuelve a conceder solo lo que piden las migraciones; los objetos futuros no heredan nada. `supabase_stub.sql` replica los privilegios por defecto, así que las pruebas ven lo mismo que Supabase. Prueba MP-1.
- Bug encontrado al cruzar privilegios: la ficha de un proceso llamaba a `is_minor` (cerrada desde 11D) y nunca sabía si el atleta era menor; ahora usa `viewer_is_minor`.
- U6: coach y universidad tienen Mensajes en primer nivel (también en la barra móvil); «Mis listas» pasa dentro de «Buscar atletas». «Más» deja de repetir lo que ya está en el menú de usuario (privacidad, planes, invitar).
- U7: en el inicio del agente solo es dorado el botón de lo más urgente.
- U8: la tabla de atletas y el tablero de procesos no desbordan a 1024 px; el tablero desplazable se puede usar con teclado; los enlaces del pie miden al menos 24 px de alto.
- U5: verificado sin cambios (el destino se llama «Mi perfil» en navegación y menú; «Passport» es el contenido).
Pruebas: RLS 454/454 con privilegios por defecto de Supabase; unit 298/298; e2e 406 OK; build OK.
Pendiente de Gala: foto de la fundadora en mejor resolución (U7).

## [Fase 7 auditoría] 2026-11-25 · Errores dentro de la app, «sin acceso» y formatos únicos
Origen: auditoría integral (hallazgos U4 y U3). Riesgo L2. Sin cambios de base de datos.
Cambios:
- U4: `app/app/error.tsx` y `app/app/not-found.tsx`: un fallo o un 404 dentro de la app ya no saca al usuario de su barra lateral. Nueva página `/app/sin-acceso`: entrar en una sección de otro tipo de cuenta lo explica en vez de devolver al inicio en silencio (`requireSession`). En castellano e inglés.
- U3: `src/lib/i18n/format.ts` (`formatHeight`, `formatUsd`, `formatInt`): altura «1,98 m» (inglés «6′6″ (198 cm)») y dólares «18.000 US$» / «$18,000» en Passport, tarjetas, Discover, listas, comparador, vista rápida, CV, ficha /r/…, cartera, familia, Match y universidades.
Pruebas: unit 298/298 (`format.test.ts`); e2e 406 OK; build OK.

## [Fase 6 auditoría] 2026-11-25 · Privacidad fina
Origen: auditoría integral (hallazgos S4, S5, S8, S9, S10 y S11). GALA MONSTER OS: 05 Engineering responsable, 06 QA, Legal & Privacy consultado. Riesgo L4 en staging.
Cambios:
- S4: altura, peso, equipo, liga, objetivos y vídeo destacado ya no se pueden leer de `athlete_profiles` saltándose su bloque; salen por `athlete_block_fields()` / `athlete_block_fields_many()`. `athlete_directory` y la exportación RGPD usan la misma vía.
- S8: `has_contact_data()` detecta emails con «arroba»/«(at)», teléfonos con cifras separadas y más redes; lo usan los mensajes y las novedades de menores. Las listas de años no cuentan como teléfono.
- S9: la ficha /r/… de un menor ya no enseña GPA, inglés ni SAT.
- S5: darse de baja borra también las fotos del Passport y las evidencias de verificación.
- S10: se pueden reproducir vídeos de YouTube (sin cookies) y Vimeo dentro del Passport. `unsafe-inline` sigue (riesgo aceptado, D-26).
- S11: la política de menores explica que una agencia solo ve a un menor si la familia aprueba la representación.
Pruebas: RLS 453/453 (F6-1…F6-3); unit 295/295; e2e 406 OK; build OK.

## [Fase 5 auditoría] 2026-11-25 · Solo un tutor verificado decide por un menor
Origen: riesgo residual de la fase 1 (un adulto falso podía actuar como tutor). Coordinado con GALA MONSTER OS (05 Engineering responsable, 06 QA, Legal & Privacy de la Launch Suite consultado). Riesgo L4 en staging; la verificación con proveedor de identidad es L5 (Gala).
Cambios:
- Migración `20261220000100_phase5_guardian_verification.sql`: declaración del tutor (append-only, versionada), comprobaciones automáticas sin exponer edades, `guardian_decision_ok`, `is_guardian_of` endurecido, triggers en `consents` (consentimiento dado por un tutor) y `contact_requests` (aprobar contacto), cola y decisión de administración con motivo y auditoría, flag `guardian_auto_verify` apagado, evento `guardian_attested`. ROLLBACK en la cabecera.
- Familia: tarjeta «Confirma que eres su tutor legal» con la declaración; mensajes claros si una aprobación se frena. Trust & Safety: cola «Tutores por verificar».
- Exportación RGPD y ERD incluyen `guardian_attestations`.
Pruebas: RLS 450/450 (P5-1…P5-5); unit 293/293; e2e 406 OK con `guardian-verification.spec.ts`; build OK.

## [Fase 4c auditoría] 2026-11-25 · Portada, precios, alta y login en inglés
Origen: auditoría integral con el Agente Maestro PRO (hallazgo U2).
Cambios:
- Portada (titulares, FAQ, JSON-LD con `inLanguage`), /precios (planes, notas y plazas de precio fundador), /signup y /login (incluidos los mensajes de error) en inglés. Selector ES/EN en la cabecera pública de esas páginas, en el alta y en el login.
- El selector anuncia el idioma completo a los lectores de pantalla («ES · Castellano», WCAG 2.5.3).
Pruebas: unit 288/288 (paridad de portada, planes y tipos de cuenta); e2e 399 OK con portada, precios, alta y login en inglés y el selector; accesibilidad sin fallos graves; build OK.

## [Fase 4b auditoría] 2026-11-25 · Recruiting en inglés
Origen: auditoría integral con el Agente Maestro PRO (hallazgo U2).
Cambios:
- Traductor `tx()` (servidor: `getT()`; cliente: `useT()` con `I18nProvider` en la app) y diccionario `en.ts` con unos 435 textos y 16 patrones.
- En inglés: Hoy, Descubrir (filtros, encaje, vista rápida), listas y su detalle, procesos y ficha del candidato, necesidades, tareas, comparar, trials y la cabecera del portal. También los títulos de página, los deportes, las posiciones, las estadísticas y las fechas.
- Vista previa `/preview/recruit-shell`.
Pruebas: unit 287/287 (`recruit-parity.test.ts`: cada texto marcado tiene traducción; acciones del coach con cifras); e2e 392 OK; build OK.

## [Fase 4a auditoría] 2026-11-25 · El aviso de cookies no tapa nada y el coach entra en inglés
Origen: auditoría integral con el Agente Maestro PRO (hallazgos U1 y U2).
Cambios:
- U1: el aviso de cookies reserva su altura (`--cookie-banner-space`), queda encima de la barra inferior de la app y es más compacto en móvil.
- U2: `src/lib/i18n` (`pickLocale`, `getLocale`, cookie `tga_lang`) y `LanguageSwitcher` (en el alta y en el menú de usuario).
- U2: en inglés quedan el aviso de cookies (también en la ficha `/r/…`), el alta (textos y errores), la navegación de coach/universidad y el menú de usuario. Pedir acceso desde la ficha deja la sesión en inglés.
- La política de cookies recoge `tga_lang`.
Pruebas: unit 283/283 (paridad de traducciones); e2e 388 OK con `phase4-cookies-english.spec.ts`, en escritorio y móvil; build OK.

## [Fase 3 auditoría] 2026-11-24 · Ninguna escritura falla en silencio
Origen: auditoría integral con el Agente Maestro PRO (hallazgo H3).
Cambios:
- `must()` / `bestEffort()` en `src/lib/supabase/must.ts`; 139 escrituras en 34 ficheros (acciones, webhook de Stripe y Gala IA) pasan por uno de los dos.
- `writes-checked.test.ts` recorre el código del servidor y falla si aparece una escritura sin comprobar.
- La pantalla de error avisa de que lo que se estaba guardando no se ha guardado.
Pruebas: unit 275/275; e2e 376 OK; build OK. Sin cambios de base de datos.

## [Fase 2 auditoría] 2026-11-24 · Los límites de plan se cumplen
Origen: auditoría integral con el Agente Maestro PRO (hallazgo H1).
Cambios:
- Migración `20261219000100_phase2_plan_limits.sql`: retira `free_until`; prueba de 30 días por agencia (`agency_trials`, ampliable por administración con motivo); `agency_plan_features`/`agency_plan_status`; triggers que bloquean añadir atletas o puestos por encima del plan. ROLLBACK en la cabecera.
- Facturación muestra la prueba (días restantes) y el uso frente al límite; mensajes claros al importar cartera, proponer representación o unirse a un equipo lleno.
Pruebas: unit 272/272; RLS 445/445 (P2-1…P2-4); e2e 376 OK con `plan-limits.spec.ts`; build OK.

## [Fase 1 auditoría] 2026-11-24 · Confianza para el piloto
Origen: auditoría integral con el Agente Maestro PRO (hallazgos S1, S2, H2, S6).
Cambios:
- Migración `20261218000100_phase1_guardian_trust.sql`: un menor no puede tener roles de adulto vía API; un vínculo familiar aprobado exige tutor adulto y distinto del atleta; `has_family_link`, `is_guardian_of` y `minor_has_active_family` ignoran vínculos con tutor menor. ROLLBACK en la cabecera.
- El alta conserva `next` (invitación de agencia) hasta el onboarding; `safeRedirectPath` en login, MFA y callback (rechaza `/\dominio`).
Pruebas: unit 268/268; RLS 441/441 (F1-1…F1-3); e2e 374 OK con `signup-next.spec.ts`; build OK.
Riesgo que queda: una cuenta que miente sobre su edad sigue pareciendo adulta → verificar al tutor (fase 5).

## Plantilla para próximos ciclos

```
## [Ciclo N] AAAA-MM-DD · <corte vertical>
Evidencia de cliente (n entrevistas reales, citas, señales de pago):
Problema del ledger atacado y predicción (métrica y valor esperado):
Cambios (rama, PR, migraciones con ROLLBACK):
Pruebas ejecutadas con resultado exacto (lint/tipos/unit/RLS/e2e/axe/build/escaneos):
Revisión de seguridad, privacidad, menores y accesibilidad:
Métricas observadas vs predicción → iterar / parar:
Riesgos abiertos · gate pendiente:
```
