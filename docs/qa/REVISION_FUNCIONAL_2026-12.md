# Revisión funcional y preparación para vender (diciembre de 2026)

- **Fecha:** 13-12-2026.
- **Quién:** sesión de QA de Claude Code, que trabajó con autonomía A3 y nunca en producción.
- **Cómo:** pruebas automáticas en local y en CI, y lectura del código en `main`. Las cuentas de prueba fueron ficticias, con correos `@example.com`. No se tocó `thegalaalliance.com` ni se envió ningún correo.
- **Regla:** nada se da por bueno sin evidencia. Cada corrección la revisó un agente independiente (distinto del que la escribió) antes de fusionarse, y tuvo CI en verde (`app`, `rls`, `e2e`). Esas revisiones quedaron en la sesión de QA, no como reviews de GitHub; su resumen está en la descripción de cada PR.

## Resumen para Gala

1. **Los formularios ya no borran lo escrito si algo falla.** Antes, cualquier error al guardar vaciaba el formulario entero: lista de espera, registro, Passport, procesos, notas… Ahora se conserva lo escrito, salvo la contraseña. Corregido en [#156](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/156).
2. **El certificado de inglés del Passport llega al CV, a la tarjeta y a los filtros.** Antes se guardaba en un sitio que nadie leía. Corregido en [#157](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/157).
3. **El CSV de «Mis atletas» ya no revela datos sin el permiso del atleta.** Antes decía si el atleta tenía vídeo o estadísticas validadas sin preguntar. Corregido en [#158](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/158).
4. **No se puede cobrar a un cliente sin activarle el plan.** Antes bastaba con poner la clave de Stripe para que la web ofreciera pagar, aunque el webhook que activa el plan no estuviera listo. Corregido en [#159](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/159).
5. **Nueva función frente a la competencia: «Interés de los programas».** La agencia ve en una sola pantalla qué coaches han abierto el Passport que les envió y a quién toca escribir otra vez. Fusionada en [#160](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/160).
6. **Para vender falta sobre todo configuración tuya (L5), no código:** claves en Cloudflare, el dominio de correo en Resend, Stripe en modo prueba y las URL de Supabase. La lista completa está en el apartado 7.

## 1. Conexiones

En la tabla, «Bloqueado (Gala)» significa que falta una clave o una configuración que solo puede poner Gala. No es un fallo del código.

| Servicio | Variables | Si faltan | Estado | Evidencia | Próximo paso |
|---|---|---|---|---|---|
| Base de datos y cuentas (Supabase) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No funciona nada | **OK** en local y en CI | `/api/health` → `db: ok`. RLS: 529/529 pruebas | — |
| Clave secreta de Supabase | `SUPABASE_SECRET_KEY` | El webhook de Stripe responde 503. La lista de espera pública y la verificación del correo institucional no funcionan | **Bloqueado (Gala):** la clave anterior quedó expuesta | `src/lib/integrations.ts`; `docs/ops/SERVICIOS.md` | Rotarla y pegarla en Cloudflare |
| Pagos (Stripe) | `STRIPE_SECRET_KEY`, `STRIPE_MODE`, `STRIPE_WEBHOOK_SECRET` | Los planes se solicitan en vez de pagarse | **Bloqueado (Gala).** Riesgo corregido en #159 | `integrations.test.ts` | Ver el apartado 7 |
| Correo (Resend) | `RESEND_API_KEY`, `EMAIL_FROM` | No sale ningún correo, y la app lo dice | **Bloqueado (Gala):** el dominio no está verificado | `CLAUDE.md` | Añadir los DNS de Resend en Cloudflare y verificar |
| Gala IA (Anthropic) | `ANTHROPIC_API_KEY` | Gala IA responde solo con datos, sin redactar | **Bloqueado (Gala)** | `integrations.ts` | Pegar la clave |
| Universidades de EE. UU. (College Scorecard) | `COLLEGE_SCORECARD_API_KEY` | No se pueden importar universidades desde el panel | **Bloqueado (Gala)** | `integrations.ts` | Pegar la clave |
| Captcha (Turnstile) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Sin freno a bots en registro y entrada | Opcional; sin configurar | `integrations.ts` | Activarlo antes de abrir el registro al público |
| Dirección pública | `NEXT_PUBLIC_SITE_URL` | Sin ella, los enlaces de los correos usan la dirección de la visita, y el sitemap y el canonical usan `http://localhost:3000` (`src/lib/env.ts`). Hoy vale la URL de workers.dev (`docs/ops/SERVICIOS.md`), así que sitemap, canonical y correos usan esa dirección | **Pendiente (Gala)** | El build local genera el sitemap y el canonical con la URL configurada | Poner `https://thegalaalliance.com` y volver a desplegar |

## 2. Guardado del progreso

| Área | Estado | Evidencia | Próximo paso |
|---|---|---|---|
| Cualquier formulario que falla al guardar (16 ficheros con 25 formularios: lista de espera, registro, entrada, onboarding, Passport, procesos, notas, preguntas, recomendaciones, búsquedas guardadas, importación…) | **Corregido (#156).** Antes React vaciaba el formulario tras un error | Prueba en navegador antes del cambio: todos los campos vacíos tras el error. e2e `embudo.spec.ts`: «conserva lo escrito para reintentar» y «Enviando… no deja enviar dos veces» | — |
| Botones con nombre («Enviar a revisión» / «Guardar borrador», decisiones de ofertas y seguridad) en Chrome/Edge 111 | **Corregido (#156)**, a partir de la revisión independiente | `src/components/form-submit.ts` | — |
| Certificado de inglés del Passport | **Corregido (#157):** se guarda también donde lo leen el CV, la tarjeta y los filtros | `english-legacy.test.ts` | — |
| Datos que persisten tras guardar y recargar (Passport, onboarding, agencia, oportunidades) | **Sin verificar en esta revisión** | No se escribió una prueba específica de «guardar, recargar y comprobar». CI `e2e` y `rls` en verde, pero no hay pruebas de base de datos del onboarding | Añadir esas pruebas e2e en la siguiente ronda |

**Señalado por la revisión automática, sin verificar a mano.** Es para la siguiente ronda; ninguno pierde datos ya guardados, pero conviene confirmarlo:

- Escrituras cuyo error no se comprueba: `universities.ts:81`, `pipeline.ts:206` y `recruit.ts:379` (en `src/app/actions/`) y `waitlist/send.ts:31,49`.
- La confirmación y la baja de la lista de espera tragan los errores de la base de datos.
- `saveGoals` valida después de escribir una parte.
- Doble «✓» en `opportunities.ts:235`.
- Los formularios que redirigen tras guardar pierden lo escrito si la redirección falla.
- No hay pruebas de base de datos para la trayectoria, los logros ni el onboarding.

## 3. Descargas y archivos

| Descarga | Estado | Evidencia | Próximo paso |
|---|---|---|---|
| Las 5 exportaciones CSV (procesos, cartera, shortlist, listas guardadas, lista de espera) | **OK:** auditadas antes de entregar el archivo; sin registro no hay archivo | Pruebas `EXP-1` a `EXP-6` | — |
| CSV de «Mis atletas» y `allow_export` | **Corregido (#158):** el vídeo y las estadísticas validadas respetan el permiso de cada bloque | `crm-export.test.ts`; `EXP-5` | Ver la decisión 3 del apartado 8 |
| Exportación RGPD (JSON) | **OK** en estructura: 84 secciones coherentes con el ERD | `npm run check:erd` | Huecos señalados, sin verificar: `referred_by` vacío para quien no es admin; consentimientos del tutor fuera de su export; sin paginación |
| Archivos de Storage (enlaces firmados de 60 s, 300 s y 3600 s) | **OK:** aislamiento entre agencias probado | Pruebas `AISL-*` (slice 3) | — |
| Calendario `.ics` del atleta, CV y memo para imprimir | **Sin probar** | Solo lectura del código | Sin verificar: líneas `.ics` sin plegar; `print/cv` y `print/memo` usan el primer atleta si falta el parámetro |

## 4. Pruebas ejecutadas

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | Sin errores |
| `npm run lint` | 0 errores. Hay 5 avisos: 4 en la portada, que lleva otra sesión, y 1 en `waitlist.test.ts` |
| `npm run test:unit` | 445/445 con todas las PR de esta revisión |
| `npm run test:rls` (Postgres 18 local; CI usa 17) | Todas en verde, incluidas las nuevas `EXP-5` (stats) y `C2-3b` (interés) |
| `npm run build && npm run check:perf` | JS 757/850 KB, chunk máximo 74/120 KB, CSS 23/45 KB |
| e2e (Playwright, escritorio) | `embudo.spec.ts` 11/11 en local; CI `e2e` en verde en cada PR fusionada |

## 5. PR de esta revisión

| PR | Qué arregla o añade | Estado |
|---|---|---|
| [#156](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/156) | Los formularios conservan lo escrito tras un error | Fusionada |
| [#157](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/157) | El inglés llega al CV, la tarjeta y los filtros | Fusionada |
| [#158](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/158) | El CSV de cartera respeta `allow_export` (vídeo y estadísticas). Incluye una migración de **staging** | Fusionada. Migración aplicada en staging el 13-12-2026 con el conector de Supabase: `list_migrations` la muestra con la versión `20270105000100`, y `pg_get_function_result` devuelve la columna `allow_stats` (ejecutable por `authenticated`, no por `anon`) |
| [#159](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/159) | Solo se ofrece pagar con el webhook listo y `STRIPE_MODE` coherente con la clave | Fusionada |
| [#160](https://github.com/Galacamarena9/THE-GALA-ALLIANCE/pull/160) | Nueva pantalla «Interés de los programas». Incluye una migración de **staging** | Fusionada. Migración aplicada en staging el 13-12-2026 (`list_migrations` la muestra como `20270105000200`; ejecutable por `authenticated`, no por `anon`). La revisión midió con 3000 envíos menos de 0,2 s |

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

1. **Rotar `SUPABASE_SECRET_KEY`** en Supabase (staging) y pegar la nueva en Cloudflare, en el worker `the-gala-alliance`.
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
   - Definir `CONSENT_IP_SALT`.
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

- La lista de puntos señalados en los apartados 2 y 3. Vienen de la revisión automática y no se han comprobado a mano.
- **Conexiones:**
  - Sin `NEXT_PUBLIC_SUPABASE_URL`, las páginas dan un error 500 sin control, mientras `/api/health` responde 200.
  - `CONSENT_IP_SALT` vale `'tga'` si falta.
  - La cuota de Gala IA se gasta antes de comprobar la clave.
  - `.env.example` aún menciona Netlify.
  - Hay variables que no constan en la documentación.
- **Texto menor en /precios:** con el pago desactivado, el aviso dice «Envíanos la solicitud», pero a un visitante sin cuenta el botón le lleva al registro.
- **e2e en móvil:** no se ejecutó en local, solo en CI.
