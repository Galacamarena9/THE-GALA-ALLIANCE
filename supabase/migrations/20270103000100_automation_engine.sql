-- =============================================================================================================
-- Motor de automatizaciones (Addendum §5) · versión mínima y segura.
-- Cuatro reglas, ejecutadas por una sola función programada (pg_cron, como el resto de jobs del repo):
--   a) deadline            · plazo de una oferta o de una oportunidad a 7 y a 2 días → atleta, tutor con permiso
--                            y agentes asignados con permiso (si su agencia no la ha desactivado).
--   b) offer_recorded      · oferta registrada → atleta (si la registró otra persona) y agentes con offers.view;
--                            tarea «Revisar la oferta» en el proceso de la agencia con esa universidad.
--   c) document_expiry     · documento caducado o a 30 días de caducar → se marca, se pide versión nueva (fila
--                            nueva en la checklist que apunta a la anterior) y la anterior se conserva.
--   d) passport_incomplete · Passport incompleto 7 días tras el alta → un aviso al atleta con lo que falta.
-- Garantías:
--   · Idempotente: cada envío deja una fila en automation_dispatches con clave única
--     (regla, objeto, ventana, destinatario). Ejecutar dos veces no duplica avisos ni tareas. No depende de
--     public.notifications (el usuario puede borrar sus avisos y no por eso se le vuelve a avisar).
--   · Permisos: antes de avisar a un tutor o a un agente se evalúan, en nombre de esa persona, las MISMAS
--     funciones que usan las políticas RLS (guardian_has_scope, agent_can_via). Quien no podría ver el dato,
--     no recibe el aviso. Los textos para la familia no llevan nombre de universidad ni importes.
--   · Auditable: automation_runs guarda cada ejecución por regla (avisos, tareas, marcas, error); solo admins.
--   · Configurable: cada agencia activa o desactiva a) y b) para su equipo (automation_settings; solo sus
--     owner/admin la cambian y cada cambio queda en audit_logs).
--   · Interruptor de emergencia: feature flag «automations».
-- Riesgo: bajo-medio. Aditiva: tablas nuevas, 4 columnas nuevas en athlete_documents (nulas) y un guard.
-- Rollback al final del archivo.
-- =============================================================================================================

-- 1. Ajustes por agencia --------------------------------------------------------------------------------------
create table if not exists public.automation_settings (
  agency_id uuid primary key references public.organizations (id) on delete cascade,
  deadline_alerts boolean not null default true,
  offer_review boolean not null default true,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists fkx_automation_settings_updated_by on public.automation_settings (updated_by);
alter table public.automation_settings enable row level security;

-- Owner/admin de una AGENCIA (no basta ser manager ni recruiter).
create or replace function public.automation_agency_admin(p_agency uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
      join public.organizations o on o.id = m.organization_id and o.type = 'agency'
     where m.organization_id = p_agency and m.user_id = (select auth.uid())
       and (m.member_role::text in ('owner', 'admin') or m.agency_role in ('owner', 'admin')));
$$;
revoke all on function public.automation_agency_admin(uuid) from public, anon;
grant execute on function public.automation_agency_admin(uuid) to authenticated;

create policy automation_settings_select on public.automation_settings for select to authenticated
  using (public.is_org_member(agency_id) or public.is_admin());
create policy automation_settings_insert on public.automation_settings for insert to authenticated
  with check (public.automation_agency_admin(agency_id));
create policy automation_settings_update on public.automation_settings for update to authenticated
  using (public.automation_agency_admin(agency_id)) with check (public.automation_agency_admin(agency_id));
grant select, insert, update on public.automation_settings to authenticated;

create or replace function public.guard_automation_settings()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.agency_id is distinct from old.agency_id then
    raise exception 'automation_settings_immutable' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations o where o.id = new.agency_id and o.type = 'agency') then
    raise exception 'not_an_agency' using errcode = 'P0001';
  end if;
  new.updated_by := (select auth.uid());
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists guard_automation_settings on public.automation_settings;
create trigger guard_automation_settings before insert or update on public.automation_settings
  for each row execute function public.guard_automation_settings();

