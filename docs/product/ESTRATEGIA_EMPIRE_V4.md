# Estrategia Empire v4 de The Gala Alliance (TGA)

> **Fecha:** 21-12-2026. Corregida el 22-12-2026 tras una revisión independiente de los datos.
>
> **Estado:** STRATEGY DEFINED. Es una propuesta y queda pendiente de las decisiones de Gala de la sección 8.
>
> **Riesgo:** L0. Es solo un documento: no cambia código, datos, precios ni la web.
>
> **Equipo (GALA MONSTER OS):**
> - Accountable: 00 Chief of Staff.
> - Responsible: 02 Product Strategy.
> - Consulted: 01 Market Intelligence y 08 Finance & Growth.
> - Pase de Devil's Advocate (sección 7).
>
> **Revisión:** quien escribe no aprueba. Necesita la revisión de Gala y la de un agente que no lo haya escrito.
>
> **En qué se apoya:**
> - `docs/product/AUDITORIA_SPEC_V3.md`, la auditoría frente a la especificación.
> - El plan de la PR #179 (`docs/product/PLAN_PRODUCTO_ESTRELLA.md`, todavía abierta).
> - `docs/product/SPEC_V3_ACUMULATIVA.md`.
> - `docs/agent-usa/DECISION_LOG.md`, sobre todo la decisión D-11 (tarifas de agencia no ligadas a la beca).
>
> **Dónde se separa de la PR #179.** Coincide con ella en la dirección, pero no es neutral en dos puntos:
> - Cambia el orden de sus fases: la agencia (fase 3 de #179) va antes que Discover (fase 2).
> - Recomienda respuestas a sus decisiones 1, 2 y 3 (portada, deportes y Signature).
>
> Donde los dos documentos difieren, decide Gala.

## Cómo leer este documento

Cada afirmación importante lleva una etiqueta:

| Etiqueta | Significa |
|---|---|
| **VERIFICADO** | Comprobado en el código del repositorio o en la web oficial de la empresa. Lleva archivo o enlace y fecha de consulta. |
| **INFERIDO** | Deducido de datos verificados. Puede fallar. |
| **HIPÓTESIS** | Hay que comprobarlo con usuarios reales o con datos. Ningún número marcado así es un dato. |
| **RECOMENDADO** | Lo que se propone hacer. |
| **BLOQUEADO** | No se puede hacer sin Gala: es L5 o es una decisión suya. |

**Punto de partida (VERIFICADO, inventario de `AUDITORIA_SPEC_V3.md`, a 04-12-2026, commit `327a42c`):**
- Staging tenía 175 tablas, todas con control de acceso por fila (RLS).
- Tenía 1 usuario, 0 organizaciones y 0 perfiles de atleta.
- Aquel día pasaron 510 pruebas de RLS.
- Hoy `supabase/tests/rls.test.mjs` tiene 531 llamadas a `check()`.
- Ejecución del 22-12-2026: `node supabase/tests/rls.test.mjs` en la rama `fix/menores-canales-org` (commit `912e5be`), sobre un PostgreSQL local desechable. Resultado: 534 comprobaciones correctas y 0 fallos.

No hay clientes, ingresos ni métricas reales. Por tanto, **todo objetivo numérico de este documento es una hipótesis que hay que medir, nunca un resultado.**

**Calendario.** El día 0 es el 22-12-2026. De ahí salen estas fechas:

| Día | Fecha |
|---|---|
| 21 | 12-01-2027 |
| 30 | 21-01-2027 |
| 45 | 05-02-2027 |
| 60 | 20-02-2027 |
| 90 | 22-03-2027 |

---

## 1. Resumen ejecutivo (una página)

**El diagnóstico en una frase:** TGA ya tiene más producto que pruebas de que alguien lo quiere. El salto de nivel no viene de construir más pantallas. Viene de elegir a quién se le vende primero, enseñar la confianza como producto y medir.

### Las 5 decisiones que suben a TGA de nivel

1. **Un solo cliente al frente: la agencia.**
   - TGA se vende como el espacio de trabajo de la agencia que lleva deportistas europeos a universidades de EE. UU.
   - Atletas, familias, universidades y clubes entran gratis, invitados por la agencia.
   - Las marcas quedan en pausa 90 días.
   - **Por qué (INFERIDO):**
     - Lo que le falta a la agencia es tiempo y la confianza de las familias.
     - El acompañamiento ya es su negocio: al menos una agencia (JEP Sports) publica una tarifa de 2.500 € a la firma del contrato (VERIFICADO, sección 3.3).
     - El plan Agencia a precio de lista cuesta 2.388 € al año. Se justifica si ahorra horas cada semana y ayuda a retener familias (HIPÓTESIS, se mide en el piloto).
   - **Lo que TGA no vende:** una tarifa ligada a que el atleta consiga una oferta o una beca.
     - Esas tarifas son un riesgo de elegibilidad para el atleta (bylaws NCAA 12.02.1 y 12.3.3).
     - Por eso TGA ya pide a cada agencia que declare que sus tarifas no dependen de la beca (VERIFICADO: decisión D-11, PR #104, migración `20261217000100_fee_attestation_founder_cap.sql` y `src/lib/domain/fee-attestation.ts`).
     - La investigación está hecha; falta la validación legal.
2. **La confianza es el producto.**
   - Cada dato del Passport dice de dónde viene: lo declara el atleta, hay un documento, lo confirma el club o viene de una fuente oficial. Lleva fecha y fuente.
   - Cada atleta tiene una sola agencia que le representa, confirmada por él o, si es menor, por su tutor.
   - TransferRoom ha construido su red en el fútbol profesional sobre la regla «un jugador, un agente verificado» (VERIFICADO, sección 3.4). Allí la cuenta de jugador es para profesionales de 18 años o más; en TGA, con menores, el mandato lo confirma el tutor.
   - ScoutPath y NCSA no enseñan la procedencia de cada dato en sus webs públicas (INFERIDO).
3. **Menos menú y más «Hoy».**
   - Cada rol tiene como máximo 6 entradas de menú; el Club empieza con 3 hasta la slice 90-6. «Hoy» es su centro de mando y le dice qué hacer.
   - ⌘K (o Ctrl+K) busca todo lo demás.
   - Lo que todavía es promesa se esconde hasta que funcione. La tabla de la sección 5.3 asigna un destino a cada ruta actual.
4. **Vender con un piloto fundador acompañado y medir, sin testimonios inventados.**
   - El catálogo activo cobra 79 y 199 € al mes (v4).
   - `checkout_plan()` cobra el precio fundador (47 y 119 € de por vida) solo mientras queden plazas, hasta 15 agencias.
   - Las dos cosas están VERIFICADAS en la sección 3.3.
   - Falta el método:
     - entrevistas con agencias, entrenadores y familias;
     - demostración con datos de ejemplo;
     - importar su Excel con ellas;
     - medir el tiempo ahorrado y los procesos que avanzan.
5. **IA y datos de terceros, solo con base.**
   - Gala IA para agencias llega cuando haya tres cosas:
     - la clave de Anthropic, que es L5;
     - 25 a 50 casos de prueba;
     - una capa que permita cambiar de proveedor de IA.
   - Los datos de federaciones o proveedores llegan solo con licencia y revisión legal (L5).
   - La hoja de ruta de la visión se reordena: «Sports Data» pasa del paso 2 al 6 (sección 4.3).

### Lo que ya está en marcha y dónde encaja (no se vuelve a planificar)

| En marcha | Encaje en este plan |
|---|---|
| Centro de mando de la agencia, PR #184 **abierta, sin fusionar** | Es la pantalla «Hoy» de la agencia (sección 5.5) |
| Tablero Agency OS (kanban), PR #183 **abierta, sin fusionar** | Es la entrada «Procesos» de la agencia |
| Discover y ⌘K | Discover es «Buscar talento» y ⌘K es la búsqueda global (sección 5.1) |
| Passport con procedencia, línea de carrera y «Passport listo» | Es la decisión 2. Equivale a la fase 1 de la PR #179 |
| Simulador financiero, PR #181 **fusionada el 21-12-2026** | Es «Costes» de la familia y una herramienta de la agencia en ⌘K |
| Seguridad de canales con menores, PR #180 **todavía sin fusionar** | Tiene que fusionarse antes de vender (slice 30-1) |

### Próxima acción única

Que Gala conteste en un solo mensaje las decisiones **G1, G2 y G3** de la sección 8:
- G1: deporte y país del piloto.
- G2: qué hacer con los paquetes de pago para familias.
- G3: si la portada habla primero a las agencias.

Sus acciones L5 con fecha (Stripe en real, DPA y textos legales) están en la slice 30-7.

---

## 2. Perspectivas: qué necesita cada actor

Formato de cada ficha:
- **Trabajo:** la tarea que el actor quiere resolver (job-to-be-done).
- **Dolores:** lo que hoy le cuesta.
- **Momento ajá:** el instante en que entiende el valor.
- **Paga o no:** si paga y por qué.
- **3 pantallas:** las tres que más importan.
- **Menores:** qué implica para la seguridad de menores.

Los trabajos, los dolores y los tiempos de los «momentos ajá» son **HIPÓTESIS** hasta que se hagan las entrevistas de la sección 3.6. Donde una web pública los respalda, se indica.

### 2.1 Agencia (el cliente que paga)

- **Trabajo:** «Cuando llevo de 20 a 100 deportistas a la vez hacia universidades de EE. UU., quiero ver en un solo sitio qué toca hoy con cada uno y enseñárselo a la familia. Así no pierdo a ninguno por un plazo y la familia confía en mi trabajo.»
- **Dolores:**
  - Trabaja con Excel, WhatsApp y correo sueltos.
  - Las familias preguntan cada semana «¿cómo va?».
  - Los plazos de NCAA, NAIA y NJCAA se le escapan.
  - Los datos de cada atleta están dispersos y sin prueba.
  - Los entrenadores no responden.
  - Tiene que demostrar a la familia, mes a mes, el trabajo que hace.
- **Momento ajá:** importa su Excel y poco después ve en «Hoy» los atletas con plazos vencidos. Después manda a una familia un informe profesional con un clic.
  - HIPÓTESIS: que tarde unos 10 minutos.
- **Paga o no:** paga por cuatro cosas:
  - el tiempo ahorrado;
  - el informe a familias, que demuestra el trabajo y da confianza;
  - trabajar en equipo con permisos;
  - la exportación.
- **Precio (VERIFICADO):**
  - Precio de lista que se cobra hoy: Agente 79 €/mes y Agencia 199 €/mes. Es el catálogo v4, en `supabase/migrations/20261217000100_fee_attestation_founder_cap.sql:95-103`.
  - Precio fundador: 47 y 119 €/mes de por vida (v3). Solo lo entrega `checkout_plan()` mientras queden plazas, con un máximo de 15.
- **Declaración de tarifas (VERIFICADO, D-11):** antes de trabajar con un atleta, la agencia declara que sus tarifas no dependen de que el atleta consiga beca.
  - La familia ve esa declaración en la propuesta (`attestationLine` en `src/lib/domain/fee-attestation.ts`).
  - Hoy la exige el formulario (casilla obligatoria, `src/app/actions/marketplace.ts:101-104`), no la base de datos.
  - Una tarifa ligada a la colocación es un riesgo de elegibilidad para el atleta (bylaws NCAA 12.02.1 y 12.3.3). La investigación está hecha; falta la validación legal.
- **3 pantallas:**
  - «Hoy», el centro de mando.
  - «Procesos», el tablero.
  - La ficha 360 del atleta con «qué falta antes de presentarlo».
- **Menores:**
  - La agencia trabaja con menores a diario.
  - Antes de compartir el Passport de un menor hace falta el consentimiento del tutor.
  - La agencia puede escribir a los menores que representa cuando la familia ha aprobado la representación.
    - Por eso queda fuera de la regla de «organización revisada» que se aplica a universidades y clubes (VERIFICADO, migración `20270107000100_minors_need_reviewed_org.sql` y `guard_agency_contact_authority`).
  - La PR #180, todavía sin fusionar, reforzará los canales con menores.
  - **Exportación (VERIFICADO, `src/lib/domain/export-policy.ts:6-20`):**
    - Los datos protegidos que el atleta no permite exportar salen ocultos en el archivo como «Sin permiso del atleta». El archivo no se bloquea.
    - El permiso se guarda por atleta y grupo de datos (`passport_field_policies.allow_export`), no por agencia.
    - Hoy falta la pantalla donde el atleta lo da, así que esas columnas siempre salen ocultas (VERIFICADO, `AUDITORIA_SPEC_V3.md`).

### 2.2 Atleta (gratis siempre)

- **Trabajo:** «Cuando quiero estudiar y competir en EE. UU., quiero un perfil serio que pueda enseñar y saber qué me falta, para que me tomen en serio sin pagar por visibilidad.»
- **Dolores:**
  - No sabe qué piden.
  - Tiene los vídeos sueltos.
  - No sabe si su agencia trabaja.
  - Teme las estafas y no entiende los costes.
- **Momento ajá:** ve «Passport listo 70 %» con las 3 cosas que le faltan. Cuando las completa, su agencia le marca «listo para presentar».
- **Paga o no:** no paga. La promesa ya está en el código (VERIFICADO, `VISIBILITY_PROMISE` en `src/content/plans.ts`): «La visibilidad nunca se paga».
- **3 pantallas:** «Hoy» («Mi camino»), «Mi Passport» y «Mi proceso».
- **Menores:**
  - El perfil de un menor no es público por defecto.
  - Lo aprueba su tutor.
  - Solo le escriben dos tipos de organización (VERIFICADO, migración `20270107000100_minors_need_reviewed_org.sql`, PR #175):
    - las revisadas por una persona;
    - la agencia que le representa con aprobación de la familia.

### 2.3 Familia o tutor (gratis dentro de la agencia; ver G2)

- **Trabajo:** «Cuando mi hijo o hija entra en un proceso con una agencia, quiero saber qué pasa, cuánto nos costará y aprobar lo que toca, para decidir tranquilos.»
- **Dolores:**
  - El proceso es opaco.
  - No conoce el coste real (matrícula menos beca).
  - Teme un contacto inapropiado.
  - No entiende la jerga de la NCAA.
  - No sabe si lo que paga a la agencia puede afectar a la elegibilidad de su hijo o hija.
- **Momento ajá:** recibe el informe mensual de la agencia y simula «lo que pagaríamos al año» con el simulador (PR #181, fusionada).
- **Paga o no:** el catálogo vende hoy dos paquetes de pago único para familias, Core a 247 € y Elite a 497 € (VERIFICADO, `src/content/plans.ts` y `supabase/migrations/20261130000100_15_billing.sql`).
  - Eso compite con el cliente que paga, la agencia (sección 7, fallo 2).
  - RECOMENDADO: que la familia sea gratis cuando entra invitada por una agencia (decisión G2).
- **3 pantallas:** «Su proceso», «Costes» y «Aprobaciones».
- **Menores:**
  - La familia es el control.
  - Cuando el tutor firma su declaración de tutor queda registrado el evento `guardian_attested` (`src/app/actions/guardian.ts:14-23`). Ese evento no se registra en cada aprobación; que cada aprobación concreta quede registrada está por comprobar.
  - Tiene un canal de seguridad propio (`/app/family/safety`).
  - En España, si el tratamiento se basa en el consentimiento, los menores de 14 años necesitan el de sus padres o tutores (especificación, §12.1).

### 2.4 Universidad o entrenador (gratis)

- **Trabajo:** «Cuando tengo que cubrir plazas con poco tiempo, quiero ver atletas europeos ya filtrados y con datos fiables, para no perder horas con perfiles inflados.»
- **Dolores:**
  - Los perfiles no están verificados.
  - Los agentes le mandan de todo. Es el mismo dolor que TransferRoom describe en el fútbol profesional: evitar que te «bombardeen» agentes con jugadores que no encajan (VERIFICADO, blog.transferroom.com, consultado el 21-12-2026).
  - Tiene dudas de elegibilidad y barreras de idioma.
- **Momento ajá:** describe una necesidad («portera, curso 2027, D2»), la comparte con las agencias que elige y recibe candidatos que encajan, con la procedencia de cada dato.
  - Es la opción (b) de G9, la recomendada. El resultado final, según lo que decida G9.
  - Depende del Radar, bloqueado por D3 y G9.
- **Paga o no:** no paga, y es el código de la categoría (MATCH):
  - ScoutPath ofrece cuenta gratuita a los entrenadores (VERIFICADO, scoutpath.eu/pricing, 21-12-2026).
  - Los planes de pago que publica FieldLevel son para atletas (VERIFICADO, centro de ayuda de FieldLevel, sección 3.3). Que el entrenador no pague es INFERIDO: no hay una página de precios vigente que lo diga.
  - A futuro, las universidades sí pagan por cumplimiento normativo y recruiting: Teamworks lo vende a departamentos de deportes (VERIFICADO).
- **3 pantallas:** «Buscar atletas», «Candidatos» y «Necesidades y plazas».
- **Menores:** solo las organizaciones revisadas por una persona pueden contactar a menores (PR #175). Qué ve cada rol interno de la universidad lo decide Gala (decisión D3).

### 2.5 Club o academia (gratis en el piloto)

- **Trabajo:** «Cuando un jugador mío puede ir a EE. UU., quiero confirmar sus datos y saber quién le contacta, para proteger al jugador y la reputación del club.»
- **Dolores:** pierde el control, las agencias son opacas y hay mucho papeleo.
- **Momento ajá:** confirma de una vez las estadísticas de su plantilla, y sus Passports muestran «Confirmado por el club».
  - HIPÓTESIS: unos 5 minutos para 10 jugadores.
- **Paga o no:** gratis en el piloto. Ya existe el estado `club_verified` (VERIFICADO, PR #179, sección 2.1).
  - HIPÓTESIS para más adelante: el club paga.
  - En EE. UU., con SportsRecruits, el club o el instituto «invierte» en la plataforma y sus atletas reciben una cuenta Pro a través de él (VERIFICADO, help.sportsrecruits.com, artículo 213534126, publicado el 30-09-2026).
- **3 pantallas:**
  - «Plantilla».
  - «Confirmaciones pendientes».
  - «Quién contacta a mis jugadores». Llega con la slice 90-6; hasta entonces no está en el menú.
- **Menores:** el club nunca expone datos de un menor sin el tutor.

### 2.6 Marca (en pausa)

- **Trabajo:** encontrar estudiantes-atletas adultos para colaboraciones.
- **Estado:**
  - El código ya pone «Tras validación legal» (VERIFICADO, `src/content/plans.ts`).
  - Las colaboraciones con estudiantes-atletas tienen riesgo legal alto.
- **RECOMENDADO:**
  - Pausa de 90 días.
  - No venderlo y esconder el modo salvo para organizaciones marcadas.
- **Menores:** prohibido con menores, sin excepciones.
- **3 pantallas, cuando vuelva:** «Campañas», «Talento» (solo adultos) y «Entregas».

### 2.7 Inversor

- **Trabajo:** «Quiero ver si hay un negocio que crece con poco capital y con una barrera que otros no copian.»
- **Qué mira:**
  - clientes que pagan;
  - renovaciones;
  - coste de conseguir un cliente;
  - barrera defendible, que aquí serían los datos con procedencia y la red de necesidades publicadas;
  - riesgo regulatorio: menores y tarifas de agencia.
- **Hoy:**
  - No hay tracción: 0 organizaciones a 04-12-2026.
  - La base técnica es sólida: 175 tablas con RLS y más de 500 pruebas de acceso.
- **Momento ajá:** 3 agencias pagan y renuevan el mes 2, con un panel de «atletas en movimiento» separado por deporte y país.
- **Paga o no:** no paga en el producto.
- **3 pantallas:** el panel North Star (`src/lib/domain/founder-bi.ts`), las cohortes y el embudo.
- **Menores:** una revisión de inversión pedirá tres políticas: la de menores, la de RGPD y la de tarifas de agencia (D-11). Bien documentadas son una fortaleza.

### 2.8 Operación interna (Gala)

- **Trabajo:** «Quiero ver en 5 minutos qué necesita mi intervención hoy (verificaciones, seguridad, soporte) para que nada se quede parado ni ponga en riesgo a un menor.»
- **Dolores:**
  - El menú de operación tiene 5 entradas separadas (VERIFICADO, `src/lib/domain/navigation.ts`):
    - Verificación, Confianza, Moderación y Soporte, que son colas de trabajo.
    - Cumplimiento (`/app/admin/ops`), que no es una cola: son herramientas de operación (interruptores de apagado, salud del sistema, trabajos programados y aprobaciones).
  - Todo depende de ella.
- **Momento ajá:** una sola cola ordenada por urgencia, con el tiempo de respuesta máximo de cada caso. HIPÓTESIS; se construye en la slice 60-8.
- **3 pantallas:** «Hoy» (cola única, a partir de la slice 60-8), «Verificación» y «Seguridad y menores».
- **Menores:** cualquier caso con un menor es urgencia máxima (P0) y salta arriba del todo.

---

## 3. Qué se vende mejor

### 3.1 Posicionamiento (RECOMENDADO)

> **Para las agencias europeas que llevan deportistas a universidades de EE. UU.**, TGA es el espacio de trabajo donde cada atleta tiene un **Passport verificable** y cada proceso con una universidad se ve, se mide y se comparte con la familia, sin Excel, sin mensajes perdidos y sin comisiones.
>
> **A diferencia de** las plataformas que cobran a las familias por visibilidad (NCSA) o de los CRM de scouting genéricos, TGA trabaja para la agencia, protege al atleta (menores con tutor y tarifas declaradas no ligadas a la beca) y enseña de dónde sale cada dato.

**El mensaje para cada público:**

| Para | Mensaje | Origen |
|---|---|---|
| Atleta | «Mi sitio seguro para darme a conocer» | Palabras de Gala |
| Agencia | «Todo lo que uso, conectado», concretado en «Tus atletas, tus procesos y tus familias, al día en un solo sitio» | Palabras de Gala, más una concreción RECOMENDADA |

Las dos frases de Gala están en un comentario del código de `src/app/page.tsx`, no en texto visible de la web (VERIFICADO).

La portada debe tener un camino claro de «Soy agencia» (decisión G3). El cambio de mensaje principal sigue siendo decisión de Gala, como ya dice la PR #179.

### 3.2 La cuña: por qué paga primero la agencia (INFERIDO)

1. **El acompañamiento ya es su negocio, y su recurso escaso es el tiempo.**
   - Al menos una agencia, JEP Sports × University Soccer, publica una tarifa de 2.500 € a la firma del contrato (VERIFICADO, jepsportselite.com/becas-usa, 21-12-2026).
   - El plan Agencia a precio de lista cuesta 2.388 € al año.
   - Si TGA le ahorra horas cada semana y le ayuda a retener familias, el plan se justifica. Es HIPÓTESIS: se mide en el piloto con el tiempo hasta el primer informe y los procesos actualizados por semana.
   - **Riesgo que TGA no debe alimentar:** JEP también publica opciones con 3.000 € «al aceptar una propuesta».
     - Una tarifa que depende de que el atleta reciba una oferta o una beca es un riesgo de elegibilidad para el atleta (bylaws NCAA 12.02.1 y 12.3.3).
     - TGA ya exige a la agencia la declaración de tarifas no ligadas a la beca (D-11, PR #104, `fee-attestation.ts`).
     - La investigación está hecha; falta la validación legal.
     - La venta de TGA no usa argumentos de «atletas colocados» ni de «cobrar al colocar».
2. **Gestiona volumen.** Es HIPÓTESIS que gestionen de 20 a 100 atletas con hojas de cálculo; hay que validarlo en las entrevistas. Los límites de los planes ya están pensados para ese tamaño: 25 y 100 atletas (VERIFICADO).
3. **La familia quiere ver el trabajo.**
   - El informe a la familia (`src/lib/domain/agent-report.ts`, VERIFICADO) convierte el trabajo invisible en algo que se ve.
   - Eso da confianza y retiene a la familia.
   - Junto a la declaración de tarifas, la familia sabe qué hace la agencia y que lo que paga no pone en riesgo la elegibilidad.
4. **El resto del mercado ya acostumbra a que el entrenador no pague.** Eso permite que la agencia traiga a las universidades sin fricción.

### 3.3 Precios: lo que está programado frente al mercado

**Precios programados en TGA (VERIFICADO, 22-12-2026):**

| Plan | Precio en la web (`src/content/plans.ts`) | Precio que cobra el catálogo (`plan_catalog`) | Límites (`20261130000100_15_billing.sql`) |
|---|---|---|---|
| Passport (atleta) | 0 € para siempre | `athlete_free` 0 | 30 preguntas de IA al día, comparar 5 |
| Agente | 79 €/mes; fundador 47 € de por vida (15 primeras agencias) y 30 días gratis | **Activo v4: 7900 (79 €)**. El fundador v3 (4700, 47 €) solo lo cobra `checkout_plan()` mientras queden plazas, con un máximo de 15 (`20261217000100_fee_attestation_founder_cap.sql:95-103`) | 25 atletas, 1 usuario, 50 búsquedas al día |
| Agencia | 199 €/mes; fundador 119 € de por vida, 30 días gratis | **Activo v4: 19900 (199 €)**. El fundador v3 (11900, 119 €) solo va por `checkout_plan()` mientras queden plazas | 100 atletas, 5 usuarios |
| Agencia grande | Desde 449 €/mes | `agent_scale` 44900 (`20261215000100_agency_portfolio_invites.sql:158`) | 15 usuarios, sin límite de atletas |
| Core (familia) | 247 € pago único | `family_core` 24700 | — |
| Elite (familia) | 497 € pago único | `family_elite` 49700 | — |
| Signature 1:1 con Gala | A medida | `family_signature` sin precio | — |
| Recruit (universidades) | Gratis en el piloto | `org_recruit` 0 | 10 usuarios, 100 búsquedas al día |
| Portal de academia o club | Gratis en el piloto | `academy_portal` 0 | 5 usuarios |
| Campañas (marca) | Tras validación legal | `brand_campaigns` sin precio | 3 campañas, 3 usuarios |

**Reglas que ya están en el código (VERIFICADO):**
- La prueba de la agencia dura 30 días y no pide tarjeta (`TRIAL_DAYS = 30` en `src/lib/domain/plan-limits.ts` y la migración `20261219000100_phase2_plan_limits.sql`).
- Las pruebas no se encadenan.
- Se avisa al llegar al 80 % del límite de atletas.
- Los límites se comprueban al añadir, nunca borrando.
- Los precios no incluyen IVA.
- No se cobran comisiones.
- La agencia declara que sus tarifas no dependen de la beca (D-11). Lo exige el formulario de solicitud de representación, con una casilla obligatoria (`src/app/actions/marketplace.ts:101-104`). La base de datos guarda la declaración, pero no impide una representación sin ella.

**El mercado, con fuentes oficiales:**

| Competidor | A quién cobra | Precio público | Etiqueta |
|---|---|---|---|
| **ScoutPath** (scoutpath.eu/pricing) | Agencias y atletas adultos; entrenadores gratis | Free (1 atleta); Essential 29 €/mes (3 atletas, 1 usuario); Professional 149 €/mes (hasta 30 atletas, 3 usuarios); Elite 199 €/mes (100 atletas, 10 usuarios, anuncios de entrenadores, proponer atletas a necesidades, mensajes con entrenadores verificados, expediente hasta la llegada); agencias grandes a medida | VERIFICADO, 21-12-2026 |
| **FieldLevel** (support.fieldlevel.com/en/articles/2034971, «Explaining FieldLevel's Premium plans», publicado el 01-10-2026) | Atletas | Silver 29 $/mes o 278 $/año; Gold 49 $/mes o 470 $/año; Platinum 79 $/mes o 758 $/año | VERIFICADO, 22-12-2026. `fieldlevel.com/pricing` y `/pricing/athletes` devuelven 404 (revisión independiente del 22-12-2026) |
| **NCSA** (ncsasports.org) | Familias | Planes Free, Champion, Elite, MVP y MVP+; **precios no publicados** | VERIFICADO (planes), 21-12-2026. Precios solo de terceros, de unos 1.500 a más de 6.000 $: no verificable |
| **SportsRecruits** (help.sportsrecruits.com, artículos 213534126 y 213551186) | Clubes e institutos; los atletas reciben Pro a través de su organización o pagan por su cuenta | Precio no público | VERIFICADO (modelo), 22-12-2026 |
| **TransferRoom** (fútbol profesional; la cuenta de jugador es para profesionales de 18 años o más) | Clubes y agencias verificadas, por suscripción | Sin precio público; acceso tras demo y verificación | VERIFICADO (modelo, blog oficial). Cifras de precio solo de terceros |
| **Hudl Wyscout** (hudl.com/products/wyscout/pricing) | Ojeadores, agencias y clubes | Planes Copper, Mercury, Gold y Diamond; **ningún precio en la página** | VERIFICADO (visita directa), 21-12-2026 |
| **Teamworks** (teamworks.com/recruiting) | Departamentos de deportes universitarios | Sin precio público | VERIFICADO, 21-12-2026 |
| **Athletes USA / WARUBI** (athletesusa.org/programa) | Familias | Perfil online y academia 995 €; Premium 2.250 €; plan de pagos de 145 € a la firma y 3.900 € «con el compromiso verbal» con una universidad. **Este último pago está ligado a la colocación: riesgo de elegibilidad** | INFERIDO: aparece en el índice del buscador (capturado el 24-09-2026), pero la visita directa del 21-12-2026 no mostró precio |
| **JEP Sports × University Soccer** (jepsportselite.com/becas-usa) | Familias | Opción 1: 2.500 € a la firma. Opciones 2 y 3: pagos de 3.000 € «al aceptar una propuesta». **Las opciones 2 y 3 están ligadas a la colocación: riesgo de elegibilidad** | VERIFICADO (visita directa), 21-12-2026 |

**Lectura (INFERIDO):**
- **ScoutPath es el competidor más cercano.**
  - Vende lo mismo, al mismo público y casi al mismo precio.
  - Su Elite (199 €) iguala al plan Agencia de TGA (199 €) en atletas, pero da 10 usuarios frente a 5.
  - Ya anuncia «proponer atletas a necesidades de entrenadores» y «gestión hasta la llegada».
  - Consecuencia: TGA no puede ganar por precio ni por lista de funciones. Tiene que ganar en tres frentes:
    - la confianza: procedencia de los datos, menores con tutor y tarifas declaradas;
    - la familia: informes y simulador;
    - el acompañamiento del piloto.
- **Hay un hueco de precio.**
  - Una agencia con 30 a 40 atletas salta de 79 € (25 atletas) a 199 € (100 atletas).
  - ScoutPath cubre solo una parte de ese tramo: 149 € hasta 30 atletas.
- **Las agencias ya cobran a las familias.** Al menos una (JEP) cobra 2.500 € o más.
  - Si TGA vende Core o Elite directamente a esas familias, se pone en medio de la relación con su cliente.
  - Al menos una agencia publica pagos ligados a la colocación: JEP (VERIFICADO). En Athletes USA solo aparecen en el índice del buscador (INFERIDO). Para TGA eso es una señal de que la declaración de tarifas (D-11) aporta valor a la familia, no un argumento de venta.

### 3.4 Benchmark Lab: copiar, diferenciarse o ignorar

| Patrón observado | Quién lo hace | Decisión | Qué significa para TGA |
|---|---|---|---|
| El entrenador no paga | ScoutPath (VERIFICADO); FieldLevel cobra solo planes de atleta (VERIFICADO, centro de ayuda) | **MATCH** | Recruit gratis. Ya está así |
| Precios públicos y prueba gratis | ScoutPath (VERIFICADO); FieldLevel publica sus precios en el centro de ayuda (VERIFICADO) | **MATCH** | Ya está así. No esconder precios detrás de una demo |
| Un jugador, un agente verificado y confirmado por el jugador | TransferRoom: los jugadores verifican al agente y la relación es uno a uno (VERIFICADO, blog.transferroom.com). La cuenta de jugador es para profesionales de 18 años o más (VERIFICADO, blog.transferroom.com/how-transferrooms-shaping-football-manager-recruitment-in-fm26, 08-10-2025, leído el 22-12-2026) | **MATCH, adaptado a menores** | Mandato confirmado por el atleta o, si es menor, por su tutor. Ya existen los eventos `representation_requested`, `representation_accepted` y `representation_revoked` (VERIFICADO, `src/lib/events.ts`) |
| El club publica lo que busca y los agentes con jugadores que encajan reciben aviso | TransferRoom, «requirements» (VERIFICADO) | **MATCH, adaptado y pendiente de G9** | Radar de oportunidades, según lo que decida G9 (recomendada la opción b): la universidad comparte una necesidad (`/app/recruit/needs` ya existe) con las agencias que elige. Puede chocar con «sin marketplace en el MVP» (especificación §35.26) |
| Reglas de cumplimiento integradas en el recruiting | Teamworks, con normas NCAA y solución oficial de la NAIA (VERIFICADO, teamworks.com/blog/naia-partnership) | **DIFFERENTIATE** | TGA avisa y cita la fuente; no certifica. Decide Gala (D4) |
| Procedencia de cada dato con fecha y fuente | Nadie lo enseña en su web pública (INFERIDO) | **DIFFERENTIATE** | Es la decisión 2 |
| Familia en el circuito, con informe, simulador de costes y declaración de tarifas | Las agencias lo hacen a mano (INFERIDO) | **DIFFERENTIATE** | Informe a un clic, PR #181 y D-11 |
| Vídeo de partidos y datos de eventos | Hudl Wyscout, SciSports (VERIFICADO) | **IGNORE** | No es nuestro juego. Basta enlazar vídeos |
| Puntuaciones que predicen el potencial o el valor de mercado | SciSports «SciSkill», TransferRoom «xTV» (VERIFICADO) | **IGNORE** | La especificación (§35) prohíbe predecir becas en el MVP. «Passport listo» mide la preparación del perfil, no el talento |
| Cobrar a la familia por visibilidad | NCSA (VERIFICADO, planes de pago para familias) | **IGNORE** | Va contra `VISIBILITY_PROMISE` |

### 3.5 Recomendaciones de precio (RECOMENDADO; la decisión es de Gala)

1. **No tocar los precios antes de 10 entrevistas.** Los precios actuales son razonables frente a ScoutPath. Lo que falta es la prueba, no un descuento.
2. En las entrevistas, preguntar tres cosas sencillas sobre el precio:
   - A partir de qué precio les parece caro.
   - A partir de qué precio les parece barato y sospechoso.
   - Cuántos usuarios necesitan.
3. **Probar dos cambios pequeños si las entrevistas lo piden** (HIPÓTESIS, decisión G5):
   - Subir el plan Agente a 40 atletas.
   - Subir el plan Agencia a 8 o 10 usuarios.
   - Los dos son reversibles: basta un cambio en `plan_catalog` en staging.
4. **Paquetes de familia:** que no se vendan cuando el atleta viene invitado por una agencia (decisión G2).

### 3.6 Cómo se vende: piloto fundador acompañado

El plan son 9 semanas (60 días). Ningún mensaje sale sin el visto bueno de Gala.

| Semana (días) | Qué se hace | Quién | Umbral para seguir |
|---|---|---|---|
| 1 (0–7) | Lista de 40 agencias con web pública en España y en Latinoamérica hispanohablante (en la investigación salieron al menos 10, sección 9). Guiones de entrevista. Demo con datos de ejemplo en `/preview`, sin caras reales ni menores reales | 01, 04 y 09 | Gala aprueba la lista y los guiones |
| 2–4 (8–30) | Entrevistas de 30 minutos, como pide la especificación en §11: de 8 a 12 agencias (objetivo de este plan: 10 a 12), de 4 a 6 entrenadores o universidades y de 3 a 5 atletas o familias | Gala, con preparación de 04 | Al menos la mitad de las agencias entrevistadas confirman el dolor de «Excel y familias» |
| 1–3 (0–21) | **Acciones L5 de Gala, con fecha límite el día 21 (12-01-2027):** Stripe en modo real, identidad legal en los textos, dominio de Resend verificado y **toda la puerta L5 de datos de abajo** (slice 30-7) | Gala, con preparación de 07, 08 y 00 | Cerrado antes de importar datos reales |
| 4–6 (22–45) | Prueba de 30 días e importación de su Excel hecha con ellas. **Si la puerta L5 no está cerrada, la prueba usa solo datos de ejemplo** | 10 y 05 | **Día 45:** al menos 5 pruebas iniciadas |
| 7–9 (46–60) | Pase a precio fundador el día 25 de cada prueba | Gala, con 08 | **Día 60:** al menos 3 agencias pagan |

**Puerta L5 antes de importar datos reales de atletas (BLOQUEADO, Gala; especificación §12):**

Tiene que cerrarse antes del día 22 (13-01-2027), dentro de la slice 30-7. Mientras no esté cerrada, cualquier prueba con agencias usa **solo datos de ejemplo**, nunca datos reales de atletas.
- Contrato de encargo de tratamiento (DPA) con cada agencia.
- Para cada uso de datos, quién es responsable y quién encargado del tratamiento.
- Base jurídica por finalidad.
- Evaluación de impacto (EIPD) donde haga falta. Probablemente para los datos de menores; lo decide la revisión legal.
- Consentimiento de padres o tutores para menores de 14 años en España cuando la base sea el consentimiento (especificación §12.1).
- Textos legales con la identidad de la empresa (decisión 7 de la PR #179).
- Stripe en modo real y el dominio de Resend verificado.

**Reglas para decidir (las mismas fechas en las secciones 6.5 y 7):**

| Resultado | Decisión |
|---|---|
| Menos de 5 pruebas el día 45 | Revisar el mensaje y la lista de agencias |
| Menos de 2 agencias pagan el día 60 | **REWORK** de precio, cliente o propuesta |
| 0 pruebas después de 12 entrevistas | **KILL** de la cuña «agencia». Volver a la fase de descubrimiento |

**Guion de entrevista con agencias (sin vender, solo escuchar):**
1. ¿Cuántos atletas llevas ahora? ¿Cuántos por persona?
2. Cuéntame el último atleta que se te complicó. ¿Qué pasó?
3. ¿Dónde guardas hoy cada proceso? Enséñamelo si puedes.
4. ¿Cada cuánto te pregunta una familia cómo va? ¿Qué le mandas?
5. ¿Qué datos de un atleta te piden las universidades y cuáles te cuesta probar?
6. ¿Cómo explicas a la familia lo que cobras? ¿Has oído hablar del riesgo NCAA de las tarifas ligadas a la beca?
7. ¿Qué herramienta pagas hoy? ¿Cuánto? ¿Qué echas de menos?
8. Si esto te ahorrara X horas a la semana, ¿a partir de qué precio te parecería caro?

**Guion corto con entrenadores o universidades (4–6 entrevistas):**
- ¿Cómo encuentras hoy atletas europeos?
- ¿Qué datos no te crees?
- ¿Publicarías lo que buscas y para quién?

**Guion corto con atletas o familias (3–5 entrevistas):**
- ¿Qué te preocupa del proceso?
- ¿Qué te gustaría recibir de la agencia?
- ¿Qué sabes de lo que pagas y por qué?

### 3.7 Bucles de crecimiento (INFERIDO; cada uno con su control de menores)

1. **De la agencia a la familia:**
   - La agencia importa e invita a sus atletas. Ya existen los eventos `athlete_invited`, `invite_opened` y `athlete_claimed` (VERIFICADO, `src/lib/events.ts`).
   - El atleta completa su Passport.
   - Si es menor, el tutor lo aprueba.
   - La familia recibe informes.
   - La familia recomienda la agencia a otras familias.
   - Control: sin aprobación del tutor, el Passport de un menor no se comparte.
2. **De la agencia a la universidad** (depende de G9):
   - La agencia comparte un Passport o una lista con un entrenador, que entra gratis.
   - La universidad verifica su organización y publica necesidades.
   - Con la opción (b) de G9, la recomendada, la universidad comparte cada necesidad con las agencias que elige, sin un listado abierto.
   - Solo si Gala eligiera la opción (c), otras agencias verificadas podrían sumarse sin invitación. Ese sería el efecto red de TransferRoom.
   - Control: solo las organizaciones revisadas ven a menores (PR #175).
3. **Del club al jugador:**
   - El club confirma datos y ve quién contacta a sus jugadores.
   - El club invita a más jugadores.
   - Control: el club nunca expone a un menor sin su tutor.

**Lo que no se hace:** spam de invitaciones, mensajes automáticos en nombre de la agencia sin su aprobación, ni rankings públicos de atletas.

### 3.8 Cómo se demuestra sin inventar

| Se hace | Nunca |
|---|---|
| Demo con datos de ejemplo, etiquetados «datos de ejemplo» | Testimonios inventados, «X becas conseguidas» sin dato, logos de universidades |
| Métricas medidas dentro de la app: tiempo hasta el primer informe, procesos actualizados por semana | Prometer resultados de beca o vender «atletas colocados» |
| Casos de estudio del piloto con permiso escrito de la agencia | Usar datos de menores en demos |
| Pruebas de seguridad con fecha en el centro de confianza (`/app/trust`): «175 tablas con control de acceso por fila a 04-12-2026; más de 500 pruebas automáticas de acceso, ejecutadas en una base de datos local desechable» | Decir que TGA certifica la elegibilidad NCAA (§49) |
| Reglas NCAA con enlace a la fuente oficial (`src/lib/domain/official-sources.ts`) | Citar cifras de competidores que no sean públicas |

---

## 4. Qué es más útil: priorización RICE

### 4.1 Cómo se puntúa (supuestos explícitos)

- **Alcance (R):** agencias del piloto que lo usarían en el trimestre. El máximo es 5: el objetivo de pruebas del día 45 (sección 6.5; HIPÓTESIS).
- **Impacto (I):** efecto en que la agencia pague o renueve. La escala es 3 masivo, 2 alto, 1 medio, 0,5 bajo y 0,25 mínimo.
- **Confianza (C):** 100 % si hay código y un dolor citado por competidores; 80 % si la evidencia es parcial o es PROMESA con el dolor claro; 50 % si es una hipótesis; 20 % si depende de terceros.
- **Esfuerzo (E):** semanas de trabajo de agente. S equivale a 1, M a 2, L a 4 y XL a 8.
- **Puntuación:** R × I × C ÷ E.

Estado de cada elemento:
- **REAL:** existe y funciona.
- **PARCIAL:** existe una parte.
- **PROMESA:** no existe todavía.

### 4.2 Backlog ordenado

| # | Elemento de la visión | Estado (evidencia) | Bloqueo | R | I | C | E | RICE |
|---|---|---|---|---|---|---|---|---|
| 1 | Importar Excel e invitar atletas | REAL (`portfolio-import.ts`, `csv-import.ts`, `xlsx-read.ts`; eventos de invitación) | Puerta L5 antes de usar datos reales (sección 3.6) | 5 | 2 | 100 % | 1 | **10** |
| 2 | Tablero de procesos (Agency OS kanban) | PARCIAL (`pipeline-board.ts`; PR #183 abierta) | — | 5 | 2 | 100 % | 1 | **10** |
| 3 | Informe para la familia en un clic | PARCIAL (`agent-report.ts` es lógica pura y solo usa procesos compartidos) | — | 5 | 2 | 80 % | 1 | **8** |
| 4 | «Hoy» de la agencia (centro de mando) | PARCIAL (`agent-home.ts`; PR #184 abierta) | Definiciones de la decisión 4 de #179 para sus indicadores | 5 | 3 | 80 % | 2 | **6** |
| 5 | Medición: North Star y eventos que faltan | PARCIAL (`src/lib/events.ts` define más de 80 eventos; `passport_completed` y `athlete_search_performed` no se registran en ningún sitio) | — | 5 | 1 | 100 % | 1 | **5** |
| 6 | Pantalla del permiso de exportación del atleta | PROMESA (falta la pantalla; `AUDITORIA_SPEC_V3.md`) | — | 5 | 1 | 80 % | 1 | **4** |
| 7 | Procedencia visible en cada dato del Passport | PARCIAL (niveles 1 y 3 hechos, nivel 2 parcial, nivel 4 mínimo y nivel 5 inexistente; PR #179, §2.1) | — | 5 | 2 | 80 % | 2 | **4** |
| 8 | «Qué falta antes de presentarlo» | PARCIAL (`athlete-360.ts`) | Decisión 4 de #179 («documento que falta») | 5 | 2 | 80 % | 2 | **4** |
| 9 | Simulador financiero | REAL (PR #181 fusionada el 21-12-2026; `netCost.ts`, `family-cost.ts`) | — (solo pulido) | 3 | 1 | 100 % | 1 | **3** |
| 10 | Accesibilidad WCAG 2.2 AA en las 6 pantallas clave | PARCIAL (sin auditoría reciente) | — | 5 | 0,5 | 100 % | 1 | **2,5** |
| 11 | Navegación v4 por rol | PARCIAL (`navigation.ts`, `CommandPalette.tsx`) | — | 5 | 1 | 80 % | 2 | **2** |
| 12 | Organization Intelligence (fichas de universidad con datos oficiales) | PARCIAL (`/app/universities`) | **`COLLEGE_SCORECARD_API_KEY` (L5)** | 4 | 1 | 80 % | 2 | **1,6** |
| 13 | Discover y ⌘K | PARCIAL (`talent-search.ts`, `CommandPalette.tsx`; en curso) | **G1** (deporte piloto) y **D1** (caso común) | 3 | 1 | 80 % | 2 | **1,2** |
| 14 | El club confirma datos (Club OS) | PARCIAL (`club_verified`, `/app/club`) | — | 3 | 1 | 80 % | 2 | **1,2** |
| 15 | Radar de oportunidades (necesidad publicada y aviso) | PARCIAL (`recruit/needs`, `opportunity-discovery.ts`) | **D3**, **G9** (§35.26) y universidades activas | 3 | 3 | 50 % | 4 | **1,1** |
| 16 | Gala IA para agencias (AI Workspace) | PARCIAL (sin clave responde solo con datos, `src/lib/integrations.ts`) | **`ANTHROPIC_API_KEY` (L5)** y 25 a 50 casos de prueba | 4 | 2 | 50 % | 4 | **1** |
| 17 | Centro de comunicación con controles de menores | PARCIAL (bandeja, `minor-guard.ts`; PR #180 sin fusionar) | Fusionar la PR #180 | 5 | 1 | 80 % | 4 | **1** |
| 18 | Línea de carrera (Career Timeline) | PARCIAL (tabla `athlete_career`) | — | 3 | 1 | 50 % | 2 | **0,75** |
| 19 | Conectores (Gmail, Calendar) | PARCIAL (solo exporta calendario, `ics.ts`) | OAuth con terceros (L4 o L5) | 3 | 1 | 50 % | 4 | **0,4** |
| 20 | Recruiting Case común | PROMESA (hay tres procesos separados, `AUDITORIA_SPEC_V3.md`) | **D1** | 5 | 1 | 50 % | 8 | **0,3** |
| 21 | Global Sports Data (federaciones, búsqueda universal) | PROMESA | **Licencias de datos y revisión legal (L5)**, RGPD, menores | 5 | 2 | 20 % | 8 | **0,25** |
| 22 | Video Studio | PROMESA (solo enlaces a vídeos) | — | 3 | 1 | 50 % | 8 | **0,2** |
| 23 | Talent Graph y mapa de relaciones | PROMESA | — | 3 | 0,5 | 50 % | 8 | **0,1** |
| 24 | Cola de compliance | PROMESA (`AUDITORIA_SPEC_V3.md`) | **D7** | 1 | 1 | 50 % | 4 | **0,1** |
| 25 | Brand OS y colaboraciones | PARCIAL (`brand-offers.ts`) | **Validación legal (L5)** | 0 | — | — | — | **0** |

**Lectura (INFERIDO):**
- Lo más útil ya está medio hecho: importar, tablero, informe para la familia y «Hoy». Toca terminarlo y pulirlo, no inventar nada nuevo.
- La navegación v4 puntúa bajo en RICE, pero va en los primeros 30 días por dos razones: Gala la pidió y cada demostración del piloto depende de que el menú se entienda. Es barata y reversible.
- Lo más vistoso de la visión (Talent Graph, Video Studio, Global Sports Data) es lo menos útil para conseguir las primeras 3 agencias.

### 4.3 La hoja de ruta de la visión, reordenada (RECOMENDADO)

**Orden de la visión:** Foundation audit, Sports Data, Passport + Discover, Agency OS, Financial, AI, Ecosystem.

**Orden propuesto:**

| Paso | Qué es | Estado o motivo |
|---|---|---|
| 1 | Foundation | Hecha en su mayor parte (VERIFICADO): auditoría y slices de seguridad 1 a 3 con las migraciones `20270104000100`, `20270104000200` y `20270105000100` |
| 2 | Agency OS y confianza del Passport | Es lo que se vende |
| 3 | Financial | **Hecho:** PR #181 fusionada el 21-12-2026. Solo queda pulido |
| 4 | Discover | Necesita el deporte piloto (G1) y D1 |
| 5 | AI | Necesita la clave L5 y los casos de prueba |
| 6 | Sports Data | Necesita licencias L5 |
| 7 | Ecosystem | Clubes; las marcas tras la validación legal |

**Por qué:**
- Los datos deportivos de terceros son la barrera a largo plazo.
- Pero sin agencias no hay nada que enriquecer, y meterlos exige contratos y revisión legal (L5).

---

## 5. Cómo organizarlo y estructurarlo

### 5.1 Principios (RECOMENDADO)

1. **Como máximo 6 entradas de primer nivel por rol.** El tope de la visión es 7; aquí ninguno pasa de 6. Lo demás va en pestañas dentro de cada entrada.
   - La agencia tiene 5 entradas hasta la slice 60-1 (Informes) y 6 después.
   - El Club tiene 3 (Hoy, Plantilla, Mensajes) hasta la slice 90-6.
2. **«Hoy» es el centro de mando de cada rol.** Responde tres preguntas: qué ha cambiado, qué tengo que hacer y qué está en riesgo.
3. **⌘K (Ctrl+K en Windows) busca todo:** atletas, universidades, procesos, herramientas y ajustes.
   - Ya existe (VERIFICADO, `src/app/app/CommandPalette.tsx`).
4. **Un solo sitio de Ajustes,** en el menú de usuario: perfil, organización, equipo y permisos, plan y facturación, privacidad y confianza, tema claro u oscuro, idioma y verificación.
5. **No se cambia ninguna URL en v4.** Solo cambian etiquetas y agrupación, así que es reversible.
   - Si una URL tuviera que cambiar algún día, se usaría `src/lib/domain/legacy-routes.ts` para redirigir.
6. **Lo que es PROMESA no aparece en el menú hasta que su slice esté fusionada.** Lo pausado tampoco aparece en ⌘K para usuarios externos.
7. **Con varios roles, un selector de rol** («Estás como: Agencia ▾») en lugar de mezclar menús. Hoy `withOtherRoles` los mezcla (VERIFICADO). Es HIPÓTESIS que el selector confunda menos; hay que validarlo con 3 usuarios.

### 5.2 Navegación objetivo por rol

Lo que va entre corchetes no aparece en el menú hasta que su slice esté fusionada (principio 6).

| Rol | Menú de primer nivel |
|---|---|
| **Agencia** | Hoy · Atletas · Procesos · Oportunidades · Mensajes · [Informes: slice 60-1] |
| **Atleta** (5) | Hoy («Mi camino») · Mi Passport · Oportunidades · Mi proceso · Mensajes |
| **Familia** (5) | Hoy · Su proceso · Costes · Aprobaciones · Mensajes |
| **Universidad o entrenador** (5) | Hoy · Buscar atletas · Candidatos · Necesidades y plazas · Mensajes |
| **Club o academia** (modo nuevo, separado del universitario) | Hoy · Plantilla · Mensajes · [Pruebas y eventos y Quién contacta: slice 90-6] |
| **Marca** (en pausa; solo organizaciones marcadas) | Hoy (Campañas) · Talento (solo adultos) · Listas · Mensajes |
| **Operación (Gala)** (6) | Hoy · Verificación · Seguridad y menores · Soporte · Sistema · Negocio |

En Operación:
- «Hoy» sigue siendo el panel actual hasta que la slice 60-8 lo convierta en una cola única.
- «Sistema» es `/app/admin/ops`: interruptores de apagado, salud y trabajos programados. Se mantiene siempre visible.

**Pestañas dentro de cada entrada principal:**

- **Agencia:**
  - Atletas: Mis atletas, Importar, Invitar, Buscar talento, Listas.
  - Procesos: Tablero, Interés recibido, Equipo.
  - Oportunidades: Para un atleta, Trials, Universidades, Comparar, Contactos y [Necesidades publicadas (Radar): D3, G9 y slice 90-1].
  - Informes, cuando exista: Informes a familias, Exportaciones, Indicadores.
- **Atleta:**
  - Mi Passport: Perfil, Vídeo, Verificaciones, Compartir, Mi agencia.
  - Oportunidades: Para ti, Becas, Universidades, Mi lista, Comparar, Costes.
  - Mi proceso: Procesos, Solicitudes, Ofertas, Documentos, Peticiones, Plazos, Plan.
- **Familia:**
  - Su proceso: Estado, Informes de la agencia, Universidades y oportunidades, Ofertas, Documentos, Plan.
  - Aprobaciones: Pendientes, Peticiones, Compartir, Seguridad.
- **Universidad:**
  - Buscar atletas: Buscar, Listas, Comparar.
  - Candidatos: Tablero, Solicitudes, Tareas.
  - Necesidades y plazas: Necesidades, Publicadas, Nueva, Pruebas.
- **Operación:**
  - Seguridad y menores: Confianza y Moderación.
  - Negocio: Panel North Star, Analítica, Lista de espera, Difusión, Global.

**Herramientas comunes** (⌘K y enlaces de contexto, nunca en el primer nivel):
- Gala IA.
- Simulador de costes.
- Centro de ayuda.

### 5.3 Destino de cada elemento y ruta actual

Base: elementos de `src/lib/domain/navigation.ts` y las 84 páginas de `src/app/app`.

**Decisiones posibles:**
- **Mantener.**
- **Renombrar:** solo cambia la etiqueta.
- **Mover:** cambia de agrupación.
- **Fusionar:** se une con otro elemento.
- **Ocultar:** sale del menú; la URL sigue funcionando.
- **Eliminar:** se borra código muerto.

| Elemento o ruta actual | Rol | Decisión | Destino en v4 | Motivo |
|---|---|---|---|---|
| Hoy `/app` | Todos | Mantener | Hoy, el centro de mando del rol | Principio 2 |
| Atletas `/app/portfolio` y Mis atletas | Agencia | Mantener | Atletas › Mis atletas | — |
| `/app/portfolio/[athleteId]` | Agencia | Mantener | Ficha 360 del atleta | — |
| Buscar talento `/app/discover` | Agencia y marca | Mantener | Atletas › Buscar talento; Marca › Talento (solo adultos) | — |
| Listas `/app/lists` | Agencia y marca | Mantener | Atletas › Listas | — |
| `/app/invitar` | Agencia y otros | Mover | Agencia: Atletas › Invitar. Otros: menú de usuario | Invitar es parte de trabajar la cartera |
| Procesos `/app/pipeline` y Tablero | Agencia | Mantener | Procesos › Tablero | — |
| `/app/pipeline/[id]` | Agencia | Mantener | Detalle del proceso | — |
| `/app/pipeline/interes` | Agencia | Mantener | Procesos › Interés recibido | — |
| Equipo `/app/pipeline/team` | Agencia | Mantener | Procesos › Equipo | — |
| Universidades y coaches `/app/contacts` | Agencia | Mover y renombrar | Oportunidades › Contactos | Es su agenda de universidades, no un proceso |
| Oportunidades `/app/opportunities/discover` y Buscar para un atleta | Agencia | Mantener | Oportunidades › Para un atleta | — |
| Trials `/app/portfolio/trials` | Agencia | Mantener | Oportunidades › Trials | — |
| Universidades `/app/universities`, `[id]` y Comparar `/app/universities/compare` | Agencia, atleta y familia | Mantener | Agencia y atleta: Oportunidades › Universidades y Comparar. Familia: Su proceso › Universidades y oportunidades (solo lectura) | — |
| Radar de necesidades (nuevo) | Agencia | Ocultar hasta D3, G9 y slice 90-1 | Oportunidades › Necesidades publicadas | Principio 6 |
| Agencia `/app/organization` (en «Más») | Agencia | Mover | Ajustes › Agencia | Principio 4 |
| `/app/organization/automatizaciones` | Agencia | Mover | Ajustes › Automatizaciones | — |
| Informes (nuevo) | Agencia | Nuevo, visible con la slice 60-1 | Usa `agent-report.ts`, `reports.ts` y `crm-export.ts` | Principio 6 |
| Mi perfil `/app/athlete/passport` | Atleta | Renombrar | Mi Passport | Nombre del producto |
| `/app/athlete/passport/preview` | Atleta | Mantener | Mi Passport › Vista previa | — |
| «Mi camino» `/app/athlete` | Atleta | Mantener | Es la página «Mi camino», con el siguiente paso y los plazos según el año (VERIFICADO, `src/app/app/athlete/page.tsx`). Es el «Hoy» del atleta. Fusionarla con `/app` cuando se rediseñe | No es un alias: tiene contenido propio |
| `/app/share` | Atleta y familia | Mover | Atleta: Mi Passport › Compartir. Familia: Aprobaciones › Compartir (el tutor aprueba lo que comparte un menor) | — |
| `/app/agents` | Atleta | Renombrar | Mi Passport › Mi agencia | Mandato visible |
| `/app/collaborations` (adultos) | Atleta | Ocultar | — | La marca está en pausa |
| Campañas para adultos (en Oportunidades) | Atleta | Ocultar | — | La marca está en pausa |
| Oportunidades `/app/opportunities` y `[id]` | Atleta y familia | Mantener | Atleta: Oportunidades. Familia: Su proceso › Universidades y oportunidades (solo lectura) | — |
| `/app/match` y `[kind]/[id]` | Atleta | Renombrar | Oportunidades › Para ti, con la nota «encaje del perfil, no probabilidad de beca» | §35, sin predicción |
| Becas (en Oportunidades) | Atleta | Mantener | Oportunidades › Becas | — |
| `/app/shortlist` | Atleta | Renombrar | Oportunidades › Mi lista | — |
| Mi proceso `/app/process` y `[id]` | Atleta | Mantener | Mi proceso › Procesos | — |
| `/app/applications` | Atleta y universidad | Mover | Atleta: Mi proceso › Solicitudes. Universidad: Candidatos › Solicitudes | — |
| `/app/offers` | Atleta y familia | Mover | Atleta: Mi proceso › Ofertas, con enlace al simulador. Familia: Su proceso › Ofertas, con enlace a Costes | — |
| `/app/documents` | Atleta y familia | Mover | Atleta: Mi proceso › Documentos. Familia: Su proceso › Documentos | — |
| `/app/requests` | Atleta y familia | Mover | Atleta: Mi proceso › Peticiones. Familia: Aprobaciones › Peticiones | — |
| `/app/plan` y los plazos del atleta | Atleta y familia | Mover | Atleta: Mi proceso › Plan y Plazos. Familia: Su proceso › Plan | — |
| Hoy `/app/family` | Familia | Mantener | Hoy | — |
| Su proceso | Familia | Mantener | Su proceso, más los informes de la agencia | — |
| Costes `/app/family/costs` | Familia | Mantener | Costes (simulador, PR #181) | — |
| Aprobaciones `/app/family/approvals` | Familia | Mantener | Aprobaciones › Pendientes | — |
| `/app/family/safety` | Familia | Renombrar | Aprobaciones › Seguridad | — |
| Hoy `/app/recruit` | Universidad | Mantener | Hoy | — |
| Buscar atletas `/app/recruit/discover` | Universidad | Mantener | Buscar atletas › Buscar | — |
| `/app/recruit/shortlists` y `[id]`, `/app/recruit/compare` | Universidad | Mantener | Buscar atletas › Listas y Comparar | — |
| Procesos `/app/recruit/candidates` y `[athleteId]` | Universidad | Renombrar | Candidatos › Tablero | «Proceso» ya significa otra cosa en la agencia |
| `/app/recruit/tasks` | Universidad | Mover | Candidatos › Tareas | — |
| Becas y pruebas `/app/opportunities?view=mine` | Universidad | Renombrar | Necesidades y plazas › Publicadas | Habla en su idioma |
| `/app/recruit/needs` | Universidad | Mover | Necesidades y plazas › Necesidades | Alimentará el Radar si Gala lo aprueba (G9) |
| `/app/opportunities/new` | Universidad | Mantener | Necesidades y plazas › Nueva | — |
| `/app/recruit/trials` | Universidad | Mover | Necesidades y plazas › Pruebas | — |
| Organización y verificación (en «Más») | Universidad | Mover | Ajustes, con aviso en Hoy hasta estar verificada | — |
| Club para entrenadores `/app/club` | Club | Mover | Modo Club › Plantilla | El club no es una universidad |
| Hoy y Campañas `/app/campaigns`, `[id]`, `new` | Marca | Ocultar | Solo para organizaciones marcadas | Pausa legal |
| Verificación `/app/admin` | Operación | Mantener | Verificación | — |
| Cumplimiento `/app/admin/ops` | Operación | Renombrar y mantener visible | «Sistema»: interruptores de apagado, salud, trabajos programados y aprobaciones | Son herramientas de operación, no una cola |
| Cola única (nueva) | Operación | Nuevo, slice 60-8 | Hoy de operación | Hasta entonces, Hoy es el panel actual |
| Confianza `/app/admin/safety` y Moderación `/app/admin/moderacion` | Operación | Fusionar | Seguridad y menores | — |
| Soporte `/app/admin/soporte` | Operación | Mantener | Soporte | — |
| `/app/admin/global`, `difusion`, `lista-de-espera`, `panel` y `analytics` | Operación | Fusionar | Negocio | — |
| Mensajes `/app/inbox`, `[id]` y `nuevo` | Todos | Mantener | Mensajes | — |
| `/app/notifications` | Todos | Mover | Campana en la cabecera, fuera del menú | — |
| TOOLS: Gala IA `/app/ia` | Todos | Mover | ⌘K y botones de contexto («Redactar con Gala IA»). Fuera del menú hasta tener la clave | Sin clave solo responde con datos |
| TOOLS: Calculadora `/app/calculator` | Todos | Renombrar y mover | «Simulador de costes». Familia › Costes; Atleta › Oportunidades › Costes; ⌘K | — |
| TOOLS: Centro de información `/app/guia` y `[slug]` | Todos | Renombrar | «Centro de ayuda», en el menú de usuario y en ⌘K | — |
| PAUSED: `/app/news`, `/app/showcase` y `/app/academia` | Todos | Ocultar | También fuera de ⌘K para externos; solo admin | No enseñar promesas |
| ACCOUNT: `/app/billing` | Todos | Mover | Ajustes › Plan y facturación | — |
| ACCOUNT: `/app/trust` | Todos | Mover | Ajustes › Privacidad y confianza, donde va el permiso de exportación | — |
| ACCOUNT: `/app/support` | Todos | Mover | Centro de ayuda › Soporte | — |
| ACCOUNT_EXTRA: `/precios` | Todos | Mover | Menú de usuario › Planes | — |
| ACCOUNT_EXTRA: `/app/settings` | Todos | Mantener | Ajustes | — |
| `/app/verify`, `email` y `start` | Organizaciones | Mantener | El flujo de verificación sigue igual | — |
| `/app/sin-acceso` | Todos | Mantener | Página del sistema | — |
| `PERSONAL_SERVICES` y `WORKSPACE_HOME` | — | Mantener | Se usan en `src/app/app/page.tsx:11,144,146` (VERIFICADO) | No es código muerto |
| `NETWORK_SERVICES`, `OPPORTUNITY_SERVICES`, `TOOL_SERVICES`, `COMMON_SERVICES`, `ACCOUNT_SERVICES` y `LEARN_SERVICES` | — | Eliminar | — | Una búsqueda del 22-12-2026 no encuentra quién los use fuera de `navigation.ts`. 05 lo confirma con `navigation.test.ts` antes de borrar |
| Mezcla de menús `withOtherRoles` | Varios roles | Mantener la lógica | Selector de rol en la cabecera | Principio 7 |

### 5.4 Los nombres explicados en castellano llano

| Nombre | Qué es, en llano | Dónde se usa |
|---|---|---|
| **TGA** (The Gala Alliance) | La plataforma | Marca |
| **Passport** | El perfil verificable del atleta: sus datos, cada uno con su procedencia | Producto y menú («Mi Passport») |
| **Passport listo** (Recruiting Readiness) | Qué parte del perfil está preparada, de 0 a 100. **No** mide talento ni probabilidad de beca. Ya está así en `src/lib/domain/readiness.ts` (VERIFICADO) | Dentro del Passport |
| **Agency OS** | El espacio de trabajo de la agencia | Web pública y precios. En el menú se ve como Hoy, Atletas, Procesos… |
| **University OS / Coach OS** | El espacio de la universidad o del entrenador | Web pública |
| **Club OS** | El espacio del club o de la academia | Web pública |
| **Family OS** | El espacio de la familia | Web pública. En la app se llama «Espacio familia» |
| **Brand OS** | El espacio de la marca (en pausa) | Nada hasta la validación legal |
| **Intelligence** (Recruiting, Scholarship, Organization…) | Pantallas que responden preguntas con datos y enseñan la fuente. **Nunca predicen ni deciden por nadie** | Subtítulos de las pantallas de análisis |
| **Gala IA** | El asistente: resume y redacta borradores con datos citados. **No inventa datos y no envía nada sin permiso** | ⌘K y botones «Redactar con Gala IA» |
| **Hoy** | El centro de mando de cada rol. En el atleta se llama «Mi camino» | Menú |
| **Radar de oportunidades** (Opportunity Radar) | Una universidad verificada comparte una necesidad y la agencia ve qué atletas suyos encajan. Su alcance, según lo que decida G9 | Oportunidades |
| **Proceso o caso** | Un atleta con una universidad concreta, de la introducción a la decisión (5 fases) | Procesos y Candidatos |
| **Declaración de tarifas** | La agencia declara que lo que cobra no depende de que el atleta consiga beca (D-11) | Propuesta de representación |

**RECOMENDADO:** el menú va en castellano llano y los nombres «OS» e «Intelligence» van en la web pública, en los precios y en los títulos secundarios.
- Los nombres «OS» venden a las agencias.
- «Hoy» y «Atletas» se entienden a la primera para una familia o un entrenador (INFERIDO).

### 5.5 Pantallas clave: qué tiene que verse arriba del todo

Es el encargo para el diseño de interfaz (03 UX/UI, con revisión de 06 QA).

**Reglas comunes:**
- Tema claro y oscuro. Ya existe `ThemeToggle` en `src/app/app/UserMenu.tsx` (VERIFICADO).
- Contraste AA.
- Foco visible.
- Cada gráfico tiene al lado una tabla con los mismos datos.
- Nada de animaciones que retrasen.
- Nada de estética genérica de IA: ni degradados morados ni efecto cristal.
- Estados obligatorios en cada pantalla: vacío, cargando, error y éxito.
- Se prueba a 360, 390, 768, 1024 y 1440 px.

1. **Hoy de la agencia (centro de mando)**
   - Arriba: «3 cosas que hacer ahora»: procesos vencidos, procesos sin movimiento desde hace más de 14 días y documentos que faltan.
   - Debajo: 8 indicadores que se pueden pulsar y abren listas filtradas (PR #179, fase 3).
     - «Universidad contactada» y «documento que falta» necesitan antes la decisión 4 de la PR #179.
   - Después: embudo por fase y, cuando exista la slice 60-1, la tarjeta «Informes pendientes para familias».
   - Vacío del primer día: un botón grande, «Importa tu Excel».
2. **Mi Passport**
   - Cabecera:
     - Foto, sin caras reales en las demos.
     - «Passport listo X %» y las 3 cosas que faltan.
     - «Mi agencia», con el mandato confirmado.
   - Cada dato lleva una etiqueta de procedencia, de N1 a N5 (sección 5.6), con fecha y fuente al pasar el ratón o al tocar.
   - Línea de carrera por temporadas y vídeo destacado.
3. **Buscar talento o Buscar atletas (Discover)**
   - Filtros a la izquierda.
   - Tabla con columnas configurables y orden. La búsqueda se puede guardar.
   - Cada resultado explica por qué aparece.
   - Solo muestra lo que el atleta permite ver. Los menores solo aparecen a organizaciones revisadas.
4. **Simulador de costes**
   - Año a año, con el origen de cada importe.
   - En euros, libras o dólares. La PR #181, fusionada el 21-12-2026, ya lo hace.
   - Gráfico interactivo con tabla alternativa.
   - Aviso fijo: «Es una estimación, no una oferta».
5. **Oportunidades**
   - «Para ti», con el encaje explicado.
   - Trials con su plazo.
   - Radar de necesidades publicadas por universidades verificadas, solo si Gala aprueba G9 y D3.
6. **Ficha 360 del atleta, vista por la agencia**
   - Passport y procesos.
   - «Qué falta antes de presentarlo».
   - Historial de contactos.
   - Botón «Enviar informe a la familia».
   - Estado de la declaración de tarifas con esa familia.

### 5.6 Datos: niveles, procedencia e identidad

**Niveles de dato (RECOMENDADO; política pendiente de la decisión G6):**

| Nivel | Qué entra | Regla |
|---|---|---|
| **Abierto** (Open) | Datos públicos oficiales con licencia que permite reutilizarlos: College Scorecard del Departamento de Educación de EE. UU., páginas públicas de normas | Se cita la fuente y la fecha. **Nunca datos de menores** |
| **Licenciado** (Licensed) | Datos de federaciones o proveedores con contrato | Solo con contrato firmado por Gala (L5), respetando los derechos sobre bases de datos de la UE y el RGPD |
| **Vinculado** (Linked) | Lo que aporta el atleta, el club o un documento, con consentimiento | El atleta o su tutor puede retirarlo. Si es menor, con su tutor |

**Procedencia de cada dato.** Une los nombres de la visión con los niveles de la PR #179, §2.1:

| Nivel | Etiqueta en pantalla | Estado (PR #179) |
|---|---|---|
| N1 | «Lo declara el atleta» (Athlete submitted) | VERIFICADO |
| N2 | «Documento verificado» (Document verified) | PARCIAL |
| N3 | «Confirmado por el club» (Club confirmed) | VERIFICADO |
| N4 | «Fuente oficial o federación» (Official / Federation verified) | MÍNIMO |
| N5 | «Revisión independiente» | NO EXISTE |

Cada dato guarda quién lo verificó, cuándo, con qué fuente y cuándo caduca. La PR #179 ya señala que hoy faltan la fecha, el verificador, la caducidad, el historial y la disputa.

**Identidad:**
- **Nunca se fusionan automáticamente dos atletas por el nombre.**
- El sistema propone coincidencias y una persona las confirma.
- La importación ya marca los duplicados como «Duplicado» (VERIFICADO, `src/lib/domain/portfolio-import.ts`).

**Gala IA (AI Sports Intelligence Engine):**
- Nunca inventa datos: cada frase cita el dato y su procedencia.
- Nunca envía nada sin la autorización de una persona.
- Va detrás de una capa propia de proveedor. Anthropic es el primero, pero se puede cambiar. Sin clave, sigue el modo «solo datos» que ya existe.
- Se mide el coste por resultado aceptado.
- No se activa sin 25 a 50 casos de prueba aprobados. GALA MONSTER OS pide una nota mínima de 90; es HIPÓTESIS que ese umbral sirva aquí hasta tener los casos.

---

## 6. Hoja de ruta 30/60/90 y métricas

Cada fila es **una PR pequeña y reversible**, salvo las acciones de Gala.

**Quién es quién en la tabla (agentes de GALA MONSTER OS):**

| Número | Agente |
|---|---|
| 00 | Chief of Staff |
| 01 | Market Intelligence |
| 02 | Product Strategy |
| 03 | UX/UI |
| 04 | Sales |
| 05 | Engineering |
| 06 | QA |
| 07 | Knowledge & AI Governance |
| 08 | Finance & Growth |
| 09 | Brand |
| 10 | Customer Success |

En la tabla, el primer número es el responsable de la entrega y QA es el revisor independiente.

### 6.1 Días 0 a 30 (22-12-2026 a 21-01-2027): cerrar, medir, ordenar y salir a vender

| ID | Slice (una PR) | Dueño, QA | Hecho cuando… | Métrica |
|---|---|---|---|---|
| **30-1** | Cerrar con revisión independiente las PR abiertas: #180 (canales con menores), #183 (tablero de procesos) y #184 (centro de mando de la agencia). La #181 (simulador) ya se fusionó el 21-12-2026 | 06, QA 05 | CI en verde (`app`, `rls`, `e2e`), revisión de alguien que no la escribió, fusión con merge commit | 0 PR de producto abiertas más de 7 días |
| **30-2** | Medición: registrar `passport_completed` y `athlete_search_performed`, añadir `report_shared_with_family` y `export_permission_granted`, y un panel North Star en `founder-bi.ts` separado por deporte, país y tipo de organización | 08 y 05, QA 06 | Eventos en staging con pruebas unitarias. El panel muestra 0 con honestidad, sin datos de ejemplo | Registrados los eventos de activación de 6.4 que ya tienen pantalla. `report_opened` llega con 60-1 y `club_data_confirmed` con 90-4 |
| **30-3** | Navegación v4 de la agencia y de operación: tabla 5.3 solo en etiquetas y agrupación, sin cambiar URLs, sobre el centro de mando en curso. Lo que no existe aún queda oculto | 03 y 05, QA 06 | `navigation.test.ts` y e2e en escritorio y móvil en verde. Ningún enlace roto. «Sistema» (`/app/admin/ops`) sigue visible | Clics hasta la tarea clave: importar, ver vencidos, enviar informe |
| **30-4** | Pantalla para que el atleta, o su tutor si es menor, elija qué grupos de datos se pueden exportar (`passport_field_policies.allow_export`, por atleta y grupo de datos) | 05, QA 06 y gobierno 07 | Pruebas negativas: sin permiso, ese dato sale oculto como «Sin permiso del atleta»; el permiso de un menor lo da su tutor | % de celdas «Sin permiso del atleta» en las exportaciones |
| **30-5** | Kit de venta fundador (L0): demo con datos de ejemplo en `/preview`, una página de resumen, los tres guiones de 3.6 y la lista de 40 agencias para que Gala la apruebe | 04 y 09, revisión de 00 | Gala aprueba el kit. **No se envía nada sin su OK** | Entrevistas agendadas: 10–12 agencias, 4–6 entrenadores y 3–5 familias |
| 30-6 (en curso) | Passport con la procedencia visible (fase 1 de la PR #179) | 05 y 03, revisión de 07 | Etiqueta, fecha y fuente en cada dato existente | % de datos con procedencia |
| **30-7 (Gala, L5)** | **Antes del día 21 (12-01-2027):** Stripe en modo real, identidad legal en los textos y dominio de Resend verificado, más la puerta L5 de datos completa: DPA con cada agencia, responsable o encargado por cada uso, base jurídica por finalidad, EIPD donde haga falta y consentimiento parental para menores de 14 años en España (sección 3.6) | Gala, con preparación de 07, 08 y 00 | Todo cerrado. Si no, nueva fecha escrita en 3.6, y las pruebas siguen solo con datos de ejemplo | Días desde el «sí» de una agencia hasta la primera factura |

**Sobre la slice 30-4:**
- **Cambia el comportamiento:** los archivos dejarán de ocultar los datos que el atleta permita.
- La versión por grupo de datos usa la tabla que ya existe.
- Si Gala quiere el permiso **por agencia**, también cambia el esquema. Sería L4, con QA (06) y gobierno (07).

### 6.2 Días 31 a 60 (hasta el 20-02-2027): la agencia, a fondo

| ID | Slice | Dueño, QA | Hecho cuando… | Métrica | Bloqueo |
|---|---|---|---|---|---|
| 60-1 | Informe a la familia en un clic, con versión para imprimir, y la entrada «Informes» en el menú | 05 y 03, QA 06 | Solo usa procesos compartidos, nunca notas internas (`agent-report.ts`). Registra `report_opened` | Informes enviados por agencia y mes | — |
| 60-2 | «Qué falta antes de presentarlo», asignación en bloque y embudo por fase (fase 3 de la PR #179) | 05, QA 06 | Pruebas sobre `athlete-360.ts` | Días hasta «listo para presentar» | **Decisión 4 de #179** («universidad contactada», «documento que falta») |
| 60-3 | Navegación v4 de atleta, familia, universidad y club, con el modo Club separado (Hoy, Plantilla y Mensajes) | 03 y 05, QA 06 | e2e de los 4 modos | Tareas resueltas sin ayuda en la prueba con 3 usuarios | — |
| 60-4 | Discover con explicación de cada resultado (fase 2 de la PR #179) | 05, QA 06 | Pruebas de que nunca muestra a un menor a una organización no revisada | Búsquedas que acaban en lista | **G1** (deporte piloto) y **D1** |
| 60-5 | Línea de carrera v1 a partir de `athlete_career` | 05 y 03, QA 06 | Cada temporada con su procedencia | % de Passports con 2 o más temporadas | — |
| 60-6 | Auditoría WCAG 2.2 AA de las 6 pantallas de 5.5 | 06 | Informe con fallos por gravedad y 0 graves abiertos | Fallos graves abiertos | — |
| 60-7 | Repaso de la puerta L5 tras el primer mes con datos reales: conservación y borrado, derechos de las personas y transferencias internacionales (especificación §12.2). La puerta en sí se cierra antes, en 30-7 | 07 y 08 preparan; decide Gala | Documento revisado por Gala y, si hace falta, por un abogado | Usos de datos con base jurídica escrita | **L5, Gala** |
| 60-8 | Hoy de operación como cola única por urgencia (verificación, seguridad y soporte). «Sistema» sigue aparte y visible | 05 y 03, QA 06 | Los casos con menores salen arriba. Ningún caso se pierde respecto a las colas actuales | Tiempo hasta la primera respuesta | — |

### 6.3 Días 61 a 90 (hasta el 22-03-2027): red, IA con base y revisión del gate

| ID | Slice | Dueño, QA | Hecho cuando… | Métrica | Bloqueo |
|---|---|---|---|---|---|
| 90-1 | Radar de oportunidades v0, según la opción (b) de G9: una universidad verificada comparte una necesidad con las agencias que elige, y cada una de esas agencias ve qué atletas suyos encajan | 05 y 02, QA 06 | Pruebas negativas: una universidad no ve atletas que no le corresponden y los menores van con control | Necesidades con al menos 1 candidato en 7 días | **D3**, **G9** y universidades activas |
| 90-2 | Capa de proveedor de IA y 25 a 50 casos de prueba de Gala IA para agencias | 07 y 05, QA 06 | Los casos de prueba pasan el umbral (sección 5.6). Nada se envía sin aprobación | % de borradores aceptados sin cambios | **`ANTHROPIC_API_KEY` (L5)** |
| 90-3 | Fichas de universidad con datos oficiales importados | 05, QA 06 | Cada cifra con fuente y fecha | Universidades con ficha completa | **`COLLEGE_SCORECARD_API_KEY` (L5)** |
| 90-4 | El club confirma datos: flujo que da «Confirmado por el club» | 05 y 03, QA 06 | Queda registrado quién confirmó y cuándo. Registra `club_data_confirmed` | Datos en N3 o superior | — |
| 90-5 | Política de niveles de dato (Abierto, Licenciado, Vinculado), para revisión legal | 07, revisión legal | Documento listo para que Gala lo lleve a un abogado | — | **G6, L5** |
| 90-6 | Club: «Quién contacta a mis jugadores» y «Pruebas y eventos» | 05 y 03, QA 06 | El club solo ve contactos de sus jugadores; con menores, solo lo que el tutor permite | Clubes que lo abren cada semana | — |
| 90-7 | **Revisión del gate del día 90** | 00, con Devil's Advocate | Decisión CONTINUE, REWORK, PAUSE o KILL según 6.5 | — | — |

### 6.4 Métricas

**North Star: «Atletas en movimiento».**
- Qué cuenta: atletas con al menos un proceso que ha cambiado de fase, o con un contacto registrado, en los últimos 30 días.
- Condición: que estén dentro de una agencia que paga o que está en prueba.
- Por qué esta y no otra:
  - Recoge el valor para la agencia, que trabaja.
  - Recoge el valor para el atleta, cuyo proceso está vivo.
  - Recoge la red, porque las universidades responden.
  - No se puede inflar con registros vacíos.
- Línea base: **0** (VERIFICADO: 0 organizaciones y 0 perfiles en staging a 04-12-2026).

**Siempre separada por:**
- Deporte.
- País del atleta.
- Tipo de organización: agencia, universidad (NCAA D1, D2 y D3, NAIA, NJCAA) o club europeo.
- Si el atleta es menor o adulto.

**Métricas de control (no se pueden empeorar para subir la North Star):**
- Incidentes con menores: **0**.
- Datos exportados sin permiso: **0**.
- % de datos que solo están en N1: tiene que bajar.
- Agencias sin declaración de tarifas: **0**.
- Tiempo de verificación de organizaciones: HIPÓTESIS de una mediana por debajo de 48 h.

**Activación por rol.** Los eventos de la columna «Evento» ya existen en `src/lib/events.ts` (VERIFICADO), salvo los marcados «nuevo».

| Rol | Activado cuando… (en sus primeros 14 días) | Evento |
|---|---|---|
| Agencia | Importa 10 o más atletas, crea 5 o más procesos y envía 1 informe a una familia | `athlete_invited`, `recruiting_process_started`, `report_shared_with_family` (nuevo, 30-2) |
| Atleta | Reclama su perfil, llega a «Passport listo» del 70 % o más, tiene 1 verificación y decide qué datos se exportan | `athlete_claimed`, `passport_completed` (existe pero no se registra; 30-2), `verification_requested`, `export_permission_granted` (nuevo, 30-2 y 30-4) |
| Familia o tutor | Firma la declaración de tutor y abre 1 informe o proceso | `guardian_attested`, que se registra al firmar la declaración de tutor (`src/app/actions/guardian.ts:14-23`). No `trial_consent_approved`, que solo cubre la aprobación del tutor para una prueba. Y `report_opened` (nuevo, 60-1) |
| Universidad o entrenador | Organización verificada, y además 1 necesidad publicada o 3 atletas en lista, y 1 contacto aceptado | `recruiting_need_created`, `athlete_shortlisted`, `contact_accepted` |
| Club o academia | Confirma datos de 5 o más jugadores | `club_data_confirmed` (nuevo, 90-4) |
| Operación | Cola del día vacía al final de la jornada (HIPÓTESIS: antes de las 18:00) | `support_case_opened` y estados de las colas |

### 6.5 Objetivos (HIPÓTESIS, para medir, no previsiones)

Son los mismos umbrales de las secciones 3.6 y 7.

| Día (fecha) | Indicador | Objetivo |
|---|---|---|
| 30 (21-01-2027) | Entrevistas hechas | 10–12 agencias, 4–6 entrenadores y 3–5 familias |
| 45 (05-02-2027) | Pruebas de agencia iniciadas | 5 o más |
| 60 (20-02-2027) | Agencias que pagan | 3 o más (menos de 2 significa REWORK) |
| 90 (22-03-2027) | Atletas en movimiento | 150 |
| 90 | Universidades con 1 necesidad publicada | 1 o más, si G9 lo permite |
| Siempre | Incidentes con menores | 0 |

**Lo que estos números significan en dinero (INFERIDO a partir de los precios VERIFICADOS):**
- 3 agencias fundadoras suponen entre 141 y 357 € al mes.
- 15 agencias fundadoras, con 10 en el plan Agente y 5 en el plan Agencia, suponen unos 1.065 € al mes.
- **El piloto sirve para probar, no para ganar dinero.** El negocio depende de pasar a precio de lista (v4) después de las 15 plazas fundadoras y de la red con universidades.
- El coste de infraestructura (Cloudflare y Supabase) no está en el repositorio. 08 lo calculará con las facturas reales.

---

## 7. Devil's Advocate

| # | Cómo puede fallar | Señal temprana | Detonante para parar o cambiar |
|---|---|---|---|
| 1 | **Las agencias no pagan software.** Son pequeñas y les basta con WhatsApp y Excel | Menos de la mitad de las agencias entrevistadas reconocen el dolor; menos de 5 pruebas el día 45 | Menos de 2 agencias de pago el día 60 (20-02-2027): **REWORK** de la cuña |
| 2 | **Conflicto de canal:** TGA vende Core, Elite y Signature a familias y compite con su propio cliente | Una agencia pregunta «¿vais a hablar con mis familias?» | Una sola baja de agencia por este motivo: decisión G2 inmediata |
| 3 | **Arranque en frío de dos lados:** sin universidades activas, el Radar está vacío y la agencia no ve la red. Además, el Radar puede chocar con la especificación (§35.26) | Necesidades publicadas: 0 el día 60 | La agencia tiene que tener valor sola. Si no lo tiene, **REWORK** de la propuesta |
| 4 | **Dispersión:** 84 páginas, 6 modos y 175 tablas para 0 usuarios; se construye todo a la vez | PR sobre elementos PROMESA antes de la primera agencia que paga | Más del 20 % del trabajo en PROMESA: **PAUSE** de esas PR |
| 5 | **Incidente con un menor**, como un contacto sin tutor | Cualquier mensaje a un menor sin consentimiento en los registros | Cualquier caso P0: congelar cambios y avisar a Gala ya |
| 6 | **Datos o tarifas sin base legal:** importar datos de agencias sin la puerta L5 de 3.6, datos de terceros sin licencia, o agencias con tarifas ligadas a la beca (bylaws NCAA 12.02.1 y 12.3.3). Para las tarifas, la investigación está hecha (D-11, PR #104); falta la validación legal | Se pide importar antes de la puerta L5; una agencia se niega a firmar la declaración de tarifas | Datos reales sin DPA o sin base jurídica: **PAUSE** y revisión legal (L5). Agencia sin declaración: no se activa. Hoy solo lo impide el formulario; que lo impida también la base de datos sería un cambio L4 |
| 7 | **Dependencia de la fundadora:** Gala lo hace todo; los agentes construyen y nadie vende | Horas de Gala en producto frente a horas en ventas | Menos de 5 entrevistas el día 30: **PAUSE** de la construcción nueva |
| 8 | **Respuesta del competidor:** ScoutPath ya vende casi lo mismo, a 199 € y al mismo público | Ventas perdidas que citan a ScoutPath | 2 o más pérdidas frente a ScoutPath: rehacer la diferenciación (confianza, menores, familia) |
| 9 | **La IA promete de más:** inventa datos, depende de un solo proveedor o dispara el coste | Casos de prueba por debajo del umbral | Cualquier dato inventado en producción: apagar la IA y volver a «solo datos» |
| 10 | **No se puede cobrar aunque haya demanda:** Stripe en modo test, Resend sin verificar, identidad legal pendiente | La slice 30-7 no está hecha el día 21 (12-01-2027) | Más de 14 días desde el «sí» de una agencia hasta la factura: escalar a Gala como L5 y retrasar los umbrales de 3.6 |

**Veredicto: FRAGILE.**
- La base técnica es fuerte: seguridad, RLS y lógica de dominio probada.
- Pero la demanda no está validada, ScoutPath ocupa el mismo nicho a un precio parecido y cobrar está bloqueado por tareas L5 pendientes.
- **Pasa a ROBUST si se cumplen tres condiciones:**
  - Día 60 (20-02-2027): 3 o más agencias pagan.
  - Día 90 (22-03-2027), cuando ya exista el Radar (90-1): 1 o más universidades responden a una necesidad, si G9 lo permite.
  - Siempre: 0 incidentes con menores.

---

## 8. Decisiones que necesita Gala

**Nuevas decisiones de este documento (G1 a G9).** Las tres primeras desbloquean el piloto.

| # | Decisión | Opciones | Recomendación | Consecuencia |
|---|---|---|---|---|
| **G1** | Deporte y país del piloto. Amplía la decisión 2 de la PR #179 | (a) Fútbol en España. (b) Fútbol, tenis y atletismo en España. (c) Todos los deportes | **(a), o (a) más un deporte que Gala ya conozca** | Discover, las demos y las entrevistas se enfocan. Con (c) se dispersa todo |
| **G2** | Paquetes de pago para familias (Core 247 €, Elite 497 €, Signature) frente a las agencias | (a) Mantenerlos. (b) Ocultarlos cuando el atleta viene de una agencia y venderlos solo a familias sin agencia. (c) Convertirlos en un extra que paga la agencia | **(b)** | Quita el conflicto de canal. Signature sigue separado, como plantea la decisión 3 de la PR #179 |
| **G3** | Portada: ¿camino de agencia primero? Amplía la decisión 1 de la PR #179 | (a) Atleta primero («Que te vean»). (b) Doble entrada con «Soy agencia» como botón principal. (c) Solo agencias | **(b)** | Alinea la web con quien paga sin perder la voz del atleta. Hay que alinear la PR #148 (web «Estadio») antes de fusionarla |
| G4 | Mandato «un atleta, una agencia», confirmado por el atleta o su tutor | (a) Obligatorio. (b) Opcional. (c) Sin mandato | **(a)** | Confianza para las universidades. Hay que decidir qué pasa con atletas que hoy tienen dos agencias |
| G5 | Ajustes de precio tras las entrevistas | (a) Ninguno. (b) Agente con 40 atletas. (c) Agencia con 8 a 10 usuarios | **Decidir después de 10 entrevistas** | Reversible en staging |
| G6 | Política de niveles de dato y fuentes de terceros | (a) Solo Abierto y Vinculado durante 12 meses. (b) Negociar ya licencias con federaciones | **(a)** | Menos riesgo legal. «Sports Data» queda en el paso 6 |
| G7 | Marca en pausa 90 días | (a) Pausa. (b) Seguir | **(a)** | Menos riesgo legal y menos dispersión |
| G8 | IA con más de un proveedor | (a) Capa propia que permita cambiar de proveedor. (b) Atada a uno solo | **(a)** | Cumple el «sin depender de un solo proveedor» de la visión |
| **G9** | Radar de oportunidades frente a la especificación §35.26 («No implementes marketplace… en el MVP») | (a) No hacer el Radar en el MVP. (b) Radar limitado: necesidades privadas que una universidad comparte con agencias concretas, sin listado abierto. (c) Radar abierto a todas las agencias verificadas | **(b)**, y revisarlo en el gate del día 90 | (a) quita el bucle 2 de 3.7. (c) es un marketplace y cambia la especificación |

**Decisiones abiertas de la auditoría (`AUDITORIA_SPEC_V3.md`, D1 a D7):**

| # | Decisión | Opciones | Recomendación | Consecuencia |
|---|---|---|---|---|
| D1 | Recruiting Case común | (a) Una entidad común de la que cuelgan los tres procesos. (b) Un enlace ligero entre los tres | **(b) ahora y (a) después del gate del día 90** | Sin una reestructuración grande antes de tener usuarios. Bloquea la slice 60-4 |
| D2 | Cómo existe el scout independiente | Cuenta individual, tipo de organización nuevo o rol dentro de una organización | **Aplazar 90 días** | No es la cuña |
| D3 | Qué ve cada rol institucional, sobre todo los menores | Matriz rol × bloque de datos | **Los menores, solo para roles con contacto y en organizaciones revisadas** | Desbloquea el Radar (90-1) |
| D4 | Las reglas NCAA, ¿bloquean o avisan? | (a) Bloquear con fuente versionada. (b) Avisar con «requiere revisión» | **(b), citando la fuente oficial** | Coherente con no certificar (§49). Necesita revisión legal |
| D5 | Qué documentos se guardan para admissions | (a) Ninguno: solo una lista de lo que falta. (b) Documentos con retención | **(a)** | Menos riesgo RGPD y FERPA |
| D6 | Organizaciones: ¿archivar o borrar? | (a) Archivar. (b) Borrar en cascada | **(a)**. Borrar datos es L5 | Hay 45 claves foráneas en cascada según la auditoría de arquitectura |
| D7 | Papel de compliance | Usuario, comprador o solo destinatario | **Solo destinatario durante 12 meses** | La cola de compliance pasa a más adelante |

**Decisiones abiertas de la PR #179 (siguen vigentes):**
1. Mensaje de la portada. Se resuelve con G3.
2. Deportes del piloto. Se resuelve con G1.
3. Signature frente a Gala Advisory separada. Va con G2.
4. Definición de «universidad contactada» y de «documento que falta». **Bloquea la slice 60-2 y los indicadores de «Hoy».**
5. Verificación automática por dominio para adultos.
6. Visibilidad por defecto para adultos.
7. Identidad legal en los textos legales (L5, slice 30-7).

**Decisión ya tomada que este documento respeta:** D-11 de `docs/agent-usa/DECISION_LOG.md`. La agencia declara tarifas no ligadas a la beca. Está vigente y falta la validación legal.

---

## 9. Fuentes y lo que no se pudo verificar

### 9.1 Fuentes oficiales consultadas

- scoutpath.eu/pricing (21-12-2026): planes y precios.
- support.fieldlevel.com/en/articles/2034971, «Explaining FieldLevel's Premium plans» (publicado el 01-10-2026; consultado el 22-12-2026): Silver, Gold y Platinum.
  - `fieldlevel.com/pricing` y `/pricing/athletes` devuelven 404 según la revisión independiente del 22-12-2026.
  - La cifra de 39 $ de la primera versión de este documento venía de una copia antigua y se ha retirado.
- ncsasports.org (21-12-2026): planes sin precio.
- varsityzen.com/en (21-12-2026): sin precios publicados.
- hudl.com/products/wyscout/pricing (21-12-2026, visita directa): planes Copper, Mercury, Gold y Diamond, sin precio.
- teamworks.com/recruiting, teamworks.com/compliance y teamworks.com/blog/naia-partnership (25-02-2025).
- blog.transferroom.com, varias entradas de 2021 a 2026: modelo de «agente de confianza», relación uno a uno y «requirements».
- blog.transferroom.com/how-transferrooms-shaping-football-manager-recruitment-in-fm26 (08-10-2025, leído el 22-12-2026): desde 2023 la cuenta de jugador es para profesionales de 18 años o más.
- scisports.com/player-agencies: servicios para agencias, sin precio.
- jepsportselite.com/becas-usa (21-12-2026, visita directa): precios para familias.
- help.sportsrecruits.com, artículos 213534126 (30-09-2026) y 213551186 (21-10-2026), consultados el 22-12-2026: el club o el instituto da la cuenta Pro a sus atletas.

### 9.2 Agencias con web pública vistas en la investigación (no contactadas)

JEP Sports × University Soccer, Athletes USA / WARUBI, Eleven Up Sports, Dream It Agency, UDB Sports, USP, PlayPro Global, USA College Sport, FirstPoint USA y AGM Sports.

### 9.3 Código y documentos citados (VERIFICADO)

Se revisaron en la rama de este documento, que sale de `f9a74cc`. La PR #181 se fusionó después en `main` (`7b4e7ca`).

**Código:**
- `src/content/plans.ts`
- `src/lib/domain/plan-limits.ts`
- `src/lib/domain/navigation.ts`
- `src/lib/domain/readiness.ts`
- `src/lib/domain/agent-report.ts`
- `src/lib/domain/portfolio-import.ts`
- `src/lib/domain/export-policy.ts`
- `src/lib/domain/fee-attestation.ts`
- `src/lib/events.ts`
- `src/lib/integrations.ts`
- `src/app/app/page.tsx`
- `src/app/app/athlete/page.tsx`
- `src/app/app/CommandPalette.tsx`
- `src/app/app/UserMenu.tsx`

**Migraciones:**
- `20261217000100_fee_attestation_founder_cap.sql`
- `20270107000100_minors_need_reviewed_org.sql`
- `20261120000500_verification_discovery_shortlists.sql` (tabla `passport_field_policies`)
- Las migraciones de facturación y de seguridad citadas en las secciones 3.3 y 4.3.

**Documentos:**
- `docs/agent-usa/DECISION_LOG.md` (D-11).
- `docs/product/SPEC_V3_ACUMULATIVA.md` (§11, §12 y §35.26).

### 9.4 Lo que NO se pudo verificar

- **Precios de NCSA:** solo hay cifras de terceros (de unos 1.500 a más de 6.000 $). NCSA no los publica.
- **Precios de SportsRecruits, TransferRoom y Wyscout:** solo de terceros. Las tres empresas los dan bajo petición.
- **Precios de Athletes USA:** vistos en el índice del buscador (septiembre de 2026), pero no en la visita directa del 21-12-2026.
- **Que FieldLevel no cobre a los entrenadores:** INFERIDO. No hay una página de precios vigente que lo diga.
- **Precios de software para agentes** (The Scout Arena, Quanda, ScoutHub, ScoutUs, GIC Scouting, ScoutBridge, GateFC): se vieron en la sesión de investigación, pero los enlaces exactos no se conservaron. Hay que volver a verificarlos antes de usarlos.
- **Cifras que declaran las propias empresas** (TransferRoom «más de 800 clubes», SciSports «270.000 jugadores», FirstPoint «35.000 deportistas»): no son auditables.
- **Verified Athletics** (citada en la especificación, §3) y **Scoutiq, Uncommitted y Recruiter OS** (PR #179): no se revisaron en esta sesión.
- **Que las agencias gestionen de 20 a 100 atletas con Excel:** es HIPÓTESIS hasta las entrevistas.
- **Número de agencias en España o en Europa:** no hay dato fiable. 01 Market Intelligence tendría que hacer un recuento desde cero.
- **Coste de infraestructura de TGA:** no está en el repositorio.
- **Normas NCAA sobre tarifas de agencia y servicios de recruiting:** la investigación está hecha (D-11, PR #104); falta la validación legal.
- **Ningún dato de uso real de TGA:** staging tenía 0 organizaciones a 04-12-2026.
