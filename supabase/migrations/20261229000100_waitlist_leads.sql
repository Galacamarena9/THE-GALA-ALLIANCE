-- Embudo de lanzamiento · lista de espera de AGENCIAS deportivas (Europa → NCAA) con doble opt-in.
-- Principios (RGPD / LSSI-CE):
--   · Base jurídica: consentimiento (art. 6.1.a RGPD). Casilla NO premarcada; sin ella no entra nada (lo comprueba la BD).
--   · Doble opt-in: el lead nace «pending» y solo pasa a «confirmed» con un token aleatorio de un solo uso que caduca en 48 h
--     y que solo viaja en el correo. El navegador nunca recibe ese token (lo emite el servidor con la clave secreta).
--   · Baja de un clic (sin sesión): el lead pasa a «unsubscribed», se borran nombre, agencia, país, atletas, deportes y email
--     (queda solo el hash sha256 del correo) y el correo entra en la lista de exclusión de la difusión.
--   · Deny-by-default: nadie lee ni escribe las tablas desde la API salvo administradores (lectura). El público solo
--     usa funciones SECURITY DEFINER validadas. Nunca se guarda la IP en claro: solo un hash con sal para limitar abusos (24 h).
--   · Los leads NO son usuarios: retención propia en run_retention() (propuesta, decisión final de Gala).

-- 1. Tablas ---------------------------------------------------------------------------------------------------------
create table if not exists public.waitlist_leads (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'unsubscribed')),
  email text check (email is null or (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and email = lower(email))),
  email_hash text not null check (email_hash ~ '^[a-f0-9]{64}$'),
  full_name text check (full_name is null or char_length(full_name) between 2 and 120),
  agency_name text check (agency_name is null or char_length(agency_name) between 2 and 160),
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  athletes_band text check (athletes_band is null or athletes_band in ('1-5', '6-15', '16-50', '51+')),
  sports text[] check (sports is null or (cardinality(sports) between 1 and 3 and sports <@ array['basketball', 'football', 'tennis']::text[])),
  locale text not null default 'es' check (locale in ('es', 'en')),
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  consented_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  -- Estado REAL del último correo de confirmación: nunca se marca «sent» sin respuesta OK del proveedor.
  email_status text not null default 'not_sent' check (email_status in ('not_sent', 'not_configured', 'sent', 'failed')),
  confirmation_sent_at timestamptz,
  confirmation_send_count integer not null default 0 check (confirmation_send_count >= 0),
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Mientras no se dé de baja, el lead tiene sus datos completos; tras la baja, solo el hash.
  constraint waitlist_leads_complete check (
    status = 'unsubscribed'
    or (email is not null and full_name is not null and agency_name is not null and country is not null
        and athletes_band is not null and sports is not null)),
  constraint waitlist_leads_minimized check (
    status <> 'unsubscribed'
    or (email is null and full_name is null and agency_name is null and country is null and athletes_band is null and sports is null))
);
create unique index if not exists waitlist_leads_email_hash_uidx on public.waitlist_leads (email_hash);
create index if not exists waitlist_leads_status_idx on public.waitlist_leads (status, created_at desc);

-- Tokens: solo el hash sha256; el token en claro existe únicamente en el correo (o en la página tras confirmar).
create table if not exists public.waitlist_tokens (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  lead_id uuid not null references public.waitlist_leads (id) on delete cascade,
  purpose text not null check (purpose in ('confirm', 'unsubscribe', 'guide')),
  expires_at timestamptz,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  constraint waitlist_tokens_confirm_expires check (purpose <> 'confirm' or expires_at is not null)
);
create index if not exists waitlist_tokens_lead_idx on public.waitlist_tokens (lead_id, purpose);

