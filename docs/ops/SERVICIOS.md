# Servicios y conexiones (staging en Cloudflare Workers)

Qué tiene que estar configurado para que cuentas, pagos, correo e IA funcionen, y cómo se comporta la web si falta algo.
El estado real se ve en **Operaciones Gala → Cumplimiento → «Estado de servicios»** (solo admins con doble factor).
Solo se comprueba si cada clave existe, nunca su valor.

## 1. Cloudflare → Workers → `the-gala-alliance` → Settings → Variables and Secrets

| Variable | Tipo | Si falta |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Texto (también como variable de **build**) | No funciona nada. |
| `NEXT_PUBLIC_SITE_URL` = `https://the-gala-alliance.gala-camarena.workers.dev` | Texto (también de build) | Los enlaces de los correos usan la dirección de la visita (ya no `localhost`). |
| `SUPABASE_SECRET_KEY` | Secreto | Webhook de Stripe, lista de espera pública y verificación de correo institucional no funcionan (lo dicen). |
| `STRIPE_SECRET_KEY` (modo test), `STRIPE_MODE=test` | Secreto / texto | Los planes se solicitan en lugar de pagarse. |
| `STRIPE_WEBHOOK_SECRET` | Secreto | El webhook responde 503 y Stripe reintenta durante 3 días. Sin él (o sin `SUPABASE_SECRET_KEY`) tampoco se ofrece pagar: los planes se solicitan, para no cobrar sin activar el plan. También hace falta que `STRIPE_MODE` coincida con la clave (`live` solo con `sk_live_`). |
| `RESEND_API_KEY`, `EMAIL_FROM` | Secreto / texto | No se envía ningún correo de la app; la app lo dice y lo registra. |
| `ANTHROPIC_API_KEY` (+ `ANTHROPIC_MODEL`) | Secreto | Gala IA responde solo con datos (sin redactar); la búsqueda en lenguaje natural pide usar filtros. |
| `COLLEGE_SCORECARD_API_KEY` | Secreto | El importador de universidades avisa de que falta la clave. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Texto (build) | Opcional: sin captcha. |

Las `NEXT_PUBLIC_*` se incrustan al compilar: tras cambiarlas hay que volver a desplegar.

## 2. Supabase (staging `fkbnznccsoqdniaqviev`) → Authentication

1. **URL Configuration**: Site URL = la URL `*.workers.dev`; Redirect URLs = `https://the-gala-alliance.gala-camarena.workers.dev/**`.
2. **Correo (lo más importante)**. El SMTP por defecto de Supabase solo envía a direcciones del equipo del proyecto y unos pocos
   correos por hora: el registro de cualquier otra persona falla al enviar la confirmación. La app ya no da error genérico:
   dice «Ahora mismo no podemos enviar el correo de confirmación» y lo deja en el log (`auth.error`).
   - Para abrir el registro a terceros: **Custom SMTP** con Resend (`smtp.resend.com`, puerto 465, usuario `resend`,
     contraseña = clave de Resend) **y un dominio propio verificado en Resend**. Con `onboarding@resend.dev` Resend solo
     entrega a la dueña de la cuenta.
   - Mientras tanto, prueba los flujos con tu propio correo.
3. **Plantillas de correo (recomendado)**: para que el enlace funcione aunque se abra en otro dispositivo, cambia el enlace de:
   - *Confirm signup* y *Magic Link*: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email`
   - *Reset Password*: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery`
   (`/auth/callback` acepta las dos formas: `?code=` y `?token_hash=&type=`).
4. **Multi-Factor**: TOTP activado (los admins deben tener doble factor para entrar al panel).
5. **Rate Limits**: las llamadas de cuentas salen del servidor de Cloudflare, así que Supabase ve pocas IPs. Si aparece
   «Demasiados intentos» para todo el mundo, sube los límites de *sign-in/sign-up*. La app añade su propio límite por
   conexión (10 entradas / 5 min, 5 altas / 10 min, 5 correos de contraseña / 15 min) y el captcha si se activa
   (Turnstile: clave secreta en *Attack Protection*).

## 3. Stripe (modo test)

- Webhook: `https://the-gala-alliance.gala-camarena.workers.dev/api/stripe/webhook` con los eventos
  `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.paid`, `invoice.payment_failed`,
  `charge.refunded`, `charge.dispute.created|closed`. Copia el *signing secret* en `STRIPE_WEBHOOK_SECRET`.
- Portal de clientes: guarda una configuración en *Settings → Billing → Customer portal* (sin ella, «Gestionar
  facturación» vuelve con un aviso de error en vez de abrir el portal).
- El webhook es idempotente: un reintento no duplica plan, avisos ni auditoría.

## 4. Comprobaciones

- `GET /api/health` → `{status, db, durationMs, version}` para monitores. Con `?detalle=1` y sesión de admin añade
  `integrations` (booleans). Nunca devuelve valores.
- Logs (Cloudflare → Observability): `integration_not_configured`, `auth.error`, `auth.rate_limited`, `auth.callback_failed`,
  `email.send_failed` (`resend_sandbox_only_owner` = remitente de pruebas), `stripe.request_failed`, `stripe_webhook_*`,
  `ai.model_failed`, `scorecard.request_failed`. Sin emails, claves ni contenido.

## 5. Seguridad (decisiones)

- CSP sin `unsafe-eval` en producción, con `script-src-attr 'none'`, `object-src 'none'`, `frame-ancestors 'none'` y
  `form-action` limitado a la web y a Stripe. `'unsafe-inline'` en scripts se mantiene: quitarlo exige un nonce por
  petición (todas las páginas dinámicas, más CPU por visita en el plan gratis) y el proxy en Node es experimental en OpenNext.
- Cookies de sesión de Supabase: `Secure` (HTTPS), `SameSite=Lax`, `path=/`. No pueden ser `HttpOnly` porque el doble factor,
  la subida de archivos y el chat las leen desde el navegador.
- El proxy nunca tumba una página: si Supabase no responde, deja pasar y cada página exige su sesión.
