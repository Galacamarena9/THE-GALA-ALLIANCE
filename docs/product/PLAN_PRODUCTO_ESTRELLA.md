# Plan «producto estrella»: del diagnóstico externo a lo que hay que construir

**Fecha:** 20-12-2026 · **Base:** `origin/main` en `6d6eb92` (PR #174) · **Proyecto:** TGA · **Sistema:** GALA MONSTER OS + Venture Factory G0 v2.

Este documento contrasta un diagnóstico externo de producto (pegado por Gala el 20-12-2026) y cinco capturas de productos de referencia con lo que el código hace hoy, y propone un plan por fases. Es la **Fase 1 · Product audit** que pide el propio diagnóstico y el primer paso que Monster OS exige en un proyecto existente: auditoría en modo lectura antes de construir.

| Rol (Monster OS) | Quién | Qué hizo |
|---|---|---|
| 00 Chief of Staff (Accountable) | sesión principal | Encargo, reparto, síntesis y este documento |
| 02 Product Strategy (Responsible) | dos agentes de solo lectura | Passport y confianza; Discover, agencia y Gala AI |
| Devil's Advocate | agente de solo lectura | Cada promesa pública frente al código |
| Benchmark Lab | sesión principal | Capturas de referencia → MATCH / DIFFERENTIATE / IGNORE |
| 06 QA (revisión independiente) | agentes revisores que no escribieron el código | Revisan cada PR de la fase 0 antes de fusionar; quien construye no aprueba |

Leyenda: **VERIFICADO** (con evidencia de archivo:línea o consulta) · **INFERIDO** · **HIPÓTESIS** · **RECOMENDADO** · **BLOQUEADO** (necesita una decisión de Gala). Lo que no se ha ejecutado se marca **NO EJECUTADO**.

---

## 1. Resumen ejecutivo

- **El diagnóstico acierta en la dirección.** Pasar de «visibilidad» a «oportunidades verificadas y confianza» encaja con lo que el código ya hace mejor: datos con procedencia, verificación de organizaciones, sello de confianza en oportunidades y familia en el circuito con menores. *(INFERIDO a partir de §2)*
- **Antes de construir había que cerrar promesas.** La auditoría encontró un hueco de seguridad con menores y frases públicas que prometían más de lo que la app hace. Todo eso se ha corregido hoy en cuatro PR, sin ninguna decisión de producto (§4, fase 0).
- **Lo que más valor añade después** es lo que la agencia, el cliente que paga, usa cada día:
  - un panel de mando con indicadores que llevan a una acción;
  - «qué falta antes de presentarlo» en la ficha del atleta;
  - encaje explicado y acciones en el buscador de la agencia.

  Casi todo se apoya en datos que ya existen. *(VERIFICADO: §2.3 y §2.4)*
- **Siete decisiones de Gala** bloquean el resto (§5). Ninguna se ha tomado por ella.

## 2. Estado verificado frente al diagnóstico

### 2.1 Confianza y verificación (Trust Framework)

| Pieza del diagnóstico | Estado en el código | Etiqueta |
|---|---|---|
| Nivel 1, declarado | Por defecto en estadísticas, logros y notas (`source` / `gpa_source`). | VERIFICADO |
| Nivel 2, con documento | Notas `documented`. Estadísticas y logros sin flujo para subir el nivel. | PARCIAL |
| Nivel 3, confirmado por el club | Estadísticas `club_verified` con el portal de clubes. | VERIFICADO |
| Nivel 4, fuente oficial | `official-sources.ts`: enlaces oficiales, sobre todo de baloncesto. | MÍNIMO |
| Nivel 5, revisión independiente | No existe. | NO EXISTE |
| Fecha de verificación, quién verificó, caducidad, historial y disputa del dato | No existen para estadísticas ni logros. | NO EXISTE |
| Identidad, afiliación y cargo de la organización | Separados en `verification_requests` (`organization_claim`, `organization_affiliation`, `role`). La «autoridad para reclutar» no existe como pieza propia. | PARCIAL |
| Verificación automática por dominio | Daba acceso a menores. **Corregido en #175**: con menores solo cuentan las organizaciones que revisa una persona. | CORREGIDO (PR) |

### 2.2 Passport del atleta

- Los bloques del Passport existen: identidad, deportivo, académico, vídeo, objetivos y preferencias, con visibilidad por bloque. *(VERIFICADO)*
- «Passport listo» (`readiness.ts`) puntúa sobre 100 y propone la siguiente acción. Los 4 puntos de la foto eran inalcanzables. **Corregido en #178.**
- Enlaces `/r/[token]`: caducan a los 30 días (máximo 90) y se pueden revocar. «Quién me ha visto» es parcial: totales y nombres de organizaciones verificadas. *(VERIFICADO)*
- **Profundidad por deporte desigual:**
  - Baloncesto: 10 estadísticas y 5 posiciones.
  - Golf, pádel y softball/béisbol: entre 2 y 4.
  - El encaje no usa los valores de las estadísticas. *(VERIFICADO)*

### 2.3 Descubrimiento (Discovery)

- **Coach o universidad:** filtros completos y un «¿Por qué?» del encaje, pero solo con una necesidad seleccionada y sin fuentes. *(VERIFICADO)*
- **Agencia** (`/app/discover`): sin encaje explicado y con una sola acción («Guardar»). *(VERIFICADO)*
- **Oportunidades para la agencia:** ya explican el encaje (panel «Revisar»). *(VERIFICADO)*

### 2.4 Agency Command Center

- Hay panel de inicio para la agencia, pero de los 8 indicadores del diagnóstico faltan 3. La mayoría no lleva a una lista filtrada, y no hay asignación masiva. *(VERIFICADO por agente; contraste parcial)*
- Dos indicadores no se pueden construir sin una definición de Gala: «universidad contactada» y «documento que falta» (§5).

### 2.5 Gala AI

- Funciona con Anthropic, con modo de reserva sin clave, herramientas de solo lectura bajo RLS y límites de 40 al día y 6 por minuto. *(VERIFICADO)*
- **No tiene herramientas para agencias:** todas son de atleta, familia o recruiting. *(VERIFICADO en `src/lib/ai/tools.ts`)*
- En producción depende de `ANTHROPIC_API_KEY`, un secreto que solo pone Gala (L5).

### 2.6 Contradicciones públicas

| Contradicción | Estado |
|---|---|
| Norma NCAA contada como universal; sóftbol D-I abría tres meses antes | **Corregido** en #176 (fecha oficial, propuesta NCAA 2026-16) y #177 (texto) |
| «Se verifican con su dominio oficial», «cada dato del Passport», «un equipo revisa», «guía oficial», Eventos y Marcas «Disponible» | **Corregido** en #177 |
| /seguridad dice «aplicado hoy» mientras los textos legales están en borrador con `[Nombre completo o razón social] · NIF/CIF [pendiente]` | Texto aclarado en #177. **Los marcadores legales son L5 de Gala** |
| Signature («acompañamiento personal de la fundadora») frente a «somos software, no representamos» | **BLOQUEADO**: decisión de Gala (§5) |
| Profundidad multideporte | Producto, no texto: fase 2 |

---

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

## 4. Plan por fases

Cada fase se entrega en PR pequeñas, con pruebas negativas y revisión independiente. Producción no existe todavía: todo va a staging.

### Fase 0 · Cerrar promesas y riesgos (hecha hoy, sin decisiones)

| PR | Qué | Riesgo | Revisión independiente |
|---|---|---|---|
| #175 | Menores: solo organizaciones revisadas por una persona (universidades, colleges, clubes y academias); acción de admin para confirmar; lista de correos gratuitos ampliada | L4 | GO, con un arreglo aplicado (las agencias quedaban bloqueadas) |
| #176 | NCAA: sóftbol D-I el 1 de septiembre de 11.º grado; la ventana se compara en UTC | L3 | GO, con tres mejoras aplicadas |
| #177 | Textos públicos: solo lo que la app hace hoy | L1 | En curso |
| #178 | Passport: la foto suma sus 4 puntos | L1 | Pendiente |

**Siguiente, también sin decisiones (seguridad):**
- Los canales que actúan en nombre de una organización deben exigir que **esa** organización esté revisada cuando el atleta es menor. Hoy se comprueba el usuario, y un miembro de una organización revisada que también pertenezca a otra no revisada puede actuar como esta última. Afecta a info requests, listas, invitaciones a campus y descubrimiento. *(Hallazgo de la revisión independiente de #175)*
- Registrar `passport_completed` y `athlete_search_performed` (§6).

### Fase 1 · Passport con procedencia completa (S/M)

- Fecha y autor de cada verificación en estadísticas y logros.
- Flujo para subir un logro a «con documento».
- Historial de cambios del dato.
- Panel del atleta tipo Uncommitted, con lo que ya existe: completitud con siguiente paso, visitas, escuelas por estado y cola de seguimiento. *(RECOMENDADO)*

### Fase 2 · Discovery explicado para la agencia (M)

- Encaje explicado y acciones en cada resultado del buscador de la agencia: guardar, crear caso y comparar.
- Profundidad por deporte, empezando por los deportes piloto que elija Gala.

**BLOQUEADO** hasta que Gala decida los deportes piloto y el «Recruiting Case» común (D1).

### Fase 3 · Agency OS (M)

- Panel «Qué falta antes de presentarlo» en la Ficha 360. Se construye con `readiness`, `completeness`, `documentChecklist` y `evidenceSignals`, que ya existen en `athlete-360.ts`.
- Los 8 indicadores del panel, cada uno con su lista filtrada y su acción.
- Asignación masiva y embudo por etapa con conversión, como en Recruiter OS.

**BLOQUEADO en parte:** las definiciones de «universidad contactada» y «documento que falta».

### Fase 4 · Red y oportunidades (M/L)

- Marketplace con contenido real: oportunidades publicadas por organizaciones revisadas.
- Showcase Day y marcas salen de «Piloto» cuando haya jornadas y campañas reales.

### Fase 5 · Gala AI para agencias (M)

- Herramientas de solo lectura para la agencia: casos que se atascan, documentos que faltan y un resumen del atleta con fuentes. Nunca inventa ni actúa sin confirmación.
- Antes de activarlo: entre 25 y 50 casos de prueba (Agent Evaluation Lab).
- **L5:** la clave `ANTHROPIC_API_KEY` la pone Gala.

## 5. Decisiones que necesita Gala

| # | Decisión | Por qué bloquea | Recomendación (no decidida) |
|---|---|---|---|
| 1 | Mensaje de la portada: «Que te vean» o «Tu talento, verificado» | Es la promesa principal | Probar las dos con la misma métrica (registro → Passport completo) antes de elegir |
| 2 | Deportes piloto | Define dónde se profundiza (estadísticas, posiciones, encaje) | 2 o 3 deportes con datos y demanda reales |
| 3 | Signature o Gala Advisory separado de la plataforma | Hoy la web dice a la vez «somos software» y «acompañamiento personal» | Separar marca y contrato |
| 4 | Definiciones de «universidad contactada» y «documento que falta» | Sin ellas, dos indicadores del panel de agencia serían inventados | — |
| 5 | ¿Se mantiene la verificación automática por dominio para adultos? | Con menores ya no cuenta (#175); con adultos sigue | Mantenerla y revisar a mano en las primeras semanas |
| 6 | Visibilidad por defecto de los adultos (hoy «miembros») | Afecta a lo que promete la portada | — |
| 7 | Identidad legal en los textos (nombre o razón social, NIF y correo de privacidad) | Las páginas legales publicadas tienen marcadores | L5: solo Gala |

También siguen pendientes las decisiones de la auditoría anterior (`AUDITORIA_SPEC_V3.md`):
- Recruiting Case común.
- Scout independiente.
- Qué ve cada rol institucional.
- Si las normas NCAA bloquean o solo avisan.
- Documentos para admissions.
- Archivar o borrar organizaciones.
- Papel de compliance.

---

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

## 7. Qué no afirma este documento

- **No hay usuarios reales.** Staging tiene 0 organizaciones y 0 atletas. Nada de aquí está validado con clientes: las prioridades son HIPÓTESIS hasta tener datos de uso.
- **No se ha medido el tiempo ahorrado** ni ninguna mejora de conversión.
- **Los competidores se han comparado solo con las capturas que pegó Gala.** No se han usado sus métricas, que son privadas y no se inventan.
- **Las fechas NCAA** de §2.6 se han comprobado en la base oficial de la NCAA (LSDBi) para sóftbol. El resto sigue la regla general vigente. La plataforma usa la fecha NCAA o una más tardía en los deportes del catálogo, y lacrosse, que no está en el catálogo, no distingue masculino de femenino. No es asesoramiento de cumplimiento: cada universidad lo confirma con su oficina de compliance.
- **Los textos legales no tienen revisión jurídica.** Nada aquí sustituye a un abogado.
- **La revisión independiente la han hecho agentes, no una persona.** Las decisiones L5 y las de producto siguen siendo de Gala.
