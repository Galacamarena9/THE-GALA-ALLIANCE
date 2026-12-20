# Plan «producto estrella»: del diagnóstico externo a lo que hay que construir

**Fecha:** 20-12-2026 · **Base:** `origin/main` en `6d6eb92` (PR #174) · **Proyecto:** TGA · **Sistema:** GALA MONSTER OS + Venture Factory G0 v2.

Este documento contrasta un diagnóstico externo de producto (pegado por Gala el 20-12-2026) y cinco capturas de productos de referencia con lo que el código hace hoy, y propone un plan por fases. Es la **Fase 1 · Product audit** que pide el propio diagnóstico y el primer paso que Monster OS exige en un proyecto existente: auditoría en modo lectura antes de construir.

| Rol (Monster OS) | Quién | Qué hizo |
|---|---|---|
| 00 Chief of Staff (Accountable) | sesión principal | Encargo, reparto, síntesis y este documento |
| 02 Product Strategy (Responsible) | dos agentes de solo lectura | Passport y confianza; Discover, agencia y Gala AI |
| Devil's Advocate | agente de solo lectura | Cada promesa pública frente al código |
| Benchmark Lab | sesión principal | Capturas de referencia → MATCH / DIFFERENTIATE / IGNORE |
| 06 QA (revisión independiente) | pendiente | Revisa las PR que salgan de este plan; quien construye no aprueba |

Leyenda: **VERIFICADO** (con evidencia de archivo:línea o consulta) · **INFERIDO** · **HIPÓTESIS** · **RECOMENDADO** · **BLOQUEADO** (necesita una decisión de Gala). Lo que no se ha ejecutado se marca **NO EJECUTADO**.

---

<!-- SECCIONES 1-2: se completan con los informes de los agentes -->

## 3. Benchmark Lab: qué tomar de las capturas

Se comparan capacidades, no estética. No se copia ningún diseño ni se usan métricas privadas de competidores.

| Referencia | Qué hace bien | Veredicto para TGA | Por qué |
|---|---|---|---|
| **Tarjeta «Your talent. Verified. Your next opportunity, within reach.»** (propuesta del consultor) | Mueve el mensaje de «visibilidad» a «confianza y proceso». | **BLOQUEADO: decisión de Gala** | Cambia la promesa principal de la portada. «Que te vean» salió de las palabras de Gala sobre el atleta; el cambio es de posicionamiento, no técnico. |
| **Scoutiq** (galería de jugadores para agentes) | Búsqueda arriba, tarjetas escaneables, «Message» y «View info» en cada tarjeta. | Acciones en cada resultado: **MATCH**. Valoraciones tipo videojuego (87 PAC, 92 SHO…) y fotos reales: **IGNORE** | En la captura todas las tarjetas repiten los mismos números: es decoración, no dato. TGA vende datos con procedencia; inventar notas globales va contra eso y contra la regla de no inventar métricas. Las caras reales incumplen la política de imágenes. |
| **Uncommitted** (panel del atleta) | Completitud del perfil con lo que falta, visitas de coaches (30 días y semana), escuelas por estado (ofertada, visitada, en contacto, contactada, en el radar, descartada), cola de seguimiento con una acción por fila, interruptor «perfil visible para coaches». | Completitud con siguiente paso, visitas, escuelas por estado, cola con una acción: **MATCH**. Frases como «el 90 % es donde los coaches te toman en serio»: **IGNORE** | Son ideas de uso semanal que el atleta entiende sin explicación. TGA ya guarda casi todo (vistas del Passport, procesos del atleta, ajustes de visibilidad): es sobre todo presentación. La frase del 90 % es una afirmación sin fuente. |
| **Recruiter OS** (ATS genérico) | Embudo por etapa con porcentajes, tablero arrastrable, origen del candidato (LinkedIn, referido, búsqueda IA), «% match» por tarjeta. | Embudo por etapa y origen del candidato: **MATCH**. «% match» sin explicación: **DIFFERENTIATE** | Las agencias ya tienen 13 etapas; un embudo con conversión entre etapas es barato y útil. El porcentaje sin explicación es justo lo que el diagnóstico pide evitar: TGA debe decir qué cumple, qué no y qué falta. |
| **«Premium»** (panel de agente con ingresos y tratos) | Cuatro indicadores grandes arriba. | **IGNORE** | La imagen está generada por IA (texto ilegible, cifras sin sentido). Los indicadores de ingresos no encajan con lo que una agencia de recruiting necesita cada día. |

---

<!-- SECCIONES 4-5: se completan con los informes de los agentes -->

## 6. Cómo sabremos si funciona: métricas y qué se mide ya

El diagnóstico propone no usar el número de registros como métrica principal. Estado real de la instrumentación (`src/lib/events.ts`, eventos que la app registra hoy):

| Métrica | Evento o dato que la mide | Estado |
|---|---|---|
| Passports completos y verificados | `passport_saved`; el tipo `passport_completed` existe en `events.ts` pero **ninguna pantalla lo registra** | PARCIAL |
| Búsquedas que dan candidatos relevantes | `athlete_discovered`, `athlete_shortlisted`, `mobile_discovery_search`; `athlete_search_performed` existe en el tipo pero **no se registra** | PARCIAL |
| Perfil → contacto autorizado | `contact_requested` | VERIFICADO |
| Contacto → respuesta | `contact_accepted`, `coach_reply_logged` | VERIFICADO |
| Avance de procesos | `pipeline_stage_changed`, `candidate_stage_changed`, `offer_recorded`, `offer_created` | VERIFICADO |
| Retención de agencias | `agent_home_viewed`, `dashboard_viewed` + suscripciones | PARCIAL (falta el panel de cohortes) |
| Tiempo ahorrado | — | NO EXISTE: no se puede medir sin encuestas o sin cronometrar tareas; no se inventará |
| Incidentes de confianza | `safety_cases`, `support_*`, `moderation_*` | VERIFICADO (tablas); sin indicador agregado |

Todas las métricas se separan por deporte, país y tipo de organización, como pide el diagnóstico. Un resultado bueno en baloncesto no prueba nada sobre natación.

**Siguiente paso de instrumentación (S, sin decisión):** registrar `passport_completed` y `athlete_search_performed` donde corresponde, para tener las dos primeras métricas completas.

---

<!-- SECCIÓN 7: qué no afirma -->