create or replace function public.audit_automation_settings()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.deadline_alerts, new.offer_review) is not distinct from (old.deadline_alerts, old.offer_review) then
    return new;
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, organization_id, details)
  values ((select auth.uid()), 'automation_settings.updated', 'automation_settings', new.agency_id, new.agency_id,
          jsonb_build_object('deadline_alerts', new.deadline_alerts, 'offer_review', new.offer_review,
                             'before', case when tg_op = 'UPDATE' then jsonb_build_object('deadline_alerts', old.deadline_alerts, 'offer_review', old.offer_review) end));
  return new;
end;
$$;
revoke all on function public.guard_automation_settings(), public.audit_automation_settings() from public, anon, authenticated;
drop trigger if exists audit_automation_settings on public.automation_settings;
create trigger audit_automation_settings after insert or update on public.automation_settings
  for each row execute function public.audit_automation_settings();

-- Sin fila = regla activa (valor por defecto).
create or replace function public.automation_agency_enabled(p_agency uuid, p_rule text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select case p_rule when 'deadline' then s.deadline_alerts when 'offer_recorded' then s.offer_review else true end
                     from public.automation_settings s where s.agency_id = p_agency), true);
$$;
revoke all on function public.automation_agency_enabled(uuid, text) from public, anon, authenticated;

