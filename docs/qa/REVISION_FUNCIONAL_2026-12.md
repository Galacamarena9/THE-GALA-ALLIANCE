# Revisión funcional y preparación para vender (diciembre de 2026)

- **Fecha:** 13-12-2026. Segunda ronda, en la que se comprobó a mano casi todo lo que había quedado «sin verificar»: 15 a 18-12-2026.
- **Quién:** sesión de QA de Claude Code, que trabajó con autonomía A3 y nunca en producción.
- **Cómo:** pruebas automáticas en local y en CI, y lectura del código en `main`. Las cuentas de prueba fueron ficticias, con correos `@example.com`. No se tocó `thegalaalliance.com` ni se envió ningún correo.
- **Regla:** nada se da por bueno sin evidencia. Cada corrección la revisó un agente independiente (distinto del que la escribió) y tuvo CI en verde (`app`, `rls`, `e2e`) antes de fusionarse. Excepción: la revisión de #164 y #165 se cortó y se repitió después de fusionarlas; sus hallazgos se corrigieron en #168. Esas revisiones quedaron en la sesión de QA, no como reviews de GitHub; su resumen está en la descripción de cada PR.

## Resumen para Gala

1. **Los formularios ya no borran lo escrito si algo falla.** Antes, cualquier error al guardar vaciaba el formulario entero: lista de espera, registro, Passport, procesos, notas… Ahora se conserva lo escrito, salvo la contraseña. Corregido en [#156](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/156).
2. **El certificado de inglés del Passport llega al CV, a la tarjeta y a los filtros.** Antes se guardaba en un sitio que nadie leía. Corregido en [#157](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/157).
3. **El CSV de «Mis atletas» ya no revela datos sin el permiso del atleta.** Antes decía si el atleta tenía vídeo o estadísticas validadas sin preguntar. Corregido en [#158](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/158).
4. **No se puede cobrar a un cliente sin activarle el plan.** Antes bastaba con poner la clave de Stripe para que la web ofreciera pagar, aunque el webhook que activa el plan no estuviera listo. Corregido en [#159](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/159).
5. **Nueva función frente a la competencia: «Interés de los programas».** La agencia ve en una sola pantalla qué coaches han abierto el Passport que les envió y a quién toca escribir otra vez. Fusionada en [#160](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/160).
6. **Casi todo lo que había quedado «sin verificar» ya está comprobado a mano, y casi todo era real.** Lo comprobado está corregido, con pruebas nuevas:
   - guardados que fallaban sin avisar (#164);
   - calendario, CV y memo (#165 y #168);
   - servicios sin configurar (#167);
   - retirar el acceso a una shortlist (#171);
   - la descarga de los datos personales (#172).

   Queda sin comprobar que lo guardado siga ahí al recargar la página, y hay fallos menores sin corregir: en algunos formularios que redirigen (por ejemplo, el primer mensaje de una agencia a un atleta), si falla el guardado se pierde el texto escrito. Los dos están en el apartado 9.
7. **Para vender falta sobre todo configuración tuya (L5), no código:** claves en Cloudflare, el dominio de correo en Resend, Stripe en modo prueba y las URL de Supabase. La lista completa está en el apartado 7.

## 1. Conexiones

En la tabla, «Bloqueado (Gala)» significa que falta una clave o una configuración que solo puede poner Gala. No es un fallo del código.

| Servicio | Variables | Si faltan | Estado | Evidencia | Próximo paso |
|---|---|---|---|---|---|
| Base de datos y cuentas (Supabase) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No funciona nada. Desde #167, `/api/health` lo dice con un 503 | **OK** en local y en CI | `/api/health` → `db: ok`. RLS: 532/532 en local con #171 y #172 juntas | — |
| Clave secreta de Supabase | `SUPABASE_SECRET_KEY` | El webhook de Stripe responde 503. La lista de espera pública y la verificación del correo institucional no funcionan | **Bloqueado (Gala):** la clave anterior quedó expuesta | `src/lib/integrations.ts`; `docs/ops/SERVICIOS.md` | Rotarla y pegarla en Cloudflare |
| Pagos (Stripe) | `STRIPE_SECRET_KEY`, `STRIPE_MODE`, `STRIPE_WEBHOOK_SECRET` | Los planes se solicitan en vez de pagarse | **Bloqueado (Gala).** Riesgo corregido en #159 | `integrations.test.ts` | Ver el apartado 7 |
| Correo (Resend) | `RESEND_API_KEY`, `EMAIL_FROM` | No sale ningún correo, y la app lo dice | **Bloqueado (Gala):** el dominio no está verificado | `CLAUDE.md` | Añadir los DNS de Resend en Cloudflare y verificar |
| Gala IA (Anthropic) | `ANTHROPIC_API_KEY` | Gala IA responde solo con datos, sin redactar. Desde #167, la búsqueda avisa sin gastar la cuota diaria del usuario | **Bloqueado (Gala)** | `integrations.ts`; `unconfigured.test.ts` | Pegar la clave |
| Universidades de EE. UU. (College Scorecard) | `COLLEGE_SCORECARD_API_KEY` | No se pueden importar universidades desde el panel | **Bloqueado (Gala)** | `integrations.ts` | Pegar la clave |
| Captcha (Turnstile) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Sin freno a bots en registro y entrada | Opcional; sin configurar | `integrations.ts` | Activarlo antes de abrir el registro al público |
| Sal de las IP (consentimientos y lista de espera) | `CONSENT_IP_SALT` | Antes se usaba `'tga'`, que está en el código público: una IP se podía recuperar probando todas. Desde #167 se deriva de `SUPABASE_SECRET_KEY`. Sin ninguna de las dos, los consentimientos no guardan el hash de la IP y la lista de espera usa una sal temporal del proceso, con aviso en los logs | **Pendiente (Gala):** la clave de la que se deriva está expuesta | `consent-salt.ts`; `unconfigured.test.ts` | Pegar un `CONSENT_IP_SALT` propio, largo y aleatorio |
| Dirección pública | `NEXT_PUBLIC_SITE_URL` | Sin ella, los enlaces de los correos usan la dirección de la visita, y el sitemap y el canonical usan `http://localhost:3000` (`src/lib/env.ts`). Hoy vale la URL de workers.dev (`docs/ops/SERVICIOS.md`), así que sitemap, canonical y correos usan esa dirección | **Pendiente (Gala)** | El build local genera el sitemap y el canonical con la URL configurada | Poner `https://thegalaalliance.com` y volver a desplegar |

## 2. Guardado del progreso

| Área | Estado | Evidencia | Próximo paso |
|---|---|---|---|
| Cualquier formulario que falla al guardar (16 ficheros con 25 formularios: lista de espera, registro, entrada, onboarding, Passport, procesos, notas, preguntas, recomendaciones, búsquedas guardadas, importación…) | **Corregido (#156).** Antes React vaciaba el formulario tras un error | Prueba en navegador antes del cambio: todos los campos vacíos tras el error. e2e `embudo.spec.ts`: «conserva lo escrito para reintentar» y «Enviando… no deja enviar dos veces» | — |
| Botones con nombre («Enviar a revisión» / «Guardar borrador», decisiones de ofertas y seguridad) en Chrome/Edge 111 | **Corregido (#156)**, a partir de la revisión independiente | `src/components/form-submit.ts` | — |
| Certificado de inglés del Passport | **Corregido (#157):** se guarda también donde lo leen el CV, la tarjeta y los filtros | `english-legacy.test.ts` | — |
| Datos que persisten tras guardar y recargar (Passport, onboarding, agencia, oportunidades) | **Sin verificar en esta revisión** | No se escribió una prueba específica de «guardar, recargar y comprobar». CI `e2e` y `rls` en verde, pero no hay pruebas de base de datos del onboarding | Añadir esas pruebas e2e en la siguiente ronda |

**Segunda ronda: lo señalado por la revisión automática, comprobado a mano.**

| Punto | Resultado | Dónde |
|---|---|---|
| Escrituras cuyo error no se comprobaba: `universities.ts:81`, `pipeline.ts:206`, `recruit.ts:379`, `waitlist/send.ts`, `session.ts`, `gala-match.ts` y la visita al Passport | **Real, corregido.** Las del usuario muestran la página de error («no se ha guardado»). Las secundarias quedan en el log | #164 y #168. `writes-checked.test.ts` revisa ya todo el código de servidor de `src/app` y `src/lib` |
| Confirmación y baja de la lista de espera, y respuesta a una difusión: un fallo de la base de datos se veía como «enlace no válido» | **Real, corregido** | #164 |
| `saveGoals` escribía una parte antes de validar | **Real, corregido:** valida antes de escribir | #164 |
| Doble «✓» en mensajes | **Real, corregido**, también en las pruebas de club («✓ ✓ Check-in») | #164 y #168 |
| Retirar el acceso a una shortlist | **Real, venía de antes.** No se podía si la persona cambió a un rol sin shortlists (no veía la lista, pero el acceso volvía al recuperar el rol) ni si el acceso lo dio otra persona | #171, con migración y prueba de RLS |
| Compartir shortlist con admissions, compliance, staff o viewer | **Real:** el selector los ofrecía y la base de datos los rechaza. Ahora no se ofrecen | #168 |
| Los formularios que redirigen tras guardar pierden lo escrito si falla la redirección | **Real, sin corregir, en al menos dos casos.** Si falla el primer mensaje de una agencia a un atleta (`openAgencyThread`) o la revisión de un tutor en Seguridad (`reviewGuardian`), la página vuelve con el aviso de error y sin el texto escrito. No se han revisado uno a uno los demás formularios que redirigen | Apartado 9 |
| Sin pruebas de base de datos para la trayectoria, los logros ni el onboarding | **Sigue pendiente** | Apartado 9 |

## 3. Descargas y archivos

| Descarga | Estado | Evidencia | Próximo paso |
|---|---|---|---|
| Las 5 exportaciones CSV (procesos, cartera, shortlist, listas guardadas, lista de espera) | **OK:** auditadas antes de entregar el archivo; sin registro no hay archivo | Pruebas `EXP-1` a `EXP-6` | — |
| CSV de «Mis atletas» y `allow_export` | **Corregido (#158):** el vídeo y las estadísticas validadas respetan el permiso de cada bloque | `crm-export.test.ts`; `EXP-5` | Ver la decisión 3 del apartado 8 |
| Exportación RGPD (JSON) | **Corregido (#172).** Los tres huecos eran reales: (1) las secciones largas se cortaban sin aviso en el tope de filas de la API; ahora se leen enteras por páginas, ordenadas por la clave de cada tabla, o la sección dice que falló; (2) «quién te invitó» salía siempre vacía; ahora llega por una función propia, sin el id de quien invitó; (3) faltaban los consentimientos dados como tutor | `export-read.test.ts`; RLS P20 y la prueba de clave única por sección; `check:erd` (84 secciones) | — |
| Archivos de Storage (enlaces firmados de 60 s, 300 s y 3600 s) | **OK:** aislamiento entre agencias probado | Pruebas `AISL-*` (slice 3) | — |
| Calendario `.ics` del atleta, CV y memo para imprimir | **Corregido (#165 y #168).** El `.ics` ahora pliega las líneas, termina en CRLF, escapa «;», «,» y saltos de línea, ignora plazos sin fecha de día y avisa si falla la lectura (antes daba un calendario vacío). Con varios hijos, el CV y el memo ya no caen en el hijo equivocado | `downloads.test.ts`. La prueba de #165 dejó pasar el «;» sin escapar; #168 la amplió, y su revisión comprobó que falla con el código anterior | — |

## 4. Pruebas ejecutadas

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | Sin errores |
| `npm run lint` | 0 errores. Hay 5 avisos: 4 en la portada, que lleva otra sesión, y 1 en `waitlist.test.ts` |
| `npm run test:unit` | 464/464 en `main` el 18-12-2026, con #172 |
| `npm run test:rls` (Postgres 18 local; CI usa 17) | Todas en verde. Las pruebas nuevas de #171 y #172 fallan sin su cambio y pasan con él: 532/532 en local con las dos |
| `npm run build && npm run check:perf` | JS 757/850 KB, chunk máximo 74/120 KB, CSS 23/45 KB |
| e2e (Playwright, escritorio y móvil) | CI `e2e` en verde en cada PR fusionada. Las ejecuciones que cruzan las 00:00 UTC pueden fallar en las pantallas de ejemplo (apartado 9); se relanzan |

## 5. PR de esta revisión

| PR | Qué arregla o añade | Estado |
|---|---|---|
| [#156](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/156) | Los formularios conservan lo escrito tras un error | Fusionada |
| [#157](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/157) | El inglés llega al CV, la tarjeta y los filtros | Fusionada |
| [#158](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/158) | El CSV de cartera respeta `allow_export` (vídeo y estadísticas). Incluye una migración de **staging** | Fusionada. Migración aplicada en staging el 13-12-2026 con el conector de Supabase: `list_migrations` la muestra con la versión `20270105000100`, y `pg_get_function_result` devuelve la columna `allow_stats` (ejecutable por `authenticated`, no por `anon`) |
| [#159](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/159) | Solo se ofrece pagar con el webhook listo y `STRIPE_MODE` coherente con la clave | Fusionada |
| [#160](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/160) | Nueva pantalla «Interés de los programas». Incluye una migración de **staging** | Fusionada. Migración aplicada en staging el 13-12-2026 (`list_migrations` la muestra como `20270105000200`; ejecutable por `authenticated`, no por `anon`). La revisión midió con 3000 envíos menos de 0,2 s |
| [#164](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/164) | Ningún fallo de la base de datos se presenta como un guardado correcto | Fusionada. Su revisión independiente se cortó, se repitió después y sus hallazgos se corrigieron en #168 |
| [#165](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/165) | Calendario `.ics` conforme; CV y memo sin confundir de hijo | Fusionada. Igual que #164: hallazgos corregidos en #168 |
| [#167](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/167) | Servicios sin configurar: fallan a la vista, sin gastar cuota ni usar una sal pública | Fusionada |
| [#168](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/168) | Lo que encontró la revisión de #164 y #165: «;» sin escapar en el calendario (regresión de #165), doble ✓ y compartir shortlist | Fusionada |
| [#170](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/170) | El chip de una sección vacía de «Lo que toca hoy» no enlaza a la nada | Fusionada |
| [#171](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/171) | Quien gestiona una shortlist siempre puede retirar un acceso. Revocar solo cambia la fecha de retirada, y borrar la cuenta de quien dio un acceso no choca con el trigger (dos rondas de revisión). Incluye una migración de **staging** | Fusionada. Migración aplicada en staging el 18-12-2026 con el conector de Supabase: la versión `20270106000100` consta en `schema_migrations`, la política `sa_write` usa `(select auth.uid())` y el trigger no lo pueden ejecutar `authenticated` ni `anon` |
| [#172](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/172) | Descarga de mis datos completa: secciones largas leídas por páginas con la clave de cada tabla (29 no tienen `id`), sin filas repetidas si la tabla cambia al leer y con un tope de memoria para el Worker. Incluye una migración de **staging** | Fusionada. Migración aplicada en staging el 18-12-2026 con el conector de Supabase: la versión `20270106000200` consta en `schema_migrations`; la función es `security definer` con `search_path` fijo, devuelve solo `code` y `created_at`, y la puede ejecutar `authenticated` pero no `anon` |

El check «Workers Builds» de Cloudflare falla en todas las ramas que no son `main`, como está previsto, y no bloquea.

## 6. Competencia: qué tienen las grandes y qué hace TGA

**Plataformas revisadas** (páginas públicas, 13-12-2026):

- NCSA, FieldLevel, SportsRecruits, Hudl (recruiting, Wyscout y StatsBomb).
- ScoutPath, AthlyAI y Productive Recruit.
- Front Rush, Teamworks y Verified Athletics.

Los precios y las cifras de coaches que publican son afirmaciones de cada proveedor. Varios no publican precios.

**Dónde TGA ya va por delante, según lo que publica cada plataforma:**

- El atleta es dueño de su Passport.
- Representación con alcance y revocación, y controles para menores. Ningún competidor publica pruebas de los suyos, así que no se puede comparar con evidencia pública.
- Enlace privado y revocable en lugar de adjuntos.
- Exportaciones auditadas.
- Varios actores en un solo sistema: agencia, atleta, familia, club y universidad.
- Importación de la cartera desde CSV o Excel. No aparece en las páginas de ScoutPath ni de AthlyAI, pero no está confirmado que no la tengan.
- Sin comisiones por atleta.

**Huecos, ordenados por lo que pagaría una agencia.** Es una estimación: no hay entrevistas con agencias.

| # | Hueco | Quién lo tiene | Qué hace falta | ¿Decisión o pago de Gala? |
|---|---|---|---|---|
| 1 | Enviar desde el Gmail u Outlook de la agencia, con seguimiento automático de respuestas y rebotes | AthlyAI, Productive Recruit | Apps OAuth en Google y Microsoft (Google exige verificar los permisos de correo) | Sí: crear y verificar las apps (cuentas a tu nombre) |
| 2 | Directorio compartido de coaches universitarios | AthlyAI, Productive Recruit, NCSA | Comprar o licenciar datos, más revisión RGPD | Sí: es una compra (L5) |
| 3 | Matching de programas para cada atleta desde la cartera | ScoutPath, Productive Recruit | Llevar Gala Match a la vista de agencia | No (tamaño M) |
| 4 | Borradores con IA y campañas a varios coaches | AthlyAI, Productive Recruit | La clave de Anthropic | Sí: la spec deja fuera del MVP el «envío masivo» |
| 5 | Checklist internacional por atleta (Eligibility Center, traducciones, visado) | Nadie lo integra | Solo estados, sin subir documentos | Sí, si guarda documentos para admissions |
| 6 | Alertas de necesidades de plantilla | FieldLevel, ScoutPath | Universidades verificadas dentro (hoy 0 en staging) | Sí, si se abren las necesidades a las agencias |
| 7 | **Panel de interés por programa** | SportsRecruits, FieldLevel, Productive Recruit (puntuación de interés) | — | **Hecho en #160** |
| 8 | Analítica de agencia e informe para familias | ScoutPath, Productive Recruit | — | No (tamaño M) |

**Riesgo de precio:** por 199 €/mes sin IVA, ScoutPath Elite da 100 atletas y 10 usuarios. TGA Agencia cuesta 199 €/mes (119 € con precio fundador, según `src/content/plans.ts`) por 100 atletas y 5 usuarios. El precio lo decides tú.

## 7. Lista para vender: lo que tienes que hacer tú (L5)

Por orden. Ninguno de estos pasos lo puede hacer Claude.

1. **Rotar `SUPABASE_SECRET_KEY`** en Supabase (staging) y pegar la nueva en Cloudflare, en el worker `the-gala-alliance`. En el mismo panel, **pegar un `CONSENT_IP_SALT` propio** (largo y aleatorio): mientras falte, la sal de las IP se deriva de `SUPABASE_SECRET_KEY`: hoy viene de la clave expuesta, y cambiaría cada vez que la rotes.
2. **Poner `NEXT_PUBLIC_SITE_URL=https://thegalaalliance.com`** en las variables de build y de runtime, y volver a desplegar. Hasta entonces, Google y los correos ven la dirección workers.dev.
3. **Resend:** añadir los registros DNS de `thegalaalliance.com` en Cloudflare, verificar el dominio, pegar `RESEND_API_KEY` en el panel de Cloudflare y poner `EMAIL_FROM="The Gala Alliance <contact@thegalaalliance.com>"`.
4. **Supabase Auth:**
   - Site URL `https://thegalaalliance.com`.
   - Redirects: `https://thegalaalliance.com/**`, `https://www.thegalaalliance.com/**` y la de workers.dev.
   - Plantillas de correo con `token_hash`.
   - SMTP a través de Resend.
5. **Stripe en modo prueba:**
   - Pegar en el panel de Cloudflare `STRIPE_SECRET_KEY` (`sk_test_…`) y `STRIPE_MODE=test`.
   - Crear el webhook a `/api/stripe/webhook` con los 9 eventos de `docs/ops/SERVICIOS.md`.
   - Pegar `STRIPE_WEBHOOK_SECRET` en el panel de Cloudflare y guardar el portal de clientes.

   Desde #159, la web solo ofrece pagar cuando están las tres piezas y el modo coincide con la clave. La tarjeta «Pagos (Stripe)» de Operaciones dice qué falta.
6. **Pegar `ANTHROPIC_API_KEY` y `COLLEGE_SCORECARD_API_KEY` en el panel de Cloudflare.** Nunca en el chat ni en un commit.
7. **Activar Turnstile** (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` y su configuración en Supabase) antes de abrir el registro.
8. **Al lanzar:**
   - Crear el proyecto de Supabase de **producción**, que hoy no existe.
   - Poner `NEXT_PUBLIC_SITE_ENV=production`, que quita el bloqueo de robots.
   - Quitar `ENABLE_PREVIEW` del Worker (las pantallas de ejemplo).
   - Pasar Stripe a `live`, con `STRIPE_MODE=live` y una clave `sk_live_`.

## 8. Decisiones que te tocan (no se ha tocado nada de esto)

Las siete decisiones abiertas de `CLAUDE.md` siguen igual. Esta revisión añade tres:

1. ¿Se permite el «envío masivo» de correos a coaches (hueco 4)? La spec lo deja fuera del MVP.
2. ¿Se compran o licencian datos de coaches (hueco 2)?
3. **Permiso de exportación del atleta:**
   - Hoy el atleta no tiene pantalla para permitir que sus datos salgan en un archivo, así que todas las exportaciones dicen «Sin permiso del atleta» en vídeo, estadísticas y altura.
   - ¿Quieres esa pantalla en el Passport?
   - ¿Deben aplicarse también el deporte y la posición, que hoy salen sin consultar ese permiso?

## 9. Pendiente y sin verificar

De los puntos «sin verificar» de la primera ronda (apartados 1 a 3), los comprobados están corregidos. Queda esto:

- **Guardar, recargar y comprobar:** no hay prueba e2e que lo haga para el Passport, el onboarding o la agencia, ni pruebas de base de datos de la trayectoria y los logros.
- **Cambios rechazados en silencio:** si la base de datos rechaza un cambio por permisos sin dar error (pasa con algunas reglas de RLS), la app no se entera y no avisa. Hoy no hay ningún caso conocido.
- **Formularios que redirigen tras un error:** si falla el guardado, se pierde el texto escrito. Pasa al menos en el primer mensaje de una agencia a un atleta (`openAgencyThread`, en `src/app/actions/connect.ts`) y en el motivo de la revisión de un tutor (`reviewGuardian`, en `src/app/actions/guardian.ts`). Conviene revisar todos los formularios que redirigen y corregirlos en una PR propia.
- **Pantallas de ejemplo y medianoche:** `src/lib/preview/fixtures.ts`, `pipeline.ts`, `command-center.ts`, `agent-home.ts` y `athlete-360.ts` fijan la hora al cargar. Una ejecución de e2e que cruza las 00:00 UTC puede fallar (phase9, athlete-360); se relanza. Arreglarlo bien es una PR propia.
- **Pruebas de RLS inestables:** «SA-3 ingresos» y P11B (elige filas con `limit 1` sin orden) han fallado alguna vez y pasado al repetir. Conviene darles un orden fijo en una PR propia.
- **Página de error solo en castellano** (`src/app/error.tsx`). Se ve también desde las páginas bilingües de la lista de espera.
- **Enlaces antiguos:** cerrar una oportunidad desde una pestaña antigua lleva a la página de error. Un enlace antiguo de CV o memo de un padre lleva a `/app` sin mensaje.
- **Lista de espera:** si falla la lectura del token, la página de confirmación dice «enlace no válido».
- **Descarga de datos, caso raro:** si en una sección de más de 1.000 filas se borra una fila y se inserta otra mientras se lee, puede perderse una fila sin aviso. Leer cada página desde la última clave leída (keyset) lo quitaría.
- **Shortlists:** no queda registrado quién retiró un acceso (no hay columna `revoked_by`). Añadirla es un cambio de esquema pequeño.
- **Texto menor en /precios:** con el pago desactivado, el aviso dice «Envíanos la solicitud», pero a un visitante sin cuenta el botón le lleva al registro.
- **e2e en móvil:** no se ejecutó en local, solo en CI.
