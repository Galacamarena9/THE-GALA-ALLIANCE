# Motor de automatizaciones (Addendum §5)

Avisos y tareas que salen solos, sin que nadie tenga que acordarse. Versión mínima: cuatro reglas, idempotentes, auditables y con los mismos permisos que la RLS.

Migración: `supabase/migrations/20270103000100_automation_engine.sql`. Espejo puro (interfaz y pruebas): `src/lib/domain/automations.ts`.

## Reglas

| Regla (`rule`) | Cuándo | A quién | Ventana de deduplicación |
|---|---|---|---|
| `deadline` | Oferta pendiente (`athlete_offers.deadline`) u oportunidad publicada que el atleta sigue o a la que se presentó, a **7 y 2 días** | Atleta · tutor con permiso (`athlete.offers.view` / `athlete.deadlines.view`) · agentes asignados con `offers.view` / `deadlines.manage` (alcance de la representación) | `d7:<fecha>` / `d2:<fecha>` (+ atleta en oportunidades) |
| `offer_recorded` | Oferta registrada en los últimos 3 días | Atleta si la registró otra persona · agentes asignados con `offers.view`. Tarea «Revisar la oferta de X» en el proceso de la agencia con esa universidad (`recruiting_case_tasks`, asignada al responsable del proceso). La familia ya recibe su aviso al instante (`family_notify_offer`). | `recorded` (avisos) · `case:<id>` (tarea, `offer_task`) |
| `document_expiry` | `athlete_documents.expires_on` caducada o a ≤ 30 días | Atleta · tutor con `athlete.documents.view` (sin título del documento). Se marca `expiry_state` y se crea una fila «(nueva versión)» con `replaces_id` → la anterior se conserva (no se puede sobrescribir su archivo, sí borrarlo). | `expiring:<fecha>` / `expired:<fecha>` |
| `passport_incomplete` | Entre el día 7 y el 30 tras el alta del atleta, si falta lo esencial (deporte y posición, año de graduación, equipo y nivel, nota media, Highlight Reel) | Solo el atleta, con la lista de lo que falta | `d7` (una vez) |

Las reglas `deadline` y `offer_recorded` se pueden desactivar por agencia (pantalla **Organización → Avisos automáticos**, `/app/organization/automatizaciones`; solo owner/admin de la agencia; cada cambio va a `audit_logs` como `automation_settings.updated`). Sin fila de ajustes, están activas.

## Garantías

- **Idempotencia**: cada envío inserta en `automation_dispatches` con clave única `(rule, object_id, time_window, recipient_id)` (`unique nulls not distinct`). Si ya existe, no se avisa. No depende de `notifications`: un usuario que borra su aviso no lo recibe otra vez.
- **Permisos**: antes de avisar a un tutor o agente, `automation_user_can()` evalúa en nombre de esa persona las mismas funciones que usan las políticas (`guardian_has_scope`, `agent_can_via`) y restaura las claims al terminar. Un miembro de la agencia sin asignar, otra agencia, un tutor sin el permiso o una representación caducada/revocada no reciben nada.
- **Preferencias**: los avisos pasan por `notify()`, que respeta las categorías silenciadas del usuario.
- **Auditoría**: `automation_runs` (una fila por regla y ejecución: avisos, tareas, documentos marcados, error). Solo admins de plataforma (RLS `is_admin()`); se ve en **Operaciones Gala → Cumplimiento → Automatizaciones**.
- **Aislamiento de fallos**: cada regla corre en su propio bloque; un error queda en `automation_runs.error` y las demás siguen.
- **Interruptor de emergencia**: feature flag `automations` (Operaciones → Funcionalidades). Apagado, la ejecución se registra como `skipped`.
- **Conservación**: `automation_dispatches` 13 meses; `automation_runs` 90 días (lo purga la propia ejecución).

## Ejecución

El repositorio ya usa pg_cron, así que el motor es una función SQL programada:

```sql
-- la migración lo deja programado si pg_cron existe (cada hora, minuto 23)
select cron.schedule('gala-automations', '23 * * * *', 'select public.automation_run()');
```

- `automation_run()` no está expuesta a la API (`revoke … from public, anon, authenticated`): solo la ejecutan pg_cron o el SQL Editor de Supabase. Un bloqueo `pg_try_advisory_xact_lock` evita dos ejecuciones a la vez.
- Sin pg_cron (entorno local o un proyecto sin la extensión): ejecutar a mano `select public.automation_run();` desde el SQL Editor, o activar pg_cron en Supabase (Database → Extensions) y volver a lanzar el `cron.schedule` de arriba. No hace falta ninguna ruta HTTP ni secreto: por eso no se ha creado.
- Ver el estado: `select * from public.automation_runs order by started_at desc limit 20;` o el panel de Operaciones (aparece también en «Jobs programados»).

## Rollback

Al final de la migración (bloque `ROLLBACK`): `cron.unschedule('gala-automations')`, borrar el flag, funciones, trigger `guard_document_expiry`, las 4 columnas nuevas de `athlete_documents` y las tablas `automation_*`. Las filas «(nueva versión)» ya creadas son documentos normales del atleta y no se borran.

## Pruebas

- RLS / SQL: `supabase/tests/rls.test.mjs`, bloque «Automatizaciones» (AU-1…AU-10): destinatarios autorizados y no autorizados, idempotencia (dos ejecuciones y borrado de avisos), ajustes solo por admin de esa agencia, regla desactivada, permiso revocado, registro solo para admins.
- Unit: `src/lib/domain/automations.test.ts`.
- e2e + axe: `e2e/automations.spec.ts` sobre `/preview/agency-automations*` y `/preview/admin-automations*`.