-- 2. Registro de ejecuciones (solo admins de plataforma) ------------------------------------------------------
create table if not exists public.automation_runs (
  id bigint generated always as identity primary key,
  rule text not null check (rule in ('all', 'deadline', 'offer_recorded', 'document_expiry', 'passport_incomplete')),
  status text not null default 'running' check (status in ('running', 'ok', 'error', 'skipped')),
  notices int not null default 0 check (notices >= 0),
  tasks int not null default 0 check (tasks >= 0),
  flagged int not null default 0 check (flagged >= 0),
  error text check (char_length(error) <= 500),
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists automation_runs_started_idx on public.automation_runs (started_at desc);
alter table public.automation_runs enable row level security;
create policy automation_runs_admin_select on public.automation_runs for select to authenticated using (public.is_admin());
grant select on public.automation_runs to authenticated;

-- 3. Libro de envíos: la clave de deduplicación (regla + objeto + ventana + destinatario) ----------------------
create table if not exists public.automation_dispatches (
  id bigint generated always as identity primary key,
  run_id bigint references public.automation_runs (id) on delete set null,
  rule text not null check (rule in ('deadline', 'offer_recorded', 'offer_task', 'document_expiry', 'passport_incomplete')),
  object_id uuid not null,
  time_window text not null check (char_length(time_window) between 1 and 120),
  -- null = acción sin destinatario (p. ej. la tarea de revisión de una agencia).
  recipient_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint automation_dispatch_once unique nulls not distinct (rule, object_id, time_window, recipient_id)
);
create index if not exists fkx_automation_dispatches_run_id on public.automation_dispatches (run_id);
create index if not exists fkx_automation_dispatches_recipient_id on public.automation_dispatches (recipient_id);
alter table public.automation_dispatches enable row level security;
create policy automation_dispatches_admin_select on public.automation_dispatches for select to authenticated using (public.is_admin());
grant select on public.automation_dispatches to authenticated;

-- 4. Documentos: caducidad, marca y versión nueva con historial ----------------------------------------------
alter table public.athlete_documents
  add column if not exists expires_on date,
  add column if not exists expiry_state text check (expiry_state in ('expiring', 'expired')),
  add column if not exists expiry_flagged_at timestamptz,
  add column if not exists replaces_id uuid references public.athlete_documents (id) on delete set null;
create index if not exists athlete_documents_expiry_idx on public.athlete_documents (expires_on) where expires_on is not null;
create index if not exists athlete_documents_replaces_idx on public.athlete_documents (replaces_id) where replaces_id is not null;

-- La marca la pone solo el sistema; cambiar la fecha de caducidad la quita. Con una versión nueva pedida, el
-- archivo anterior no se sobrescribe (sí se puede borrar: es un derecho del titular).
create or replace function public.guard_document_expiry()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'INSERT' then
    new.expiry_state := null;
    new.expiry_flagged_at := null;
    if new.replaces_id is not null and not exists (
      select 1 from public.athlete_documents d where d.id = new.replaces_id and d.athlete_id = new.athlete_id) then
      raise exception 'replaces_not_owned' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.replaces_id is distinct from old.replaces_id then
    raise exception 'document_history_immutable' using errcode = '42501';
  end if;
  if new.expires_on is distinct from old.expires_on then
    new.expiry_state := null;
    new.expiry_flagged_at := null;
  else
    new.expiry_state := old.expiry_state;
    new.expiry_flagged_at := old.expiry_flagged_at;
  end if;
  if old.storage_path is not null and new.storage_path is not null and new.storage_path is distinct from old.storage_path
     and exists (select 1 from public.athlete_documents n where n.replaces_id = old.id) then
    raise exception 'document_superseded' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_document_expiry() from public, anon, authenticated;
drop trigger if exists guard_document_expiry on public.athlete_documents;
create trigger guard_document_expiry before insert or update on public.athlete_documents
  for each row execute function public.guard_document_expiry();

-- 5. Permisos del destinatario: las MISMAS funciones que usa la RLS, evaluadas en nombre de esa persona ---------
-- Solo la llama el motor (sin usuario: pg_cron). Restaura las claims al terminar (también si falla).
create or replace function public.automation_user_can(p_user uuid, p_actor text, p_athlete uuid, p_scope text,
                                                      p_agency uuid default null, p_sport text default null, p_opportunity uuid default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_ok boolean := false;
begin
  if p_user is null or p_athlete is null then return false; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  begin
    v_ok := case p_actor
      when 'guardian' then public.guardian_has_scope(p_athlete, p_scope)
      when 'agent' then p_agency is not null and public.agent_can_via(p_agency, p_athlete, p_scope, p_sport, null, null, p_opportunity)
      else false
    end;
  exception when others then
    v_ok := false;
  end;
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  return coalesce(v_ok, false);
end;
$$;
revoke all on function public.automation_user_can(uuid, text, uuid, text, uuid, text, uuid) from public, anon, authenticated;

-- Tutores del atleta que pueden ver ese recurso.
create or replace function public.automation_guardians(p_athlete uuid, p_scope text)
returns setof uuid language plpgsql volatile security definer set search_path = public as $$
declare v uuid;
begin
  for v in select distinct l.parent_id from public.parent_athlete_links l
            where l.athlete_id = p_athlete and l.status = 'approved' and l.parent_id is not null loop
    if public.automation_user_can(v, 'guardian', p_athlete, p_scope) then return next v; end if;
  end loop;
end;
$$;
revoke all on function public.automation_guardians(uuid, text) from public, anon, authenticated;

-- Agentes asignados hoy al atleta, con el permiso y el alcance, de agencias que no han desactivado la regla.
create or replace function public.automation_agents(p_athlete uuid, p_permission text, p_rule text,
                                                    p_sport text default null, p_opportunity uuid default null)
returns table (user_id uuid, agency_id uuid) language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare r record;
begin
  for r in select distinct a.user_id as uid, rep.agency_id as aid
             from public.agent_representations rep
             join public.representation_assignments a on a.representation_id = rep.id and a.ended_at is null
            where rep.athlete_id = p_athlete and rep.status = 'active' and current_date between rep.start_date and rep.end_date loop
    continue when not public.automation_agency_enabled(r.aid, p_rule);
    continue when not public.automation_user_can(r.uid, 'agent', p_athlete, p_permission, r.aid, p_sport, p_opportunity);
    user_id := r.uid;
    agency_id := r.aid;
    return next;
  end loop;
end;
$$;
revoke all on function public.automation_agents(uuid, text, text, text, uuid) from public, anon, authenticated;

-- Un envío = una fila del libro. Si ya existía, no se vuelve a avisar.
create or replace function public.automation_deliver(p_run bigint, p_rule text, p_object uuid, p_window text, p_user uuid,
                                                     p_kind text, p_title text, p_body text, p_link text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  insert into public.automation_dispatches (run_id, rule, object_id, time_window, recipient_id)
  values (p_run, p_rule, p_object, p_window, p_user)
  on conflict do nothing
  returning id into v_id;
  if v_id is null then return false; end if;
  if p_user is not null and p_kind is not null then
    perform public.notify(p_user, p_kind, left(p_title, 160), left(p_body, 500), p_link);
  end if;
  return true;
end;
$$;
revoke all on function public.automation_deliver(bigint, text, uuid, text, uuid, text, text, text, text) from public, anon, authenticated;

-- 6. Regla a) plazos a 7 y 2 días ---------------------------------------------------------------------------
create or replace function public.automation_rule_deadlines(p_run bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r record; v uuid; ag record;
  v_n int := 0; v_win text; v_when text; v_first text; v_date text;
begin
  -- Ofertas pendientes con fecha límite.
  for r in select o.id, o.athlete_id, o.university_name, o.deadline, (o.deadline - current_date) as days
             from public.athlete_offers o
            where o.status = 'pending' and o.deadline is not null and (o.deadline - current_date) in (7, 2) loop
    v_win := 'd' || r.days || ':' || r.deadline;
    v_when := case when r.days = 2 then 'en 2 días' else 'en 7 días' end;
    v_date := to_char(r.deadline, 'DD/MM/YYYY');
    v_first := coalesce(public.athlete_first_name(r.athlete_id), 'tu atleta');
    if public.automation_deliver(p_run, 'deadline', r.id, v_win, r.athlete_id, 'offer.deadline',
         'Tu oferta de ' || left(r.university_name, 80) || ' vence ' || v_when,
         'Fecha límite: ' || v_date || '. Revísala con calma antes de responder.', '/app/offers') then v_n := v_n + 1; end if;
    for v in select public.automation_guardians(r.athlete_id, 'athlete.offers.view') loop
      if public.automation_deliver(p_run, 'deadline', r.id, v_win, v, 'family.offer', 'Una oferta vence ' || v_when,
           initcap(v_first) || ' tiene una oferta con fecha límite el ' || v_date || '.', '/app/family') then v_n := v_n + 1; end if;
    end loop;
    for ag in select * from public.automation_agents(r.athlete_id, 'offers.view', 'deadline') loop
      if public.automation_deliver(p_run, 'deadline', r.id, v_win, ag.user_id, 'offer.deadline',
           'La oferta de ' || v_first || ' vence ' || v_when,
           left(r.university_name, 80) || ' · fecha límite: ' || v_date || '.', '/app/portfolio/' || r.athlete_id) then v_n := v_n + 1; end if;
    end loop;
  end loop;

  -- Oportunidades publicadas que el atleta sigue (proceso abierto) o a las que se presentó.
  for r in select distinct a.athlete_id, o.id, o.title, o.deadline, o.sport_id, (o.deadline - current_date) as days
             from public.opportunities o
             join (select s.athlete_id, s.target_id as opportunity_id from public.saved_items s
                    where s.target_kind = 'opportunity' and s.archived_at is null and s.status not in ('closed', 'committed')
                   union
                   select ap.athlete_id, ap.opportunity_id from public.applications ap
                    where ap.status not in ('declined', 'withdrawn', 'accepted')) a on a.opportunity_id = o.id
            where o.status = 'published' and o.deadline is not null and (o.deadline - current_date) in (7, 2) loop
    -- La ventana lleva el atleta: el mismo tutor o agente puede seguir a dos atletas en la misma oportunidad.
    v_win := 'd' || r.days || ':' || r.deadline || ':' || r.athlete_id;
    v_when := case when r.days = 2 then 'en 2 días' else 'en 7 días' end;
    v_date := to_char(r.deadline, 'DD/MM/YYYY');
    v_first := coalesce(public.athlete_first_name(r.athlete_id), 'tu atleta');
    -- Atleta: mismo tipo y enlace que el recordatorio anterior (notify_upcoming_deadlines), que así no duplica.
    if not exists (select 1 from public.notifications n where n.user_id = r.athlete_id and n.kind = 'deadline.d' || r.days
                     and n.link = '/app/opportunities/' || r.id) then
      if public.automation_deliver(p_run, 'deadline', r.id, v_win, r.athlete_id, 'deadline.d' || r.days,
           left(r.title, 110) || ' cierra ' || v_when,
           'Plazo oficial publicado por la organización: ' || v_date || '.', '/app/opportunities/' || r.id) then v_n := v_n + 1; end if;
    end if;
    for v in select public.automation_guardians(r.athlete_id, 'athlete.deadlines.view') loop
      if public.automation_deliver(p_run, 'deadline', r.id, v_win, v, 'family.deadline', 'Un plazo cierra ' || v_when,
           initcap(v_first) || ' tiene un plazo que cierra el ' || v_date || '.', '/app/family') then v_n := v_n + 1; end if;
    end loop;
    for ag in select * from public.automation_agents(r.athlete_id, 'deadlines.manage', 'deadline', r.sport_id, r.id) loop
      if public.automation_deliver(p_run, 'deadline', r.id, v_win, ag.user_id, 'deadline.agency',
           'Plazo de ' || v_first || ' ' || v_when,
           left(r.title, 110) || ' · cierra el ' || v_date || '.', '/app/portfolio/' || r.athlete_id) then v_n := v_n + 1; end if;
    end loop;
  end loop;
  return jsonb_build_object('notices', v_n, 'tasks', 0, 'flagged', 0);
end;
$$;

-- 7. Regla b) oferta registrada ----------------------------------------------------------------------------
-- La familia ya recibe «Nueva oferta para revisar» al instante (family_notify_offer): aquí no se repite.
create or replace function public.automation_rule_offer_recorded(p_run bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r record; ag record; c record;
  v_n int := 0; v_t int := 0; v_first text; v_agencies uuid[]; v_agency uuid; v_has_task boolean;
begin
  for r in select o.id, o.athlete_id, o.university_name, o.institution_id, o.deadline, o.created_by
             from public.athlete_offers o
            where o.created_at > now() - interval '3 days' loop
    v_first := coalesce(public.athlete_first_name(r.athlete_id), 'tu atleta');
    if r.created_by is distinct from r.athlete_id then
      if public.automation_deliver(p_run, 'offer_recorded', r.id, 'recorded', r.athlete_id, 'offer.recorded',
           'Se ha registrado una oferta de ' || left(r.university_name, 80),
           'Revísala en tu comparador de ofertas. Nada se acepta sin ti.', '/app/offers') then v_n := v_n + 1; end if;
    end if;

    select coalesce(array_agg(distinct x.agency_id), '{}') into v_agencies
      from public.automation_agents(r.athlete_id, 'offers.view', 'offer_recorded') x;
    foreach v_agency in array v_agencies loop
      -- Tarea en el proceso de la agencia con esa universidad (si lo hay). Una por oferta y proceso.
      v_has_task := false;
      select rc.id, rc.owner_id into c from public.recruiting_cases rc
       where rc.agency_id = v_agency and rc.athlete_id = r.athlete_id and rc.stage <> 'closed'
         and ((r.institution_id is not null and rc.institution_id = r.institution_id)
              or lower(btrim(rc.institution_name)) = lower(btrim(r.university_name)))
       order by rc.updated_at desc limit 1;
      if c.id is not null then
        v_has_task := true;
        if public.automation_deliver(p_run, 'offer_task', r.id, 'case:' || c.id, null, null, null, null, null) then
          insert into public.recruiting_case_tasks (case_id, title, assignee_id, due_date, created_by)
          values (c.id, left('Revisar la oferta de ' || r.university_name, 200),
                  case when exists (select 1 from public.organization_members m where m.organization_id = v_agency and m.user_id = c.owner_id) then c.owner_id end,
                  greatest(current_date, least(coalesce(r.deadline - 2, current_date + 3), current_date + 3)), null);
          v_t := v_t + 1;
        end if;
      end if;
      for ag in select * from public.automation_agents(r.athlete_id, 'offers.view', 'offer_recorded') x where x.agency_id = v_agency loop
        if public.automation_deliver(p_run, 'offer_recorded', r.id, 'recorded', ag.user_id, 'offer.recorded',
             'Nueva oferta de ' || v_first || ': revísala',
             left(r.university_name, 80) || case when v_has_task then '. Tienes una tarea de revisión en su proceso.' else '.' end,
             '/app/portfolio/' || r.athlete_id) then v_n := v_n + 1; end if;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('notices', v_n, 'tasks', v_t, 'flagged', 0);
end;
$$;

-- 8. Regla c) documentos que caducan ----------------------------------------------------------------------
create or replace function public.automation_rule_documents(p_run bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r record; v uuid;
  v_n int := 0; v_f int := 0; v_state text; v_win text; v_date text; v_first text;
begin
  for r in select d.id, d.athlete_id, d.kind, d.title, d.expires_on, d.expiry_state
             from public.athlete_documents d
            where d.expires_on is not null and d.expires_on <= current_date + 30
              -- Si ya se subió la versión nueva, la anterior queda como historial y no se vuelve a pedir.
              and not exists (select 1 from public.athlete_documents n where n.replaces_id = d.id and n.uploaded_at is not null) loop
    v_state := case when r.expires_on < current_date then 'expired' else 'expiring' end;
    v_win := v_state || ':' || r.expires_on;
    v_date := to_char(r.expires_on, 'DD/MM/YYYY');
    v_first := coalesce(public.athlete_first_name(r.athlete_id), 'tu atleta');
    if r.expiry_state is distinct from v_state then
      update public.athlete_documents set expiry_state = v_state, expiry_flagged_at = now() where id = r.id;
      v_f := v_f + 1;
    end if;
    if not exists (select 1 from public.athlete_documents n where n.replaces_id = r.id) then
      insert into public.athlete_documents (athlete_id, kind, title, due_date, replaces_id)
      values (r.athlete_id, r.kind, left(r.title, 100) || ' (nueva versión)', greatest(r.expires_on, current_date + 7), r.id);
    end if;
    if public.automation_deliver(p_run, 'document_expiry', r.id, v_win, r.athlete_id, 'document.' || v_state,
         case when v_state = 'expired' then 'Tu documento «' || left(r.title, 80) || '» ha caducado'
              else 'Tu documento «' || left(r.title, 80) || '» caduca el ' || v_date end,
         'Sube una versión nueva en tu checklist. La anterior se conserva en tu historial.', '/app/documents') then v_n := v_n + 1; end if;
    for v in select public.automation_guardians(r.athlete_id, 'athlete.documents.view') loop
      if public.automation_deliver(p_run, 'document_expiry', r.id, v_win, v, 'family.document',
           case when v_state = 'expired' then 'Un documento ha caducado' else 'Un documento caduca pronto' end,
           initcap(v_first) || ' tiene un documento que caduca el ' || v_date || '. Hace falta una versión nueva.', '/app/documents?a=' || r.athlete_id) then v_n := v_n + 1; end if;
    end loop;
  end loop;
  return jsonb_build_object('notices', v_n, 'tasks', 0, 'flagged', v_f);
end;
$$;

-- 9. Regla d) Passport incompleto a los 7 días del alta ---------------------------------------------------
-- Lo esencial del Passport (mismos puntos que src/lib/domain/readiness.ts; espejo en src/lib/domain/automations.ts).
create or replace function public.automation_passport_missing(p_athlete uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_remove(array[
    case when ap.sport_id is null or ap.primary_position_id is null then 'deporte y posición' end,
    case when ap.graduation_year is null then 'año de graduación' end,
    case when ap.current_team is null or ap.competitive_level is null then 'equipo y nivel actual' end,
    case when not exists (select 1 from public.athlete_academics x where x.athlete_id = p_athlete and (x.gpa is not null or x.grade_display is not null))
         then 'nota media' end,
    case when ap.highlight_video_url is null and not exists (select 1 from public.athlete_videos v where v.athlete_id = p_athlete and v.kind = 'highlight')
         then 'Highlight Reel' end
  ], null), '{}')
    from public.athlete_profiles ap where ap.user_id = p_athlete;
$$;
revoke all on function public.automation_passport_missing(uuid) from public, anon, authenticated;

create or replace function public.automation_rule_passport(p_run bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; v_missing text[]; v_n int := 0; v_list text;
begin
  -- Ventana única «d7»: un solo aviso por atleta, entre el día 7 y el 30 tras el alta (sin avisar a cuentas antiguas).
  for r in select ap.user_id from public.athlete_profiles ap
            where ap.created_at <= now() - interval '7 days' and ap.created_at > now() - interval '30 days'
              and not exists (select 1 from public.automation_dispatches x
                               where x.rule = 'passport_incomplete' and x.object_id = ap.user_id and x.time_window = 'd7') loop
    v_missing := public.automation_passport_missing(r.user_id);
    continue when coalesce(array_length(v_missing, 1), 0) = 0;
    v_list := array_to_string(v_missing, ', ');
    if public.automation_deliver(p_run, 'passport_incomplete', r.user_id, 'd7', r.user_id, 'passport.incomplete',
         'Tu Passport aún está incompleto',
         'Te falta: ' || v_list || '. Completarlo ayuda a que las organizaciones te entiendan mejor.', '/app/athlete/passport') then v_n := v_n + 1; end if;
  end loop;
  return jsonb_build_object('notices', v_n, 'tasks', 0, 'flagged', 0);
end;
$$;

revoke all on function public.automation_rule_deadlines(bigint), public.automation_rule_offer_recorded(bigint),
  public.automation_rule_documents(bigint), public.automation_rule_passport(bigint) from public, anon, authenticated;

-- 10. Orquestador: una fila de automation_runs por regla; un fallo no frena a las demás --------------------
create or replace function public.automation_run()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_rule text; v_run bigint; v_res jsonb; v_out jsonb := '{}'::jsonb;
begin
  if not pg_try_advisory_xact_lock(hashtext('gala.automation_run')) then
    return jsonb_build_object('skipped', 'already_running');
  end if;
  if not public.flag_enabled('automations') then
    insert into public.automation_runs (rule, status, finished_at, error)
    values ('all', 'skipped', now(), 'Interruptor «automations» desactivado');
    return jsonb_build_object('skipped', 'flag_off');
  end if;
  foreach v_rule in array array['deadline', 'offer_recorded', 'document_expiry', 'passport_incomplete'] loop
    insert into public.automation_runs (rule) values (v_rule) returning id into v_run;
    begin
      v_res := case v_rule
        when 'deadline' then public.automation_rule_deadlines(v_run)
        when 'offer_recorded' then public.automation_rule_offer_recorded(v_run)
        when 'document_expiry' then public.automation_rule_documents(v_run)
        else public.automation_rule_passport(v_run)
      end;
      update public.automation_runs
         set status = 'ok', finished_at = now(), notices = (v_res ->> 'notices')::int,
             tasks = (v_res ->> 'tasks')::int, flagged = (v_res ->> 'flagged')::int
       where id = v_run;
    exception when others then
      update public.automation_runs set status = 'error', finished_at = now(), error = left(sqlerrm, 500) where id = v_run;
      v_res := jsonb_build_object('error', left(sqlerrm, 200));
    end;
    v_out := v_out || jsonb_build_object(v_rule, v_res);
  end loop;
  -- Conservación: el libro 13 meses (más que cualquier ventana), el registro de ejecuciones 90 días.
  delete from public.automation_dispatches where created_at < now() - interval '13 months';
  delete from public.automation_runs where started_at < now() - interval '90 days';
  return v_out;
end;
$$;
revoke all on function public.automation_run() from public, anon, authenticated;

-- 11. Interruptor y programación -------------------------------------------------------------------------
insert into public.feature_flags (key, enabled, description, kill_switch)
values ('automations', true, 'Avisos y tareas automáticas (plazos, ofertas, documentos y Passport)', true)
on conflict (key) do nothing;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gala-automations', '23 * * * *', 'select public.automation_run()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: ejecuta select public.automation_run() desde un job externo (docs/ops/AUTOMATIONS.md)';
end $$;

-- ROLLBACK (orden inverso)
-- do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('gala-automations'); end if; end $$;
-- delete from public.feature_flags where key = 'automations';
-- drop function if exists public.automation_run(), public.automation_rule_passport(bigint), public.automation_passport_missing(uuid),
--   public.automation_rule_documents(bigint), public.automation_rule_offer_recorded(bigint), public.automation_rule_deadlines(bigint),
--   public.automation_deliver(bigint, text, uuid, text, uuid, text, text, text, text), public.automation_agents(uuid, text, text, text, uuid),
--   public.automation_guardians(uuid, text), public.automation_user_can(uuid, text, uuid, text, uuid, text, uuid),
--   public.automation_agency_enabled(uuid, text);
-- drop trigger if exists guard_document_expiry on public.athlete_documents; drop function if exists public.guard_document_expiry();
-- (las filas «(nueva versión)» creadas por la regla c son documentos normales del atleta: no se borran)
-- alter table public.athlete_documents drop column replaces_id, drop column expiry_flagged_at, drop column expiry_state, drop column expires_on;
-- drop table if exists public.automation_dispatches, public.automation_runs, public.automation_settings;
-- drop function if exists public.audit_automation_settings(), public.guard_automation_settings(), public.automation_agency_admin(uuid);