-- Intentos por hash de IP (anti-spam). Se borran a las 24 h.
create table if not exists public.waitlist_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null check (ip_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index if not exists waitlist_attempts_ip_idx on public.waitlist_attempts (ip_hash, created_at desc);
create index if not exists waitlist_attempts_time_idx on public.waitlist_attempts (created_at);

alter table public.waitlist_leads enable row level security;
alter table public.waitlist_tokens enable row level security;
alter table public.waitlist_attempts enable row level security;

-- Solo administradores leen los leads (panel con MFA). Nadie escribe directamente: todo pasa por funciones.
drop policy if exists waitlist_leads_admin_read on public.waitlist_leads;
create policy waitlist_leads_admin_read on public.waitlist_leads for select to authenticated using (public.is_admin());
-- waitlist_tokens y waitlist_attempts: sin políticas (ilegibles desde la API, incluso para admin).

revoke all on public.waitlist_leads, public.waitlist_tokens, public.waitlist_attempts from public, anon, authenticated;
grant select on public.waitlist_leads to authenticated;
revoke all on sequence public.waitlist_attempts_id_seq from public, anon, authenticated;

create or replace function public.waitlist_touch()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists waitlist_leads_touch on public.waitlist_leads;
create trigger waitlist_leads_touch before update on public.waitlist_leads for each row execute function public.waitlist_touch();
revoke all on function public.waitlist_touch() from public, anon, authenticated;

-- 2. Eventos de producto sin datos personales (solo si el visitante aceptó la analítica) ------------------------------
-- Se añaden a la lista cerrada existente sin reescribirla (así no se pisan eventos añadidos por otras migraciones).
do $$
declare v_def text;
begin
  select pg_get_constraintdef(oid) into v_def from pg_constraint
   where conrelid = 'public.product_events'::regclass and conname = 'product_events_event_check';
  if v_def is not null and position('lead_created' in v_def) = 0 then
    execute 'alter table public.product_events drop constraint product_events_event_check';
    execute 'alter table public.product_events add constraint product_events_event_check '
         || replace(v_def, 'ARRAY[', 'ARRAY[''lead_created''::text, ''lead_confirmed''::text, ');
  end if;
end $$;

-- 3. Funciones ------------------------------------------------------------------------------------------------------
create or replace function public.waitlist_hash(p_value text)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(p_value, 'sha256'), 'hex');
$$;
revoke all on function public.waitlist_hash(text) from public, anon, authenticated;

-- Alta pública (anon). Valida todo en la BD, aplica el límite por hash de IP y uno global, y no revela si el correo ya
-- estaba en la lista (siempre devuelve un id). Un lead confirmado no se modifica desde aquí.
create or replace function public.waitlist_submit(
  p_email text, p_full_name text, p_agency text, p_country text, p_athletes text, p_sports text[],
  p_locale text, p_consent boolean, p_consent_version text, p_ip_hash text, p_analytics boolean default false)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_hash text;
  v_sports text[];
  v_lead public.waitlist_leads%rowtype;
  v_id uuid;
