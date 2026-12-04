@AGENTS.md

# The Gala Alliance (TGA): guía para Claude Code

Marketplace de recruiting deportivo de Europa hacia la NCAA. **El cliente que paga son las agencias.** La fundadora es Gala: no es técnica pero piensa en producto. **Háblale siempre en castellano**, claro y sin jerga, y termina con una sola próxima acción.

## Reglas permanentes (no negociables)

- **Gobierno:** se aplican GALA MONSTER OS y Venture Factory G0 v2.
  - Autonomía A3 para riesgos L0 a L3, siempre fuera de producción: investigar, programar, abrir y fusionar PR, desplegar en staging y migrar staging.
  - **L5 es siempre de Gala:** producción real, pagos, contratos, identidad/KYC, secretos y borrado de datos.
  - Nada se da por hecho ni por PASS sin evidencia. Quien construye no aprueba su propio trabajo.
- **Ramas y PR:** una PR por cambio. Se fusiona solo con el CI en verde (`app`, `rls`, `e2e`) y con merge commit. Sin force-push ni reescritura de historia.
  - El check «Workers Builds» de Cloudflare falla en las ramas que no son main y en main pasa. No bloquea, pero confírmalo si cambia.
- **Secretos:**
  - Nunca escribas, guardes ni teclees contraseñas, tarjetas, CVV, 2FA, claves privadas, claves API ni documentos de identidad.
  - Gala pega los secretos ella misma en el panel de Cloudflare.
  - Un secreto que aparezca en el chat o en un commit se da por expuesto y hay que rotarlo.
- **Seguridad:** deny by default. Nunca debilites RLS ni expongas `service_role`. Sin pentest ni migraciones destructivas en producción.
- **Menores:** consentimiento del tutor obligatorio. Contacto con menores siempre con controles. Sin datos reales de menores en demo ni en tests.
- **Contenido:**
  - Sin datos, clientes, métricas ni validaciones inventadas.
  - En las imágenes, sin caras reales ni logos de marcas.
  - No se envían mensajes en nombre de Gala sin su OK.
- **Compras:** las paga Gala tras confirmar artículo y coste.

## Stack y comandos

- Next.js 16, React 19, Supabase (Postgres + RLS + Storage), Tailwind v4, OpenNext para Cloudflare Workers.
- Next 16 trae cambios incompatibles: lee `node_modules/next/dist/docs/` antes de usar una API (ver AGENTS.md).

```bash
npm run typecheck && npm run lint
npm run test:unit          # tests unitarios (node --test)
npm run test:rls           # tests de RLS contra Postgres; ver supabase/tests
npm run test:e2e           # Playwright (escritorio y móvil); pantallas de ejemplo en /preview
npm run build && npm run check:perf   # presupuesto JS: 850 KB en total, 120 KB por chunk
npm run check:secrets && npm run check:erd
npx opennextjs-cloudflare build       # build de Workers
```

## Entornos y despliegue

- **Web:** worker `the-gala-alliance`, que despliega solo con cada push a main.
  - Dominios: https://thegalaalliance.com y www. Respaldo: https://the-gala-alliance.gala-camarena.workers.dev.
  - Detalles en docs/ops/CLOUDFLARE.md.
- **Variables de entorno:** se gestionan en el panel de Cloudflare (`keep_vars: true` en wrangler.jsonc). Detalle en docs/ops/SERVICIOS.md.
- **Supabase staging:** proyecto `fkbnznccsoqdniaqviev` («the-gala-alliance»).
  - Sin usuarios reales. Producción irá en un proyecto aparte, que aún no existe.
  - Migraciones en `supabase/migrations/`. Las de staging se pueden aplicar con A3; las de producción, nunca sin Gala.
- **Correo:**
  - `contact@thegalaalliance.com` se reenvía al Gmail de Gala (Cloudflare Email Routing).
  - En Resend, el dominio `thegalaalliance.com` está creado en la región eu-west-1, **pendiente de añadir sus registros DNS en Cloudflare y verificarlo**.
  - Una vez verificado: `EMAIL_FROM="The Gala Alliance <contact@thegalaalliance.com>"` y envío SMTP de Supabase a través de Resend. Hasta entonces, el registro de terceros no recibe el correo de confirmación.

## Pendiente de configurar (parte de Gala o L5)

1. Secretos en Cloudflare:
   - `SUPABASE_SECRET_KEY`: la anterior quedó expuesta y hay que rotarla.
   - `STRIPE_SECRET_KEY` (modo test), `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `ANTHROPIC_API_KEY`, `COLLEGE_SCORECARD_API_KEY`.
2. `NEXT_PUBLIC_SITE_URL=https://thegalaalliance.com` en las variables de build y de runtime, y volver a desplegar.
3. Supabase, sección Auth:
   - Site URL `https://thegalaalliance.com`.
   - Redirects: `https://thegalaalliance.com/**`, `https://www.thegalaalliance.com/**` y la de workers.dev.
   - Plantillas de correo con `token_hash`.
   - SMTP a través de Resend.
4. Stripe en modo test: webhook a `/api/stripe/webhook` con 9 eventos (lista en docs/ops/SERVICIOS.md) y portal de clientes guardado.

## Producto: especificación y estado

- **Especificación acumulativa:** `docs/product/SPEC_V3_ACUMULATIVA.md`.
  - Módulos: 02 Agent & Agency OS, 03 Coach & Scout y 04 University Experience. El siguiente es Family Experience.
  - Sigue sus secciones 0, 35 y 49: auditar antes de cambiar, no inventar, entregar por etapas con pruebas negativas.
- **Auditoría frente a la especificación:** `docs/product/AUDITORIA_SPEC_V3.md` (PR #149).
  - Cumplimiento aproximado: 02 ≈ 80 %, 03 ≈ 65 %, 04 ≈ 30 %.
- **Siguiente etapa recomendada (seguridad primero, tamaño S/M, sin decisiones de producto):**
  1. Quitar a admissions el acceso a notas privadas de scouting.
  2. `is_verified_recruiter()`: tener en cuenta el rol del miembro y si la organización está suspendida.
  3. Compliance: que vea solo los casos de su cola.
  4. Registrar en la auditoría las 5 exportaciones CSV y respetar `allow_export`.
  5. Pruebas negativas entre agencia y agencia, entre universidad y agencia, y sobre Storage.
- **Decisiones de Gala que bloquean el resto:**
  - Recruiting Case común.
  - Cómo existe el scout independiente.
  - Qué ve cada rol institucional.
  - Si las reglas NCAA bloquean o solo avisan.
  - Qué documentos se guardan para admissions.
  - Si las organizaciones se archivan o se borran.
  - Qué papel tiene compliance.

  Pregúntaselas antes de tocar esas partes.
