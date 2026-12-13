# Auditoría técnica frente a la Product Spec v3 (módulos 02, 03 y 04)

**Fecha:** 04-12-2026 · **Base auditada:** `origin/main` en `327a42c` (PR #145) · **Spec:** `The_Gala_Alliance_Product_Spec_v3_University_Experience.docx` (convertida a markdown, 2 585 líneas, leída entera).

Este documento responde a las secciones 0, 18, 35 y 49 de la spec: **auditar antes de programar** y entregar primero un informe técnico y un mapa de componentes reutilizables. **No se ha cambiado código de la app ni se ha aplicado ninguna migración.** Las consultas a staging (`fkbnznccsoqdniaqviev`) han sido solo `SELECT`.

## Cómo se ha hecho y límites

| Fuente | Qué se hizo |
|---|---|
| Código (`src/`, 581 ficheros) | Lectura de rutas, server actions, route handlers, `lib/domain`, `lib/data` y navegación por rol. |
| Migraciones (`supabase/migrations`, 102 ficheros) | Lectura de tablas, funciones y políticas de las entidades de la spec. |
| Staging | Solo `SELECT`: inventario de tablas, vistas, funciones, políticas, buckets, recuentos e historial de migraciones; definición real de `org_role_caps`, `can_view_athlete` e `is_verified_recruiter`. |
| `supabase/tests/rls.test.mjs` | **Ejecutado** contra una base desechable local (stub de Supabase + las 102 migraciones): **510 pruebas OK · 0 fallidas** (04-12-2026). |
| e2e (`e2e/`, 28 specs, ~171 `test(`) | Inventario. **No ejecutados** en esta auditoría: lo que dependa solo de e2e figura como NO COMPROBADO. |

Leyenda de la matriz: **IMPLEMENTADO** (con evidencia de archivo:línea, tabla, política o test) · **PARCIAL** · **NO EXISTE** · **FUERA DE MVP** (la propia spec lo pone en fase 2 o posterior) · **NO COMPROBADO**. Ninguna fila se marca IMPLEMENTADO sin evidencia.

---

## 1. Resumen ejecutivo

| Módulo | Cumplimiento aproximado del alcance MVP | Lectura |
|---|---|---|
| **02 · Agent & Agency OS** | **≈ 80 %** | El núcleo de agencia existe y está probado en la BD: organización y roles, invitación y reclamación del atleta, representación con alcance y revocación, cartera, procesos con historial, tareas y vista compartida con el atleta. Faltan: auditoría de exportaciones, programa deportivo en el proceso, etapas configurables y pruebas de Storage para agencias. |
| **03 · Coach & Scout Experience** | **≈ 65 %** | El modo staff universitario/club está muy avanzado: verificación manual por programa, Discovery con permisos, listas, candidatos con etapa interna, necesidades de plantilla, notas y tareas. Faltan: **evaluaciones con rúbrica y evidencia** (no hay nada), el **scout independiente** como arquetipo, el coach de club como contribuidor autorizado por el atleta, las referencias normativas versionadas y un Recruiting Case común. |
| **04 · University Experience** | **≈ 30 %** | Sirven como base la organización universidad, los programas, los equipos, los roles `admissions`/`compliance`, las tareas y la auditoría. No existen la cola de compliance, las unidades/departamentos, la política institucional, el checklist internacional ni la vista de Access & Audit. **Dos criterios de aceptación de la sección 46 se incumplen hoy en la BD** (ver H1 y H2). |

El porcentaje cuenta IMPLEMENTADO = 1 y PARCIAL = 0,5 sobre los criterios de aceptación, las pantallas MVP y las entidades de cada módulo, sin contar lo FUERA DE MVP. Es una aproximación de orden de magnitud, no una métrica de calidad.

### Hallazgos de seguridad que bloquean el MVP institucional (verificados en staging)

- **H1 · Admissions lee notas privadas de scouting.** `org_role_caps('admissions')` = `{candidates, academic, notes, tasks}` (`supabase/migrations/20261120000500_verification_discovery_shortlists.sql:319`, igual en staging). La política `org_notes_select` exige solo `org_can(organization_id, 'notes')` (`20261117001000_coach_portal.sql:394`). Incumple la spec 46 («un usuario de admissions no puede abrir notas privadas de scouting»). Ningún test lo cubre: el test `roles: admisiones…` (`rls.test.mjs:1481`) solo comprueba `discover` y `academic`.
- **H2 · La visibilidad de atletas no depende del rol dentro de la organización.** `is_verified_recruiter()` (`20261113000100_foundation.sql:420`, igual en staging) devuelve `true` para **cualquier miembro** de una universidad o club verificado, sea cual sea su `member_role` (`viewer`, `staff`, `compliance`, `admissions`…), y no mira `org_status`. `can_view_athlete` la usa para `verified_orgs` y para **menores con tutor activo**. Un futuro rol de procurement/IT vería perfiles por defecto (incumple spec 46 y 42.1) y un `viewer` ve menores. Contradice además la spec 24.2: «un rol de coach no equivale a permiso global».
- **H3 · Compliance ve todos los candidatos y necesidades de su organización.** `compliance` tiene `candidates` (`…verification_discovery_shortlists.sql:320`), y con eso pasa `candidates_select` y `needs_select` (staging). La spec 42.1 pide que compliance vea solo los casos enviados a su cola.
- **H4 · Ninguna exportación queda auditada.** `/api/agency/export`, `/api/agency/portfolio/export`, `/api/recruit/export`, `/api/lists/export` y `/app/settings/export` generan el CSV sin escribir en `audit_logs` ni en `org_activity` (el `kind 'export'` existe en `org_activity`, `coach_portal.sql:118-121`, pero no se usa). Además, `/api/recruit/export` no consulta `passport_field_policies.allow_export`. Incumple 14 (#11), 24.1, 27.4, 32 y 42.1.

> **Corrección (slice 1):** H1, H2 y H3 se corrigen en `supabase/migrations/20270104000100_role_matrix_least_privilege.sql` (catálogo `org-policy-2027-01-04`). Pruebas negativas `MATRIZ-*` en `supabase/tests/rls.test.mjs`. `analyst` conserva la visibilidad porque ya tenía `discover`; si debe ver menores sigue siendo la decisión D3.

> **Corrección (slice 2):** H4 se corrige en `supabase/migrations/20270104000200_export_audit.sql` (`log_export` y `athlete_export_flags`). Las seis rutas de exportación registran en `audit_logs` (y en `org_activity` si hay organización) antes de entregar el archivo: si el registro falla, no hay archivo. Las exportaciones de shortlists y de listas guardadas respetan `allow_export` (altura y vídeo); sin preferencia del atleta, la celda dice «Sin permiso del atleta». `log_export` comprueba que la lista pertenece a la organización y frena a 120 exportaciones por persona y hora. Pruebas `EXP-*` en `supabase/tests/rls.test.mjs` y `src/lib/domain/export-policy.test.ts`. Límites: la auditoría cubre las rutas de la aplicación, no la lectura directa por la API que la RLS ya permite; la finalidad se registra por tipo de exportación (pedírsela al usuario es una decisión de producto); el atleta aún no tiene pantalla para permitir la exportación (pendiente de producto). La exportación de cartera de agencia aplicaba `allow_export` solo en parte: ver la corrección de diciembre de 2026 más abajo.

> **Corrección (revisión funcional, diciembre de 2026):** la columna «Verificación» del CSV de «Mis atletas» (`/api/agency/portfolio/export`) decía si el atleta tenía vídeo y estadísticas validadas sin consultar `allow_export`. Ahora consulta `athlete_export_flags`, que devuelve también `allow_stats` (`supabase/migrations/20270105000100_export_flags_stats.sql`). Sin permiso, cada bloque sale como «Sin permiso del atleta», tenga el dato o no. Pruebas en `crm-export.test.ts` y `EXP-5`. Sigue pendiente de producto: el atleta no tiene pantalla para dar este permiso, así que hoy todas las exportaciones muestran «Sin permiso del atleta» en esos bloques. Además, Deporte y Posición (bloque `sport`) salen en las exportaciones sin consultar `allow_export`; decidir si deben hacerlo es de Gala.

> **Corrección (slice 3, solo pruebas):** el bloque `AISL-*` de `supabase/tests/rls.test.mjs` cubre lo que faltaba de 14 #12 y 32 #7/#12, sin cambiar el producto:
> - **(a) Segunda agencia, no una marca:** no lee ni escribe procesos, historial, tareas, contactos ni envíos (`case_outreach`) de la primera.
> - **(b) Storage de `athlete-documents` con agencia:**
>   - sin concesión, no;
>   - con concesión y `documents.view`, sí;
>   - con la concesión caducada, sin el permiso o con la concesión revocada, no;
>   - tampoco un miembro de la agencia sin asignar.
> - **(c) Universidad y agencia:** la universidad no ve procesos de agencia, y la agencia no ve `org_candidates`, `org_notes` ni `recruiting_needs` de la universidad.
> - **(d) Ruta adivinada:** otra agencia no abre ni sube archivos en la carpeta del atleta, ni siquiera con una concesión a su nombre si no lo representa.
>
> Ninguna prueba encontró un fallo de acceso. Dos barreras resultaron más estrictas de lo esperado: `delete` en `recruiting_cases` no se concede a `authenticated` (`agency_core.sql:246`: solo `select, insert, update`), y crear un proceso en nombre de otra agencia lo para `owner_not_member`.

---

## 2. Inventario real

### 2.1 Base de datos (staging, 04-12-2026, solo SELECT)

| Elemento | Valor |
|---|---|
| Tablas `public` | **175**, todas con RLS (0 sin RLS). 6 sin ninguna política, deny-all y acceso solo por funciones: `outreach_suppressions`, `passport_views`, `rate_limit_events`, `stripe_events`, `waitlist_attempts`, `waitlist_tokens`. |
| Vistas | 3: `agency_roster`, `athlete_directory`, `admin_representation_conflicts`. |
| Funciones `public` | 437. |
| Políticas | 372 en `public` y 11 en `storage.objects`. |
| Buckets | 3, todos privados: `athlete-documents` (10 MB; pdf/jpeg/png), `athlete-photos` (5 MB; jpeg/png/webp) y `verification-evidence` (5 MB; pdf/jpeg/png). |
| Datos | 1 usuario en `auth.users`; 0 organizaciones, 0 `athlete_profiles`, 0 `recruiting_cases` y 0 `org_candidates`. No hay perfiles reales de menores en staging. |
| Migraciones aplicadas | 105, la última `20270103000100 automation_engine`, que coincide con la última del repo. |

**Políticas de Storage** (staging):

- `athlete-documents`: el dueño o la familia con `view_documents` / `edit_profile`, más `docs_storage_select_org_grant` (organización con concesión vigente vía `org_has_document_grant`). Definida en `20261123000100_09_supabase_hardening.sql:216`.
- `athlete-photos`: lectura con `can_view_athlete(owner,'profile')`; escritura del dueño o la familia.
- `verification-evidence`: el dueño y el admin.

**No hay bucket ni carpeta de organización**: agencias y universidades no guardan archivos propios. Es coherente con la spec (metadatos primero), pero conviene dejarlo documentado.

**Desfase del historial de migraciones.** Los ~40 primeros `version` de staging no coinciden con los nombres de fichero del repo: se aplicaron por MCP con otra marca de tiempo y algunas están partidas (`foundation_part1..3`, `coach_portal_part1..2`). Hay además dos nombres en staging sin fichero homónimo (`fixed_search_path`, `coach_crm_and_document_expiry`). Desde `20261121000100` coinciden uno a uno. **NO COMPROBADO** que el esquema sea equivalente columna a columna: existe `npm run drift`, que no se ha ejecutado.

### 2.2 Tablas por dominio relevantes para la spec

| Dominio | Tablas (archivo:línea de creación) |
|---|---|
| Identidad y organizaciones | `profiles`, `user_roles` (`foundation.sql:75`), `organizations` (`foundation.sql:383`), `organization_members` (`foundation.sql:401`, con `member_role`, `agency_role`, `program_scope`, `team_scope`), `organization_membership_records` (`verification_discovery_shortlists.sql:163`), `organization_invitations`, `organization_domains`, `program_memberships` (`…:240`), `admin_roles`. |
| Athlete Passport | `athlete_profiles` (`foundation.sql:161`), `athlete_academics`, `athlete_statistics` (con `source`, `source_url`, `verified_by_org`, `competition`), `athlete_videos`, `athlete_links`, `athlete_goals`, `athlete_languages`, `athlete_achievements`, `athlete_career`, `private_profile_data`, `athlete_discovery_settings` (`…:633`), `passport_field_policies` (`…:651`). |
| Agencia | `agency_contacts` (`20261116000700_agency_core.sql:39`), `recruiting_cases` (`:61`), `recruiting_case_activities` (`:123`), `recruiting_case_tasks` (`:165`), `agency_athlete_notes` (`20261114000100_agent_workspace.sql:16`), `agency_athlete_invites` (`20261215000100_agency_portfolio_invites.sql:9`), `case_outreach` (`20261216000100_coach_outreach.sql:22`), `outreach_events` (`20261208000100_outreach.sql:41`), `agent_representations` + `representation_permissions` (`12a_representation_model.sql:131`), `representation_assignments` (`:153`), `representation_agreements` (`:188`), `representation_coverage`, `representation_conflicts`, `representation_fee_attestations`, `professional_credentials` (`12_agents_foundation.sql:18`). |
| Universidad, club y coach | `institutions` (`20261113000400_trust_and_connectivity.sql:12`), `institution_programs` (`20261117000500_universities_v2.sql:8`), `org_programs` (`coach_portal.sql:89`), `org_teams` (`11a_teams_seasons_opportunity_core.sql:56`), `sports_seasons` (`:19`, catálogo global), `recruiting_needs` (`coach_portal.sql:157`), `org_candidates` (`:189`), `org_shortlists` (`:279`), `org_shortlist_members` (`:313`), `org_notes` (`:384`), `org_tasks` (`:409`), `info_requests` (`:490`), `org_activity` (`:113`), `org_labels`, `org_saved_searches` (`verification_discovery_shortlists.sql:791`), `shortlist_access`, `club_roster` (`documents_clubs_analytics.sql:80`), `club_recommendations` (`20261116000400_club_recommendations.sql:5`). |
| Pipeline del atleta | `saved_items` (`gala_match_v2.sql:85`), que hace de proceso; `pipeline_events` (`opportunity_pipeline.sql:57`), `pipeline_tasks`, `pipeline_contacts`, `process_documents`, `applications` + `application_status_history`. |
| Verificación y confianza | `verification_requests` (`verification_discovery_shortlists.sql:341`), `verification_checks`, `verification_evidence`, `verification_decisions`, `institution_claims`, `email_verifications`. |
| Documentos y consentimiento | `athlete_documents` (`documents_clubs_analytics.sql:9`), `document_access_grants` (`11a_participation_model.sql:250`, con `purpose`, `expires_at`, `revoked_at`), `consents`, `guardian_attestations`, `parent_athlete_links`, `family_policies`. |
| Comunicación | `contact_requests` (`trust_and_connectivity.sql:179`), `contact_messages`, `contact_thread_reads`, `user_blocks`, `notifications`, `recruiting_links`, `recruiting_link_views`. |
| Auditoría y operaciones | `audit_logs` (`foundation.sql:757`, con `organization_id`, `program_id`, `actor_role`, `reason`, `classification`), `org_assignment_log`, `safety_cases`, `moderation_*`, `support_*`, `automation_*`, `break_glass_grants`. |
| Negocio | `plan_catalog`, `subscriptions`, `entitlements`, `seat_assignments`, `usage_counters`, `billing_*`, `stripe_events`, `brand_*`, `campaign_*`. |

**No existen** (búsqueda en migraciones, código y staging): rúbricas, informes o evidencias de evaluación; referencias normativas versionadas; cola de compliance; unidades/departamentos; política institucional; plantillas de checklist institucional; snapshots de informes institucionales; vendor review; arquetipo de scout independiente.

### 2.3 Rutas y pantallas (123 `page.tsx`)

Por experiencia (navegación en `src/lib/domain/navigation.ts:82-121` y `:211-402`):

- **Agencia** (`agent`): `/app` (agent home), `/app/portfolio`, `/app/portfolio/[athleteId]` (Ficha 360), `/app/portfolio/trials`, `/app/pipeline` (tablero y tabla, `pipeline/page.tsx:23,129-130`), `/app/pipeline/[id]`, `/app/pipeline/team`, `/app/contacts`, `/app/lists`, `/app/discover`, `/app/opportunities/discover`, `/app/organization`, `/app/organization/automatizaciones`, `/app/inbox`.
- **Universidad, coach y club** (`university`/`coach`, un único modo con indicador `clubStaff`, `navigation.ts:321-350`): `/app/recruit`, `/app/recruit/discover`, `/app/recruit/shortlists`, `/app/recruit/shortlists/[id]`, `/app/recruit/candidates`, `/app/recruit/candidates/[athleteId]`, `/app/recruit/needs`, `/app/recruit/tasks`, `/app/recruit/trials`, `/app/recruit/compare`, `/app/verify`, `/app/verify/start`, `/app/verify/email`, `/app/club`, `/app/organization`, `/app/opportunities/new`.
- **Atleta y familia**: `/app/athlete`, `/app/athlete/passport`, `/app/process`, `/app/process/[id]`, `/app/share`, `/app/requests`, `/app/documents`, `/app/agents`, `/app/family/*`, `/app/settings` (visibilidad, exportación y baja).
- **Admin**: `/app/admin/*` (global, panel, ops, safety, moderación, soporte, analytics, difusión, lista de espera).
- **Públicas y otras**: `/athlete/[username]`, `/r/[token]`, `/invite/agencia/[token]`, `/invite/[token]`, `/join/[token]`, `/roster/[token]`, `/preview/[screen]` (fixtures sin datos reales: `src/lib/preview/*`), `/print/*`.

### 2.4 Server actions y route handlers

- **47 módulos `"use server"`** en `src/app/actions/`. Los relevantes: `agency-cases.ts`, `portfolio.ts`, `portfolio-invites.ts` (importación CSV/XLSX), `outreach.ts`, `coach-outreach.ts`, `recruit.ts`, `recruiting.ts`, `lists.ts`, `discovery.ts`, `organization.ts`, `verification.ts`, `privacy.ts`, `consent.ts`, `guardian.ts`, `family.ts`, `trials.ts` y `automations.ts`.
- **Route handlers (14):** exportaciones (`api/agency/export`, `api/agency/portfolio/export`, `api/recruit/export`, `api/lists/export`, `app/settings/export`, `api/admin/lista-de-espera/export`); `api/documents/[id]` (abre con `rpc('document_open')` y una URL firmada de 60 s); `api/gala-ia`; `api/stripe/webhook`; `api/health`; `auth/callback`; `app/go`; `app/athlete/calendar.ics`; `api/lista-de-espera/baja`.

### 2.5 Integraciones (`src/lib/integrations.ts:8`)

`supabase`, `supabaseAdmin`, `siteUrl`, `stripe`, `stripeWebhook`, `email` (Resend), `ai` (Anthropic), `scorecard` (College Scorecard, datos de instituciones) y `captcha`. No hay integración de calendario, Gmail/Microsoft, SSO, vídeo, NCAA ni SIS, como pide la spec para el MVP. Los vídeos son enlaces (`athlete_videos`, `athlete_links`). Las fuentes oficiales se reconocen por URL sin llamar a APIs (`src/lib/domain/official-sources.ts:1-5`).

### 2.6 Tests

- **RLS:** `supabase/tests/rls.test.mjs` (5 193 líneas, 508 `check(`), **510 OK / 0 fallidas** en la ejecución de hoy. Cubren aislamiento entre organizaciones, menores, familia, representación, revocación en vivo, Storage (P10C, 14 referencias a `storage.objects`), IDOR, enumeración y concurrencia.
- **Unitarios:** ~70 ficheros (`package.json` → `test:unit`). No se han ejecutado.
- **e2e (Playwright):** 28 specs. No se han ejecutado. Ninguno prueba acceso cruzado entre organizaciones; ese control vive en el test RLS.

---

## 3. Matriz de cumplimiento

### 3.1 Módulo 02 · Agent & Agency OS

**Criterios de aceptación (sección 14)**

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | Organización y miembros con roles distintos | IMPLEMENTADO | `organization_members.agency_role` con check `owner, admin, manager, recruiter, scout, compliance, viewer, athlete_manager, operations` (`12_agents_foundation.sql:13`). Tests `ONB-3` (`rls.test.mjs:5045`) y `rol de solo lectura…` (`:1193`). |
| 2 | Invitación del atleta vinculada a su Passport | IMPLEMENTADO | `agency_athlete_invites` (token con hash), `/invite/agencia/[token]`. Tests C1-1…C1-4 (`rls.test.mjs:4164`). |
| 3 | Relación autorizada atleta-agencia | IMPLEMENTADO | `agent_representations` + `representation_permissions` (`12a…:131`). Tests P12A-1…P12A.1 §79 (desde `rls.test.mjs:2938`). |
| 4 | Asignar recruiter responsable | IMPLEMENTADO | `representation_assignments` (`12a…:153`), `recruiting_cases.owner_id`. Test «P12A.1 §38-44 … un solo primario». |
| 5 | Crear universidad, programa y contacto | PARCIAL | Contacto: `agency_contacts` (`agency_core.sql:39`), test `rls.test.mjs:1140`. Universidad: solo admin importa `institutions` (test «solo admin importa instituciones»); la agencia usa texto libre en `recruiting_cases.institution_name`. **El programa deportivo no se enlaza con el proceso** (no hay `program_id`). |
| 6 | Abrir proceso atleta-programa | IMPLEMENTADO (atleta + institución + ciclo) | `recruiting_cases` (`agency_core.sql:61`); test `rls.test.mjs:1144`. Limitación: `unique (agency_id, athlete_id, institution_name, cycle)` (`:82`) impide dos procesos en la misma institución con distintos programas, algo que la spec 5.4 sí permite. |
| 7 | Cambiar estado y registrar interacción | IMPLEMENTADO | Tests `rls.test.mjs:1152` y `:1157`. |
| 8 | Tarea con responsable y fecha | IMPLEMENTADO | `recruiting_case_tasks` (`agency_core.sql:165`); tests `:1157` y «una tarea no se asigna a alguien de fuera». |
| 9 | Historial del proceso | IMPLEMENTADO | `recruiting_case_activities` (`:123`; los `stage_change` no se pueden borrar según la política `case_activities_delete`); `/app/pipeline/[id]`. |
| 10 | El atleta ve solo lo autorizado | IMPLEMENTADO | `shared_with_athlete`; test `rls.test.mjs:1171` (sin notas ni tareas). |
| 11 | Exportar lo permitido y gestionar revocación | PARCIAL | La revocación está (P12A-6 `:3039`, F8-4 `:4068`, P18 §19 `:3692`) y la exportación existe (`api/agency/export`, `api/agency/portfolio/export`). **Las exportaciones no quedan auditadas** (H4). |
| 12 | Una segunda agencia no accede a los datos privados de la primera | PARCIAL | BD: notas, roster, representaciones e invitaciones probados con una segunda agencia (P12B-18 `:3287`, «otra agencia no ve ni puede escribir notas», C1-1). El test de `recruiting_cases`, actividades, tareas y contactos (`:1165`) usa un actor **marca**, no una segunda agencia. **Storage: no hay test con agencia** (P12B-9 `:3266` no toca `storage.objects`). |

**Pantallas (sección 6)**

| Pantalla | Estado | Evidencia |
|---|---|---|
| Overview | IMPLEMENTADO | `/app` → agent home (`src/lib/data/agent-home.ts`, `e2e/agent-home.spec.ts`). |
| My Athletes | IMPLEMENTADO | `/app/portfolio` (alta, invitación, importación, archivo); `e2e/athletes-crm.spec.ts`, `portfolio-import.spec.ts`. |
| Athlete Workspace | IMPLEMENTADO | `/app/portfolio/[athleteId]` (Ficha 360): reutiliza el Passport y añade notas privadas de agencia; no hay segunda ficha. `e2e/athlete-360.spec.ts`. |
| Talent Discovery | PARCIAL | `/app/discover`, `/app/lists`, búsquedas guardadas (`docs/TALENT-SEARCH.md`). No existen el registro de «origen del candidato» ni la evaluación del candidato. |
| Recruiting Pipeline | IMPLEMENTADO | Tablero y tabla (`pipeline/page.tsx:23,129-130`), filtros por atleta y responsable, detalle en `/app/pipeline/[id]`. |
| Universities & Coaches | PARCIAL | `/app/contacts` (privado de la agencia) y `/app/universities` (catálogo). No hay CRUD de programa. |
| Communication | PARCIAL (Fase 2 en la spec) | `/app/inbox` (mensajería segura), borradores con aprobación humana (`case_outreach`, `docs/OUTREACH.md`). |
| Tasks & Calendar | PARCIAL | Tareas de proceso y seguimientos en notas; no hay vista de calendario de agencia. |
| Documents | PARCIAL (Document Vault avanzado: Fase 2) | Acceso a documentos del atleta mediante concesión (`document_access_grants`); no hay pantalla de documentos de agencia. |
| Analytics | FUERA DE MVP | Solo métricas de agencias para admin (`admin_agency_metrics`). |
| Gala AI | FUERA DE MVP (fase 2/3) | `/app/ia` genérica existe; no es contextual a la agencia. |
| Settings | IMPLEMENTADO | `/app/organization` (equipo y roles), `/app/organization/automatizaciones`. |

**Entidades (sección 8)**

| Entidad | Estado | Tabla |
|---|---|---|
| User, Organization, Organization Membership | IMPLEMENTADO | `profiles`, `organizations`, `organization_members` + `organization_membership_records` |
| Athlete Profile | IMPLEMENTADO | `athlete_profiles` y bloques |
| Athlete Sport Profile | PARCIAL | Campos deportivos en `athlete_profiles`, `athlete_statistics` + `sport_stat_definitions`; no hay entidad propia por deporte. |
| Agency Athlete Workspace | IMPLEMENTADO | `agency_athlete_notes`, vista `agency_roster` |
| Representation Relationship | IMPLEMENTADO | `agent_representations` + `representation_*` |
| Access Grant | IMPLEMENTADO | `representation_permissions`, `document_access_grants`, `shortlist_access` |
| Institution | IMPLEMENTADO | `institutions` |
| Sports Program | PARCIAL | `institution_programs` existe, pero `recruiting_cases` no lo referencia |
| Coach Contact | IMPLEMENTADO | `agency_contacts` |
| Recruiting Case | PARCIAL | `recruiting_cases` es propiedad de la agencia (`agency_id NOT NULL`), no la entidad común de la spec (ver 4.2) |
| Pipeline Stage | PARCIAL | 13 estados con `check` fijo (`agency_core.sql:69-72`), los mismos de la spec 5.4; **no configurables** por agencia ni por deporte |
| Activity, Task | IMPLEMENTADO | `recruiting_case_activities`, `recruiting_case_tasks` |
| Document Metadata | IMPLEMENTADO | `athlete_documents` (hash, caducidad, versión) |
| Verification Record | IMPLEMENTADO | `verification_requests/checks/evidence/decisions` |
| Source Record | PARCIAL | Columnas `source`/`source_url`/enum `data_source` (`self_reported, documented, club_verified`); no hay registro de procedencia genérico |
| Audit Event | IMPLEMENTADO (con huecos H4) | `audit_logs` (inmutable: test «nadie puede borrar el registro de auditoría») |

### 3.2 Módulo 03 · Coach & Scout Experience

**Criterios de aceptación (sección 32)**

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | Un coach solo accede al workspace de su institución/programa aprobado | IMPLEMENTADO | `org_can` exige miembro + organización activa + verificada + programa (`verification_discovery_shortlists.sql:307-336`). Tests 7B programas (`:2045`), 7C (`:2213`), 11B aislamiento (`:1871`), 11D A1 IDOR. |
| 2 | Un scout independiente no consulta necesidades ni datos privados de universidades | PARCIAL | **El arquetipo no existe** (no hay `org_type` ni modo scout; `scout` es solo un rol dentro de agencia). Para un no miembro, la RLS de `recruiting_needs` y `org_notes` deniega por defecto («otra universidad no ve nada», `:1492`). |
| 3 | El coach de club solo aporta o consulta lo autorizado por el atleta | PARCIAL | El club es una organización con roster por consentimiento (`club_roster`; tests `:753`, `:761`) y recomendaciones que publica el atleta (`:1062`). No existe un «coach personal» autorizado por campo; el coach de club comparte el modo universidad (`navigation.ts:321`). |
| 4 | El atleta controla por separado discovery, compartición de campos/documentos y contacto | PARCIAL | Discovery: `athlete_discovery_settings` (test `:2088`). Campos: `passport_field_policies` + visibilidad por bloque. Documentos: `info_requests` + concesiones (test `:1524`). Contacto: aceptación por solicitud y bloqueos; **no hay preferencia global «acepto contacto»**. |
| 5 | La revocación bloquea nuevos accesos y se refleja en enlaces y documentos | IMPLEMENTADO | Enlaces (`al revocarlo deja de funcionar…`), concesiones (P10C Storage `:2804`, 11B documentos `:1917`), membresías (7B `:2028`), en vivo (P18 §19 `:3692`). |
| 6 | Evaluación con autor, fecha, versión de rúbrica, contexto y evidencia; sin score global | NO EXISTE | No hay tablas ni pantallas. Solo `org_notes` (texto libre). Tampoco hay score global obligatorio. |
| 7 | Pipeline y notas privadas por organización; agencia ↔ universidad no se leen | IMPLEMENTADO (BD) | Pipelines en tablas separadas (`recruiting_cases` y `org_candidates`) con RLS por organización. Tests `notas internas…otra universidad` (`:1508`) y «Ficha 360: notas de agencia no llegan a una universidad». Falta el test explícito universidad → agencia sobre `org_candidates`. |
| 8 | Recruiting Case relaciona atleta, programa y temporada sin duplicar Passport ni revelar workspaces | PARCIAL | No se duplica el Passport. **No hay caso común**: hay tres pipelines paralelos, de agencia (`recruiting_cases`), universidad (`org_candidates`) y atleta (`saved_items` + `pipeline_events`). |
| 9 | Las reglas muestran fuente, deporte, división, temporada y fecha; si falta → «requiere revisión» | PARCIAL | La ventana NCAA se aplica en la BD (`ncaa_contact_opens_on`, `20261116000100_ncaa_contact_window.sql:8`; espejo en `src/lib/domain/ncaa.ts:3-15`), pero **codificada sin fuente, fecha ni vigencia** como datos. El centro de información (`/app/guia`) enlaza fuentes. No hay estado «requiere revisión». |
| 10 | Contacto con menores sujeto a edad, permisos y salvaguardas | IMPLEMENTADO | Tests «contactar a un menor exige familia vinculada…» (`:580`), MEN-3 (`:2467`), FT-2, F9-3, F6-2 y ventana NCAA (QA coach #3 `:1000`). |
| 11 | Exportaciones y lecturas de documentos protegidos auditadas | PARCIAL | Lectura auditada: `document_open` (test P9 S9-02 `:3739`). Exportaciones: **no** (H4). |
| 12 | Tests de aislamiento, revocación, acceso a campos y Storage | PARCIAL | 510 tests RLS en verde. Faltan Storage con agencia, exportación negativa, rol × visibilidad de atleta (H2) y admissions × notas (H1). |
| 13 | Sin perfiles reales de menores ni documentos sensibles en demo/test | PARCIAL | Staging: 0 perfiles de atleta y 1 usuario (04-12-2026); las previews usan fixtures (`src/lib/preview/fixtures.ts`). Producción: NO COMPROBADO. |

**Pantallas (sección 23)**

| Pantalla | Estado | Evidencia |
|---|---|---|
| Overview | IMPLEMENTADO | `/app/recruit` |
| Discover Athletes (limitado) | IMPLEMENTADO | `/app/recruit/discover`; solo organizaciones verificadas con permiso, deporte obligatorio y menores no filtrables por académico (tests 7B `:2059`, CC-1…CC-6) |
| Watchlists | IMPLEMENTADO | `/app/recruit/shortlists` (privada, equipo o compartida, con motivo, prioridad, asignación y etiquetas internas; tests `:1492`, `:2174`) |
| Athlete Prospect Workspace | IMPLEMENTADO | `/app/recruit/candidates/[athleteId]` |
| Evaluations | NO EXISTE | — |
| Recruiting Board | PARCIAL | `/app/recruit/candidates` con tablero por etapa interna (`BOARD_INTERNAL`); vista de tabla y filtros por ciclo/posición NO COMPROBADOS; `close_reason` existe (`coach_portal.sql:201`) |
| Program & Roster Needs | IMPLEMENTADO | `/app/recruit/needs`, `recruiting_needs` privada |
| Staff & Permissions | IMPLEMENTADO | `/app/organization`, `program_memberships`; test «salida de staff» (`:1585`) |
| Communication Log (manual) | PARCIAL | Mensajería segura y `org_activity`; no hay registro manual de un contacto hecho fuera de la plataforma |
| Compliance Reference | PARCIAL | Ventana NCAA codificada + guía; sin entidad versionada |
| Reports & Analytics | FUERA DE MVP | — |
| Settings & Verification | IMPLEMENTADO | `/app/verify` (identidad, afiliación, programa y cargo por separado), `/app/organization` |

**Entidades (sección 24.1)**

| Entidad | Estado |
|---|---|
| Organization Membership, Institution, Sports Program, Team Season, Program Roster Need, Prospect List, Access Grant, Audit Event | IMPLEMENTADO (`organization_members`, `institutions`, `org_programs`/`institution_programs`, `org_teams` + `sports_seasons`, `recruiting_needs`, `org_shortlists`, `shortlist_access`/`document_access_grants`, `audit_logs`) |
| Recruiting Workspace Item | IMPLEMENTADO como pipeline por organización (`org_candidates`, `recruiting_cases`), pero sin caso común al que colgar |
| Recruiting Case común | PARCIAL (ver 4.2) |
| Contact Event | PARCIAL (`contact_requests`/`contact_messages`, `case_outreach`, `outreach_events`, `org_activity`) |
| Verification Record / Source Record | PARCIAL (la verificación sí; la procedencia en columnas sueltas) |
| Evaluation Rubric / Criteria, Evaluation Report, Evaluation Evidence | NO EXISTE |
| Compliance Rule Reference | NO EXISTE (regla codificada en SQL y TS) |

**Arquetipos (19.1):** staff universitario IMPLEMENTADO · scout independiente NO EXISTE · coach de club PARCIAL.

### 3.3 Módulo 04 · University Experience

**Criterios de aceptación (sección 46)**

| Criterio | Estado | Evidencia |
|---|---|---|
| Un admin crea institución, unidad, programa y temporada con permisos separados | PARCIAL | Organización universidad, `org_programs`, `org_teams`; `sports_seasons` es un catálogo global. **No hay unidad/departamento.** |
| Una solicitud de compliance muestra solo los campos necesarios a revisores autorizados | NO EXISTE | No hay cola. Además compliance ve todos los candidatos (H3). |
| Admissions no abre notas privadas de scouting ni el pipeline de agencia | PARCIAL, **INCUMPLE** la primera mitad | Notas: H1. Pipeline de agencia: inaccesible (RLS `recruiting_cases_select`). |
| Procurement/security no accede a perfiles de atletas por defecto | NO EXISTE el rol; **INCUMPLE** el principio | H2: cualquier miembro de una organización verificada ve perfiles `verified_orgs` y menores con tutor. |
| El ejecutivo ve agregados sin poder reidentificar | FUERA DE MVP | Reporting institucional: fase 2. Hay precedente reutilizable: admin con grupos < 5 ocultos (tests P17 §35/§41, SA-2). |
| Documentos con finalidad, destinatarios, estado y retención visibles | PARCIAL | `document_access_grants.purpose/expires_at/revoked_at`, `info_requests.shared_until`, `athlete_documents.expires_on`. No hay política de retención por institución. |
| Distinguir checklist operativo, decisión institucional y certificación externa | PARCIAL | El checklist del atleta y la guía no certifican elegibilidad. No hay checklist institucional. |
| Pruebas de aislamiento, exportación, revocación y Storage | PARCIAL | Ver 3.2 #12. |

**MVP institucional mínimo (sección 47)**

| Incluye | Estado |
|---|---|
| Institución, programas y temporadas | PARCIAL (sin unidad; temporada global) |
| Membresías y roles | PARCIAL (`member_role` con `admissions`, `compliance`, `athletic_director`, `analyst`, `viewer`; matriz con fallos H1-H3; sin rol procurement/IT) |
| Tareas | PARCIAL (`org_tasks` con responsable, fecha y prioridad; sin audiencia ni unidad) |
| Cola manual de compliance | NO EXISTE |
| Referencias enlazadas y fechadas | PARCIAL (guía con fuentes; sin entidad) |
| Auditoría | PARCIAL (`audit_logs` legible con `org_can('audit')`; sin pantalla Access & Audit ni auditoría de exportaciones) |
| Checklist simple | NO EXISTE (lado institución) |

**Pantallas (sección 41):** Institution Overview PARCIAL (`/app/recruit` es de coach, no institucional) · Programs & Seasons PARCIAL · Compliance Queue NO EXISTE · International Checklist NO EXISTE · Operations Tasks PARCIAL (`/app/recruit/tasks`) · Access & Audit PARCIAL (miembros en `/app/organization`; sin vista de auditoría) · Institutional Reports y Vendor & Security Center FUERA DE MVP.

**Entidades (sección 42):** Institution Membership PARCIAL · Department/Unit NO EXISTE · Institution Policy NO EXISTE · Compliance Review NO EXISTE · Document Request PARCIAL (`info_requests`) · Document Metadata IMPLEMENTADO · Checklist Template/Item NO EXISTE · Institution Task PARCIAL (`org_tasks`) · Institution Report Snapshot y Vendor Review FUERA DE MVP.

---

## 4. Mapa de componentes y entidades reutilizables

### 4.1 Reutilizar tal cual

| Componente | Dónde | Reutilizable para |
|---|---|---|
| **Athlete Passport** + visibilidad por bloque + `can_view_athlete(athlete, block)` | `athlete_profiles` y bloques; función en BD | Workspace de agencia (ya lo hace), Prospect Workspace (ya), scout y coach de club. **Antes hay que corregir H2.** |
| **Discovery con consentimiento**: `athlete_discovery_settings`, `passport_field_policies` (`allow_filter/match/compare/export`), `org_saved_searches` | `verification_discovery_shortlists.sql:633,651,791` | Scout independiente; universidad; `allow_export` para las exportaciones (H4). |
| **Capacidades por organización**: `org_role_caps` + `org_can` / `org_can_scope` (programa y equipo) | `…:307-336`, `11b_clubs_rls.sql` | Base del RBAC institucional; añadir unidad y nuevas capacidades (`compliance_queue`, `checklist`, `audit_view`) en lugar de otro sistema. |
| **Membresías y verificación**: `organization_members`, `organization_membership_records`, `program_memberships`, `verification_requests` (+ checks, evidence, decisions, append-only) | `…:163,240,341` | Alta institucional (40.1), verificación del scout, revocación inmediata (7B). |
| **Concesiones con finalidad y caducidad**: `document_access_grants` + `document_open` (auditado) + `docs_storage_select_org_grant` | `11a_participation_model.sql:250`; `09_supabase_hardening.sql:216` | Document Request de admissions; compartir informes de scout con un destinatario concreto. |
| **Solicitud de información decidida por el atleta**: `info_requests` (`shared_until`) | `coach_portal.sql:490` | Base del Document Request (42) y del checklist internacional. |
| **Representación con alcance**: `agent_representations` + `representation_permissions` + `agent_can(athlete, perm)` | `12a_representation_model.sql` | Modelo de grant por relación que puede copiar el coach de club personal. |
| **Salvaguardas de menores**: `minor_has_active_family`, `contact_requests` con aprobación familiar, `ncaa_contact_closed`, filtros de contacto disfrazado (F6-2) | varias | Toda comunicación coach/scout → menor. |
| **Enlaces revocables** `recruiting_links` (token en BD, caducidad ≤ 90 días, visitas) | `recruiting_links` | Compartir un informe de scout con un destinatario y revocarlo. |
| **Listas** `org_shortlists` + `org_shortlist_members` + `shortlist_access` + promoción explícita a pipeline | `coach_portal.sql:279,313` | Watchlists de scout (cambiando la organización por un workspace de scout). |
| **Auditoría** `audit_logs` (`organization_id`, `program_id`, `actor_role`, `reason`, `classification`) + `org_activity` (con `kind 'export'`) | `foundation.sql:757`; `coach_portal.sql:113` | Access & Audit; auditoría de exportaciones (H4). |
| **Agregados sin reidentificación** (umbral < 5) | funciones del panel admin (SA-2, P17) | Institutional Reports (fase 2). |
| **UI**: `PipelineBoard` (tablero y tabla), `RecruitShell`, `ui.tsx` (Card, Notice, EmptyState), `/preview/[screen]` con fixtures | `src/components/*` | Compliance Queue y Operations Tasks (tablero y tabla), pantallas de evaluación. |

### 4.2 Reutilizar con decisión previa

- **Recruiting Case común (spec 22.6 y 33).** Hoy hay tres «procesos» independientes: `recruiting_cases` (agencia: `agency_id`, institución en texto, ciclo), `org_candidates` (universidad/club: etapa interna, programa, equipo, necesidad) y `saved_items` + `pipeline_events` (atleta). Cada uno es, de hecho, el **Recruiting Workspace Item** privado de su actor, que es lo que la spec quiere conservar. Falta el **registro común mínimo** (atleta + programa + ciclo) al que se cuelguen los tres. Introducirlo es una reestructuración y la spec exige justificarla y prever rollback (sección 35, punto 21). Ver la decisión D1.
- **`org_tasks` / `recruiting_case_tasks` / `pipeline_tasks`**: tres motores de tareas. Para Operations Tasks conviene ampliar `org_tasks` (audiencia, unidad) en lugar de crear un cuarto.

### 4.3 Deuda heredada que afecta a la spec (de `docs/ARCHITECTURE-AUDIT.md`, NO re-verificada hoy)

C1, borrado de organización en cascada sobre registros de atletas y evidencia. El test «RGPD: toda organización se puede borrar (anonimiza auditoría)» pasa, pero esta auditoría no ha comprobado si las 45 FKs `CASCADE` siguen igual. Es relevante para la política de retención institucional (40.1, 44).

---

## 5. Brechas priorizadas y orden en vertical slices

Criterio de orden: **seguridad → menores → permisos**, después flujo completo. Cada slice lista las pruebas negativas que exige la spec (14, 25, 32, 46). Tamaños: S ≤ 1 PR pequeño, M = 1-2 PR, L = varias PR con decisión previa.

| Orden | Slice | Brecha que cierra | Riesgo | Tamaño | Pruebas negativas obligatorias |
|---|---|---|---|---|---|
| **1** | **Matriz de rol × dato** (H1, H2, H3) | Admissions lee notas; cualquier miembro ve atletas y menores; compliance ve todo | Seguridad · menores | S-M | (a) admissions `select org_notes` → 0 filas; (b) `viewer`/`staff`/`compliance`/`admissions` → `can_view_athlete(menor)` = false y `verified_orgs` = false; (c) organización suspendida → `can_view_athlete` = false; (d) compliance `select org_candidates/recruiting_needs` → 0 fuera de su cola; (e) los roles actuales coach/head_coach siguen viendo (no regresión). |
| **2** | **Auditoría y alcance de exportaciones** (H4) | 5 rutas de exportación sin rastro; `allow_export` no aplicado | Seguridad · privacidad | S | (a) sin capacidad `export` → 403 y **sin** fila de auditoría; (b) exportar crea `audit_logs` con usuario, finalidad declarada, alcance y nº de filas; (c) un campo con `allow_export=false` no sale en el CSV; (d) otra organización no exporta la lista ajena cambiando `?list=`; (e) un menor nunca sale con datos de contacto. |
| **3** | **Pruebas que faltan de aislamiento y Storage** (sin cambiar el producto) | 14 #12, 32 #7 y #12 | Seguridad | S-M | (a) segunda **agencia** (no marca) sobre `recruiting_cases`, actividades, tareas, contactos y `case_outreach`; (b) agencia con o sin concesión, caducada o revocada, sobre `storage.objects` de `athlete-documents`; (c) universidad → `recruiting_cases` y agencia → `org_candidates`/`org_notes`/`recruiting_needs` = 0; (d) ruta adivinada de Storage desde una agencia. |
| **4** | **Preferencia de contacto separada** (32 #4, 22.3) | El atleta no puede desactivar el contacto sin bloquear | Menores · permisos | S | (a) con «no acepto contacto», ninguna organización puede crear `contact_requests`/`info_requests`; (b) un menor no lo activa sin tutor; (c) desactivarlo no revela a la organización que existe el perfil (sin oráculo). |
| **5** | **Evaluaciones con evidencia** (22.5, 32 #6; eslabón que falta en el flujo de la sección 35, punto 24) | Rúbrica versionada por organización y deporte; informe con autor, fecha, contexto, lagunas y visibilidad (privado / organización / enviado); evidencias (enlace, minuto, competición, fecha, fuente); historial append-only; **sin score global** | Permisos · menores | L | (a) otra organización = 0 filas en informes y evidencias; (b) informe «privado del evaluador» invisible para un compañero; (c) admissions, compliance y viewer no leen informes; (d) el atleta no ve informes internos salvo envío autorizado; (e) editar crea versión, no sobrescribe; (f) no se puede crear una evaluación de un atleta que no puedes ver (`can_view_athlete`); (g) evidencia de vídeo = referencia, sin subir archivos de menores. |
| **6** | **Referencias normativas versionadas** (26, 32 #9) | `compliance_rule_references` (organismo, jurisdicción, deporte, división, temporada, publicación, vigencia, URL, revisado_en); la ventana NCAA y la UI muestran fuente y fecha; caducada o ausente → «requiere revisión» | Menores · cumplimiento | M | (a) solo admin escribe; (b) una regla vencida aparece como «requiere revisión» y no como permitida; (c) sin regla para un deporte/división → aviso de revisión, nunca «permitido». |
| **7** | **Unidades y alcance institucional** (40.1, 42.1, 46 #1) | Department/Unit, alcance de membresía por unidad, rol procurement/IT sin acceso a atletas, temporada por organización, `Institution Policy` como configuración | Permisos | M | (a) un miembro de la unidad A no ve tareas ni colas de la unidad B; (b) procurement → 0 en `athlete_profiles`, `athlete_directory`, `org_candidates`, Storage; (c) solo el admin institucional cambia la política; (d) quitar la unidad revoca al instante. |
| **8** | **Cola manual de compliance** (40.2, 41, 46 #2) | `compliance_reviews` (caso mínimo por vista con columnas en lista blanca, estado pendiente/necesita info/revisado/escalado, referencia, fecha, responsable); la resolución no toca el pipeline ni declara elegibilidad | Permisos · cumplimiento | M | (a) compliance ve solo los casos enviados a su cola y solo los campos de la vista; (b) un coach de otro programa no ve la solicitud; (c) otra organización = 0; (d) resolver no cambia `org_candidates.internal_stage`; (e) todo cambio de estado queda en `audit_logs`. |
| **9** | **Operations Tasks + Access & Audit** (41) | `org_tasks` con audiencia/unidad; pantalla de miembros, permisos, exportaciones y eventos | Permisos | S-M | (a) una tarea con audiencia «compliance» no es visible para staff deportivo; (b) la vista de auditoría solo con `audit` y solo de su organización; (c) sin datos de menores en la vista de auditoría. |
| **10** | **Checklist internacional simple** (40.3; prototipo limitado) | Plantilla versionada + ítems con estados `solicitado / recibido / revisión pendiente / aceptado por la institución / no aplicable`, **sin archivos**; el staff deportivo ve solo el indicador mínimo | Privacidad · menores | M | (a) staff deportivo ve el indicador, no el detalle; (b) admissions ve solo candidatos autorizados; (c) ningún estado se presenta como «elegible»; (d) sin subida de documentos. |
| **11** | **Coach de club / personal como contribuidor autorizado** (19.1, 22.8, 32 #3) | Grant del atleta por campo/acción hacia una persona; aportación etiquetada por fuente y relación | Menores · permisos | M | (a) sin grant → no lee ni aporta; (b) revocar corta al instante; (c) nunca ve boards, notas de agencia ni necesidades; (d) su aportación no se autoverifica. |
| **12** | **Scout independiente** (19.1, 24.2, 32 #2) | Modo y workspace propios, listas e informes privados, compartir con un destinatario autorizado | Permisos · menores | L (requiere D2) | (a) no lee `recruiting_needs`, `org_*` ni pipelines de agencia; (b) sin mensajería libre a menores; (c) compartir un informe exige destinatario y alcance, y es revocable; (d) exporta solo sus datos. |
| **13** | **Recruiting Case común** (22.6, 32 #8, 33) | Registro común atleta + programa + ciclo; `program_id` en `recruiting_cases`; relajar `unique(..., institution_name, cycle)` | Integridad | L (requiere D1, plan de migración y rollback) | (a) el caso común no expone estados, notas ni tareas de ningún workspace; (b) la agencia A no descubre que la universidad B sigue al atleta (sin oráculo por existencia del caso); (c) el atleta solo ve el estado compartido mínimo. |

Las brechas del módulo 02 que no bloquean y se pueden intercalar: programa en el proceso (incluida en 13), etapas configurables por agencia y deporte (M, después de 13) y calendario de tareas (fase 2 según la spec).

**MVP institucional mínimo (47) = slices 1, 2, 3, 6, 7, 8, 9 y 10.**
**Coach & Scout (31-32) = slices 1, 2, 3, 4, 5 y 6, y después 11, 12 y 13** según las decisiones.

---

## 6. Riesgos y decisiones pendientes que bloquean (no se resuelven aquí)

| # | Decisión o riesgo | Qué bloquea | Por qué no se resuelve en esta auditoría |
|---|---|---|---|
| D1 | **Modelo de Recruiting Case común**: crear una entidad común y colgar de ella los tres pipelines, o mantenerlos separados con un enlace ligero | Slice 13 y criterio 32 #8 | Es una reestructuración del backend; la spec exige justificarla, medir datos y definir rollback (sección 35, punto 21). |
| D2 | **Cómo existe el scout independiente**: cuenta individual, `org_type` nuevo o rol dentro de una organización «scouting». ¿Gratis o de pago? (17, 34) | Slice 12 | Decisión de producto y negocio pendiente según la propia spec. |
| D3 | **Qué ve cada rol institucional** (matriz rol × bloque de atleta), en especial si `analyst`, `staff` y `viewer` deben ver menores | Slice 1 | Corregir H2 cambia lo que ven usuarios actuales; requiere validación de producto. |
| D4 | **Política de aplicación de reglas NCAA**: hoy la BD **bloquea** el contacto con una regla codificada sin fuente ni fecha. La spec dice que las alertas son recordatorios, no certificación, y que hay que mostrar «requiere revisión» | Slice 6 | Pasar de bloqueo a aviso, o mantener el bloqueo con fuente versionada, es una decisión de cumplimiento con riesgo legal. |
| D5 | **Qué documentos residen en la plataforma** para admissions y checklist (40.3, 44, 48) | Slices 10 y 8 | La spec lo deja abierto; requiere base jurídica, retención y análisis FERPA/RGPD. |
| D6 | **Retención y borrado de organizaciones** (C1 de `ARCHITECTURE-AUDIT.md`: 45 FKs en cascada) | Institution Policy (slice 7) | Requiere decidir archivar o borrar y qué registros del atleta sobreviven. |
| D7 | **Si compliance es usuario, comprador o solo destinatario** (48) | Alcance del slice 8 | Lo decide la investigación institucional, que la spec indica que aún no existe. |
| R1 | **Desfase del historial de migraciones** entre repo y staging en las primeras ~40 versiones | Cualquier migración nueva y el futuro despliegue a producción | Hay que ejecutar `npm run drift` y decidir una reconciliación; no se ha hecho para no tocar la BD. |
| R2 | **Tests e2e no ejecutados** en esta auditoría; lo que depende de UI (vista de tabla del board de coach, cambio de organización) queda NO COMPROBADO | Confianza en las pantallas | Fuera del alcance de solo lectura y del tiempo de la auditoría. |
| R3 | **Sin validación con usuarios ni compradores** (la spec lo repite en 11, 30 y 45): todas las hipótesis de pago siguen abiertas | Priorización comercial de los módulos 03 y 04 | No es un dato técnico; no se ha inventado ninguno. |

---

## 7. Qué NO afirma este informe

- No afirma que nada esté desplegado en producción ni validado con usuarios.
- No afirma la equivalencia de esquema entre repo y staging más allá de lo listado en 2.1.
- El 100 % de los tests RLS en verde prueba los escenarios que contienen, **no** los huecos listados (H1-H4 no tienen test).
