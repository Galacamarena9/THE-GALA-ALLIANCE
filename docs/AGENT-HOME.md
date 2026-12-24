# Prompt 5 · Inicio del agente (Command Center)

Pantalla de más valor comercial: abre con lo que el agente tiene que hacer **hoy** y le lleva a hacerlo en un clic.

## A. Pantalla

Estructura en escritorio, tablet y móvil:

Centro de mando (dic-2026):

| Bloque | Escritorio (≥1024) | Tablet (768) | Móvil (360) |
|---|---|---|---|
| Cabecera verde: «Centro de mando», «Hola, X», fecha · agencia verificada, atajos (Buscar talento, Abrir procesos, Invitar atletas) y **marcador** «Necesitan atención» (enlace a #hoy) | arriba | arriba | arriba |
| Resumen (4 cifras: atletas representados, procesos activos, esperando a la familia, plazos en 14 días) | debajo de la cabecera (fila 1 de la rejilla, a lo ancho) | **al final** | **al final** |
| Lo que toca hoy | columna izquierda | ancho completo | 1.º |
| Alertas | columna izquierda | ancho completo | 2.º |
| Mis atletas | columna izquierda | ancho completo (filas compactas) | 3.º |
| Radar de oportunidades | columna derecha | ancho completo | 4.º |
| Próximos 14 días | columna derecha | ancho completo | 5.º |
| Mensajes | columna derecha | ancho completo | 6.º |
| Procesos por fase (5 fases) | columna derecha | ancho completo | 7.º |

**Orden de lectura (WCAG 1.3.2 y 2.4.3):** el orden del DOM es el de la columna «Móvil», sin `order` de CSS, así que en móvil y
tableta lo que se ve y lo que se lee (o se recorre con el tabulador) coinciden. En escritorio (`lg`) la rejilla coloca el
resumen en la fila 1 a lo ancho y los dos grupos (Hoy, Alertas, Mis atletas | Radar, Agenda, Mensajes, Fases) en dos columnas
de la fila 2; dentro de cada columna el orden es el del DOM.

Código:
- `src/app/app/AgentHome.tsx` (`AgentHome` con Suspense y `AgentHomeView`);
- `src/components/agent/CommandCenter.tsx` (cabecera, cifras, alertas, fases, radar y agenda);
- `src/components/agent/HomeParts.tsx` («Lo que toca hoy», Mis atletas y esqueleto);
- `src/lib/domain/command-center.ts` (lógica pura, con `command-center.test.ts`);
- capturas del diseño anterior en `docs/agent-home/` (ver §H).

A 1280×720, contando la cabecera de 64 px de la app, se ve el botón de la acción más urgente sin desplazarse (prueba e2e).

**De dónde sale cada cifra del centro de mando** (`buildCommandCenter()`; nada inventado, sin tendencias sin fechas):
- Marcador «Necesitan atención» = `summary.needAttention` (elementos de rango 1–4; la e2e lo compara con la lista).
- Atletas representados = atletas distintos con la representación **activa de verdad** (`agent_representations.status = 'active'`; las suspendidas o en disputa no cuentan, aunque sigan en la cartera); «+N en los últimos 30 días» solo si hay fecha de aceptación (`respondedAt`). «Últimos 30 días» = 30 días naturales con hoy incluido.
- Procesos activos = procesos sin comprometer ni cerrar de atletas cuya representación no ha terminado (los de representaciones finalizadas o rechazadas siguen en el tablero, pero no cuentan aquí ni entran en la agenda ni en «procesos parados»); «+N» solo con `recruiting_cases.created_at` de los últimos 30 días.
- Esperando a la familia = atletas con la representación en `pending_guardian` (mismo dato que ya salía en «Esperando a otros»).
- Plazos en 14 días = elementos de la agenda: ofertas pendientes, fin de representación, próximas acciones, tareas, seguimientos (sin su texto) y cierre de oportunidades que encajan. La nota de la tarjeta los nombra todos.
- Procesos por fase = `pipelineCounts()` sobre `CASE_PHASES`; barra fina con rampa ordinal de un solo tono (`--color-phase-1…5`, validada por tema) y la lista con cifra y % como alternativa en texto.
- Radar = oportunidades publicadas por organizaciones verificadas que encajan por deporte y promoción con atletas con representación activa de verdad (`isRepresented`); el porqué (deporte traducido, promoción, división y tipo de la propia oportunidad) va en chips.
- Alertas = representación suspendida o que vence (≤ 7 días urgente, ≤ 30 atención), procesos vivos parados ≥ 14 días, representaciones que esperan a la familia o a Gala, y ventana de contacto NCAA (D-I/D-II, `ncaaContactOpensOn`) que se abre en ≤ 60 días, solo para representaciones activas. La ventana NCAA se presenta como **estimación**: «Fecha estimada según el año de graduación; aplica si el atleta apunta a NCAA D-I o D-II». Siempre icono + nivel en texto.

**Datos incompletos.** Si una fuente no carga, la cifra o el bloque que depende de ella nunca dice 0 ni «todo al día»:
enseña «—» (el lector de pantalla oye «Sin dato») y «datos incompletos». Qué depende de qué está en `commandGaps()`:
marcador y «Hoy» ← cualquier fuente; procesos activos y fases ← procesos; plazos y agenda ← ofertas, procesos, tareas,
seguimientos, oportunidades y fichas; alertas ← procesos y fichas (deporte y promoción para la ventana NCAA); radar ← oportunidades
y fichas. Si lo que no se puede leer son las representaciones, no hay cartera que enseñar y el Inicio pasa a su estado de error.

**Límites conocidos (se dejan así a propósito):**
- Fechas en UTC: «hoy», los 14 días de la agenda, los 30 días de las altas y la ventana NCAA se calculan por día natural UTC
  (como el resto del Inicio). En España, durante la primera o las dos primeras horas del día (hasta la medianoche UTC), «hoy» sigue siendo el día anterior.
- Topes de consulta: cartera hasta 1.000 representaciones y 2.000 notas; procesos y contactos hasta 2.000; ofertas, tareas abiertas
  y envíos a coaches hasta 500 (y tareas y envíos solo de los primeros 500 procesos); tareas hechas hasta 200; oportunidades
  hasta 200. Una agencia por encima de esos topes vería cifras recortadas; hoy ninguna se acerca.

## B. Prioridades de «Necesita atención»

Lógica en `buildAttention()` (`src/lib/domain/agent-home.ts`). Es pura y determinista: la misma entrada produce el mismo orden, aunque las fuentes lleguen desordenadas (prueba unitaria).

| Rango | Tipo | Regla | Acción única |
|---|---|---|---|
| 1 | Oferta que caduca | `athlete_offers.deadline` entre hoy y +7 días | Revisar oferta → ficha del atleta |
| 2 | Vencido | Próxima acción de un proceso abierto vencida · tarea abierta vencida · seguimiento vencido (sin su texto) · representación que vence en ≤ 7 días o suspendida | Abrir proceso / Hacer tarea / Ver seguimiento / Revisar representación |
| 3 | Respuesta de universidad | Proceso en fase «Respuesta recibida» actualizado en ≤ 7 días | Responder → proceso |
| 4 | Visita o entrevista | Proceso en «Evaluación o visita» con fecha entre hoy y +14 días | Preparar visita → proceso |
| 5 | Oportunidad nueva | Publicada en ≤ 7 días por una organización **verificada**, abierta, mismo deporte y promoción de un atleta activo | Ver oportunidad |

Desempate dentro de cada rango, en este orden: fecha más próxima, nombre del atleta y clave.

- Los procesos comprometidos o cerrados no generan avisos.
- Los rangos 1–2 llevan botón sólido; los rangos 3–5, botón con borde.
- Siempre hay **un único** botón por fila (pruebas unitaria y e2e).

**Limitaciones conocidas:**
- No existe la entidad «visita»: se deriva de la fase del proceso (ver NCAA-1 §C).
- El agente no ve la lista de documentos del atleta (la RLS solo le da los documentos compartidos con concesión). Los documentos que faltan aparecen cuando la agencia los registra como tarea. Prompts 6–7 añadirán documentos a la ficha 360.

## C. Contrato de datos

`loadAgentHome()` en `src/lib/data/agent-home.ts` devuelve `AgentHomeData`:

```
state: 'ok' | 'no_agency' | 'error'
agency: { name, verified } | null
summary: { athletes, needAttention, activeOpportunities, offers, deadlinesToday }
attention: [{ key, kind, rank, athleteId, athleteName, title, context, due, dueState, cta: { label, href } }]
athletes: [{ id, name, meta, status, nextAction, nextDue, processes, lastActivityAt, needsAttention }]
pipeline: [{ id, label, count }]   // Descubrimiento, Introducción, Evaluación, Visita, Oferta, Colocado
partial: ('ofertas' | 'tareas' | 'oportunidades' | 'procesos' | 'seguimientos' | 'fichas de atletas' | 'envíos a coaches')[]
pendingProposals: number
command: { kpis, agenda, radar: { items, total }, alerts, gaps }   // centro de mando (ver §A); kpis.processes y kpis.deadlines son null si su fuente no cargó
```

- **Fuentes:** todas con la sesión del agente, así que la RLS limita cada una a su agencia y a sus permisos de representación.
  `loadPortfolio` y `loadAgencyCases` ya no se tragan los errores de consulta: los devuelven en `failed`
  (`representaciones`, `notas`, `fichas`, `procesos`, `contactos`, `equipo`). Las demás pantallas que los usan lo avisan
  con `DataGapNotice` (tablero, interés de los programas, equipo, ficha del proceso, contactos y bandeja), la exportación CSV de
  procesos responde 503 en vez de un archivo incompleto, el buscador de oportunidades y la importación de la cartera dicen que
  no han podido comprobar la cartera, y el motor de siguiente acción dice «no hemos podido comprobar la representación» en vez
  de «no está activa».
  - `loadPortfolio` (cartera y fechas de seguimiento);
  - `loadAgencyCases` (procesos);
  - `athlete_offers` (`id, athlete_id, university_name, aid_amount_usd, deadline`; permiso `offers.view`);
  - `recruiting_case_tasks` (`id, case_id, title, due_date`);
  - `opportunities` publicadas de organizaciones verificadas.
- **Nunca entran:**
  - texto de notas internas o seguimientos;
  - `source_text` de ofertas;
  - documentos;
  - datos de cumplimiento o conflictos;
  - contacto, fecha de nacimiento ni presupuesto.

  Lo comprueba una prueba que serializa la salida y además revisa el código del cargador.
- **El resumen cuadra con las fuentes:**
  - Atletas = representaciones activas distintas.
  - Necesitan atención = elementos de rango 1–4.
  - Oportunidades = abiertas que encajan con algún atleta activo.
  - Ofertas = ofertas no caducadas de atletas activos.
  - Plazos hoy = elementos con fecha de hoy.

  Una prueba lo recalcula por separado y otra e2e compara la cifra mostrada con la lista.

## D. Componentes compartidos

En `src/components/agent/CommandCenter.tsx`: `CommandHeader`, `KpiRow`, `AlertsPanel`, `PhasePanel`, `OpportunityRadar`, `AgendaPanel`.

En `src/components/agent/HomeParts.tsx`:
- `TodayBoard` («Lo que toca hoy»), con barra de estado, contexto, plazo y un solo botón por fila;
- `AthletesPreview` (tabla accesible; la fila entera abre la ficha);
- `AgentHomeSkeleton`;
- `tracked()`.

## E. Estados

| Estado | Qué ve el agente |
|---|---|
| Cargando | `AgentHomeSkeleton` (Suspense) con la misma silueta y `aria-busy` |
| Parcial | Aviso «No hemos podido cargar ofertas…» y el resto de la página funcionando; donde falte una fuente, «—» y «datos incompletos» (nunca 0 ni «todo al día») |
| Sin permiso / sin agencia | «Aún no tienes agencia» y «Registrar mi agencia» |
| Agencia sin verificar | Aviso con enlace al estado |
| Vacío (sin atletas) | «Tu cartera está vacía», con «Buscar talento» y las propuestas pendientes |
| Todo al día | «Todo al día: no hay ofertas que caduquen, vencidos, respuestas ni visitas» |
| Error | Alerta con «Reintentar» (sin datos técnicos) |

Todos los estados se pueden ver en `/preview/agent-home`, `-empty`, `-partial`, `-no-agency` y `-error`.

## F. Eventos de analítica

Migración `20261207000100_agent_home_events.sql`:

| Evento | Cuándo | Propiedades |
|---|---|---|
| `agent_home_viewed` | Abre su inicio (dedupe por hora) | `attention`, `partial`, `state` |
| `agent_attention_opened` | Pulsa la acción de un elemento | `kind` |

La acción pasa por `/app/go`, que registra el evento y redirige con un 303. Solo acepta rutas internas de `/app` (`safeInternalPath`, probada contra `//`, `https:`, `..`, `\` y `javascript:`), así que no puede usarse para redirigir fuera de la plataforma. Los eventos de menores se guardan sin propiedades.

## G. Pruebas

- **Unitarias** (`agent-home.test.ts`, 10):
  - orden determinista y estable;
  - ventanas y exclusiones;
  - una sola acción por elemento;
  - seguimiento sin texto;
  - resumen recalculado;
  - pipeline;
  - vista previa de atletas;
  - estados de plazo;
  - `/app/go`;
  - contrato sin campos privados.
- **E2E** (`e2e/agent-home.spec.ts`, 10):
  - acción visible a 1280×720;
  - un botón por fila con destino interno;
  - resumen igual a la lista;
  - atleta a un clic;
  - los cuatro estados;
  - 360, 768 y 1440 sin desbordamiento y sin violaciones axe graves;
  - orden móvil.
- **RLS:** 401 OK con la migración nueva.

## H. Capturas

**Diseño anterior (antes del centro de mando de dic-2026): ya no reflejan la pantalla actual.** Las del centro de mando
están pendientes de hacerse con la vista previa (`/preview/agent-home`). En `docs/agent-home/`:
- `agent-home-1280x720.jpg` (primer pantallazo);
- `agent-home-1440.jpg`;
- `agent-home-768.jpg`;
- `agent-home-360.jpg`;
- `agent-home-empty-1440.jpg`.