begin
  if p_consent is distinct from true then raise exception 'consent_required' using errcode = 'P0001'; end if;
  if p_ip_hash is null or p_ip_hash !~ '^[a-f0-9]{64}$' then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  -- Límite: 5 altas por hash de IP y hora; 300 en total por hora (por si alguien llama a la API con hashes inventados).
  perform pg_advisory_xact_lock(hashtext('waitlist_submit'));
  delete from public.waitlist_attempts where created_at < now() - interval '24 hours';
  if (select count(*) from public.waitlist_attempts where ip_hash = p_ip_hash and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.waitlist_attempts where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.waitlist_attempts (ip_hash) values (p_ip_hash);

  select array_agg(distinct s order by s) into v_sports from unnest(coalesce(p_sports, '{}'::text[])) s;
  if char_length(v_email) > 254 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     or char_length(btrim(coalesce(p_full_name, ''))) not between 2 and 120
     or char_length(btrim(coalesce(p_agency, ''))) not between 2 and 160
     or coalesce(p_country, '') !~ '^[A-Z]{2}$'
     or coalesce(p_athletes, '') not in ('1-5', '6-15', '16-50', '51+')
     or v_sports is null or not (v_sports <@ array['basketball', 'football', 'tennis']::text[])
     or coalesce(p_locale, 'es') not in ('es', 'en')
     or char_length(coalesce(p_consent_version, '')) not between 1 and 40 then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  v_hash := public.waitlist_hash(v_email);
  select * into v_lead from public.waitlist_leads where email_hash = v_hash for update;
  if v_lead.id is null then
    insert into public.waitlist_leads (email, email_hash, full_name, agency_name, country, athletes_band, sports, locale, consent_version)
    values (v_email, v_hash, btrim(p_full_name), btrim(p_agency), p_country, p_athletes, v_sports, coalesce(p_locale, 'es'), p_consent_version)
    returning id into v_id;
    if p_analytics then insert into public.product_events (user_id, event, props) values (null, 'lead_created', '{}'); end if;
    return v_id;
  end if;
  if v_lead.status = 'confirmed' then return v_lead.id; end if;
  -- Pendiente (o dado de baja que vuelve a apuntarse por su cuenta): nuevos datos y nuevo consentimiento; vuelve el doble opt-in.
  update public.waitlist_leads
     set status = 'pending', email = v_email, full_name = btrim(p_full_name), agency_name = btrim(p_agency), country = p_country,
         athletes_band = p_athletes, sports = v_sports, locale = coalesce(p_locale, 'es'), consent_version = p_consent_version,
         consented_at = now(), unsubscribed_at = null, last_activity_at = now()
   where id = v_lead.id;
  return v_lead.id;
end $$;

-- Emite el token de confirmación (48 h, un solo uso) y uno de baja. SOLO el servidor (clave secreta) o un admin:
-- si el público pudiera obtener el token, el doble opt-in no probaría nada. Anula los enlaces de confirmación anteriores.
create or replace function public.waitlist_issue_tokens(p_lead uuid)
returns table (confirm_token text, unsubscribe_token text, email text, full_name text, locale text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_admin boolean := auth.uid() is not null;
  r public.waitlist_leads%rowtype;
  v_confirm text := encode(extensions.gen_random_bytes(32), 'hex');
  v_unsub text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if v_admin and not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.waitlist_leads l where l.id = p_lead for update;
  if r.id is null or r.status <> 'pending' then return; end if;
  -- Sin bombardeo de correos: el servidor público, como mucho 5 envíos y uno cada 10 minutos.
  if not v_admin and (r.confirmation_send_count >= 5 or r.confirmation_sent_at > now() - interval '10 minutes') then
    raise exception 'too_soon' using errcode = 'P0001';
  end if;
  delete from public.waitlist_tokens t where t.lead_id = r.id and t.purpose = 'confirm';
  insert into public.waitlist_tokens (token_hash, lead_id, purpose, expires_at)
  values (public.waitlist_hash(v_confirm), r.id, 'confirm', now() + interval '48 hours'),
         (public.waitlist_hash(v_unsub), r.id, 'unsubscribe', null);
  update public.waitlist_leads l
     set confirmation_sent_at = now(), confirmation_send_count = l.confirmation_send_count + 1
   where l.id = r.id;
  if v_admin then perform public.audit('waitlist_confirmation_resent', 'waitlist_leads', r.id, null, '{}'::jsonb, null, 'normal', null); end if;
  return query select v_confirm, v_unsub, r.email, r.full_name, r.locale;
end $$;

-- Resultado REAL del envío (lo llama el servidor tras hablar con el proveedor de correo).
create or replace function public.waitlist_mark_email(p_lead uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('not_configured', 'sent', 'failed') then raise exception 'invalid_input' using errcode = 'P0001'; end if;
  update public.waitlist_leads set email_status = p_status where id = p_lead and status = 'pending';
end $$;

-- Vista previa pública de un enlace (no lo consume): valid · expired · used · invalid.
create or replace function public.waitlist_token_status(p_token text, p_purpose text default 'confirm')
returns text language sql stable security definer set search_path = public, extensions as $$
  select coalesce((
    select case
             when l.status = 'unsubscribed' then 'invalid'
             when t.used_at is not null then 'used'
             when t.expires_at is not null and t.expires_at < now() then 'expired'
             when t.purpose = 'guide' and l.status <> 'confirmed' then 'invalid'
             else 'valid' end
      from public.waitlist_tokens t join public.waitlist_leads l on l.id = t.lead_id
     where p_token ~ '^[a-f0-9]{64}$' and t.token_hash = public.waitlist_hash(p_token) and t.purpose = p_purpose), 'invalid');
$$;

-- Confirmación (anon, con el token del correo). Devuelve el estado y, si confirma, un token de acceso a la guía (180 días).
create or replace function public.waitlist_confirm(p_token text, p_analytics boolean default false)
returns table (status text, guide_token text)
language plpgsql security definer set search_path = public, extensions as $$
declare t record; v_guide text;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return query select 'invalid'::text, null::text; return; end if;
  select wt.*, l.status as lead_status into t
    from public.waitlist_tokens wt join public.waitlist_leads l on l.id = wt.lead_id
   where wt.token_hash = public.waitlist_hash(p_token) and wt.purpose = 'confirm' for update of wt;
  if t.lead_id is null or t.lead_status = 'unsubscribed' then return query select 'invalid'::text, null::text; return; end if;
  if t.used_at is not null then return query select 'used'::text, null::text; return; end if;
  if t.expires_at < now() then return query select 'expired'::text, null::text; return; end if;
  update public.waitlist_tokens set used_at = now() where token_hash = t.token_hash;
  update public.waitlist_leads set status = 'confirmed', confirmed_at = now(), last_activity_at = now(), email_status = 'sent'
   where id = t.lead_id;
  v_guide := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.waitlist_tokens (token_hash, lead_id, purpose, expires_at)
  values (public.waitlist_hash(v_guide), t.lead_id, 'guide', now() + interval '180 days');
  if p_analytics then insert into public.product_events (user_id, event, props) values (null, 'lead_confirmed', '{}'); end if;
  return query select 'confirmed'::text, v_guide;
end $$;

-- Acceso a la guía con el token de un lead confirmado. Cuenta como actividad (para la retención).
create or replace function public.waitlist_guide_access(p_token text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v_lead uuid;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return false; end if;
  select t.lead_id into v_lead from public.waitlist_tokens t join public.waitlist_leads l on l.id = t.lead_id
   where t.token_hash = public.waitlist_hash(p_token) and t.purpose = 'guide' and t.expires_at > now() and l.status = 'confirmed';
  if v_lead is null then return false; end if;
  update public.waitlist_leads set last_activity_at = now() where id = v_lead and last_activity_at < now() - interval '1 day';
  return true;
end $$;

-- Baja de un clic (anon). Vale cualquier enlace del lead (baja, confirmación o guía), aunque haya caducado.
-- Borra los datos no necesarios y deja solo el hash del correo; el correo pasa a la lista de exclusión de la difusión.
create or replace function public.waitlist_unsubscribe(p_token text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare t record;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return 'invalid'; end if;
  select wt.lead_id, wt.purpose, wt.used_at, l.status, l.email_hash into t
    from public.waitlist_tokens wt join public.waitlist_leads l on l.id = wt.lead_id
   where wt.token_hash = public.waitlist_hash(p_token) for update of l;
  if t.lead_id is null then return 'invalid'; end if;
  if t.status = 'unsubscribed' then return 'already'; end if;
  update public.waitlist_leads
     set status = 'unsubscribed', unsubscribed_at = now(), email = null, full_name = null, agency_name = null, country = null,
         athletes_band = null, sports = null, email_status = 'not_sent', last_activity_at = now()
   where id = t.lead_id;
  -- Solo queda el enlace de baja (marcado como usado) para responder «ya estabas de baja» si se vuelve a pulsar.
  delete from public.waitlist_tokens where lead_id = t.lead_id and purpose <> 'unsubscribe';
  update public.waitlist_tokens set used_at = coalesce(used_at, now()) where lead_id = t.lead_id;
  insert into public.outreach_suppressions (email_hash) values (t.email_hash) on conflict do nothing;
  return 'unsubscribed';
end $$;

-- Contadores para el panel (admin).
create or replace function public.waitlist_admin_counts()
returns table (pending bigint, confirmed bigint, unsubscribed bigint, email_pending bigint)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where status = 'pending'), count(*) filter (where status = 'confirmed'),
         count(*) filter (where status = 'unsubscribed'),
         count(*) filter (where status = 'pending' and email_status in ('not_sent', 'not_configured', 'failed'))
    from public.waitlist_leads where public.is_admin();
$$;

revoke all on function public.waitlist_submit(text, text, text, text, text, text[], text, boolean, text, text, boolean),
  public.waitlist_issue_tokens(uuid), public.waitlist_mark_email(uuid, text), public.waitlist_token_status(text, text),
  public.waitlist_confirm(text, boolean), public.waitlist_guide_access(text), public.waitlist_unsubscribe(text),
  public.waitlist_admin_counts() from public, anon, authenticated;
grant execute on function public.waitlist_submit(text, text, text, text, text, text[], text, boolean, text, text, boolean),
  public.waitlist_token_status(text, text), public.waitlist_confirm(text, boolean), public.waitlist_guide_access(text),
  public.waitlist_unsubscribe(text) to anon, authenticated;
grant execute on function public.waitlist_issue_tokens(uuid), public.waitlist_mark_email(uuid, text) to authenticated, service_role;
grant execute on function public.waitlist_admin_counts() to authenticated;

-- 4. Retención (propuesta; decisión final de Gala): se añade a la tarea diaria existente --------------------------------
--   · pendientes sin confirmar: 30 días desde el alta · confirmados: 12 meses sin actividad · bajas: 30 días (queda el hash
--     en outreach_suppressions) · tokens caducados: 7 días · intentos por IP: 24 h.
create or replace function public.run_retention()
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v jsonb := '{}'::jsonb;
  n int;
begin
  -- La ejecuta pg_cron (sin usuario) o un admin desde el panel; nadie más.
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  delete from public.product_events where created_at < now() - interval '13 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('product_events', n);
  delete from public.notifications where read_at is not null and read_at < now() - interval '6 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('notifications_read', n);
  delete from public.notifications where created_at < now() - interval '12 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('notifications_old', n);
  delete from public.athlete_updates where expires_at < now() - interval '30 days';
  get diagnostics n = row_count; v := v || jsonb_build_object('athlete_updates', n);
  delete from public.ai_usage where day < current_date - 90;
  get diagnostics n = row_count; v := v || jsonb_build_object('ai_usage', n);
  delete from public.club_roster_invites where expires_at < now() - interval '90 days';
  get diagnostics n = row_count; v := v || jsonb_build_object('roster_invites', n);
  delete from public.organization_invitations where status <> 'accepted' and expires_at < now() - interval '90 days';
  get diagnostics n = row_count; v := v || jsonb_build_object('org_invitations', n);
  delete from public.parent_athlete_links where status = 'pending' and expires_at < now() - interval '90 days';
  get diagnostics n = row_count; v := v || jsonb_build_object('family_invitations', n);
  delete from public.user_feedback where created_at < now() - interval '24 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('feedback', n);
  -- Lista de espera de agencias (no son usuarios).
  delete from public.waitlist_leads where status = 'pending' and created_at < now() - interval '30 days';
  get diagnostics n = row_count; v := v || jsonb_build_object('waitlist_pending', n);
  delete from public.waitlist_leads where status = 'confirmed' and last_activity_at < now() - interval '12 months';
  get diagnostics n = row_count; v := v || jsonb_build_object('waitlist_inactive', n);
  delete from public.waitlist_leads where status = 'unsubscribed' and unsubscribed_at < now() - interval '30 days';
  get diagnostics n = row_count; v := v || jsonb_build_object('waitlist_unsubscribed', n);
  delete from public.waitlist_tokens where expires_at < now() - interval '7 days';
  get diagnostics n = row_count; v := v || jsonb_build_object('waitlist_tokens', n);
  delete from public.waitlist_attempts where created_at < now() - interval '24 hours';
  insert into public.audit_logs (actor_id, action, entity, details) values (auth.uid(), 'retention.run', 'system', v);
  return v;
end;
$function$;
revoke all on function public.run_retention() from public, anon;
grant execute on function public.run_retention() to authenticated;
