-- =============================================================================================================
-- Addendum §9 Customer success & support + §1 Marketplace moderation.
-- Lo que ya existía se reutiliza (no se duplica):
--   - support_cases / support_case_notes / support_case_update (16_admin_ops): caso, notas internas y públicas, RLS.
--   - content_reports + guard_content_report (decisión motivada y auditada), safety_cases, moderation_act (14_trust_safety).
-- NUEVO:
--   Soporte · categorías «uso de la plataforma» y «ayuda para empezar» (onboarding asistido de agencias), prioridad,
--             escalado auditado, respuestas de la persona en el mismo hilo y límite anti-abuso al abrir casos.
--   Moderación · historial por denuncia (content_report_events), cola única con detección de menores en la base de
--             datos (moderation_queue) y decisiones/evidencias por función con auditoría (content_report_decide/_note).
-- =============================================================================================================

-- 1. Soporte -------------------------------------------------------------------------------------------------
-- Expand: los temas antiguos (safety, bug, data) siguen siendo válidos para los casos ya abiertos.
alter table public.support_cases drop constraint if exists support_cases_category_check;
alter table public.support_cases add constraint support_cases_category_check
  check (category in ('account', 'billing', 'verification', 'platform', 'onboarding', 'safety', 'bug', 'data', 'other'));
alter table public.support_cases add column if not exists priority text not null default 'normal'
  check (priority in ('low', 'normal', 'high', 'urgent'));
alter table public.support_cases add column if not exists escalated_at timestamptz;
alter table public.support_cases add column if not exists escalated_by uuid references auth.users (id) on delete set null;
create index if not exists support_cases_queue on public.support_cases (status, priority, created_at);
create index if not exists support_cases_escalated_by on public.support_cases (escalated_by);

-- Quién escribe cada mensaje del hilo: el equipo de Gala o la persona que abrió el caso.
alter table public.support_case_notes add column if not exists author_kind text not null default 'staff'
  check (author_kind in ('staff', 'requester'));
alter table public.support_case_notes add constraint support_note_requester_public check (author_kind = 'staff' or not internal);

-- Al abrir un caso, la persona elige prioridad baja, normal o alta; «urgente» y el escalado los decide Gala.
create or replace function public.guard_support_case()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.status := 'open'; new.assigned_to := null; new.created_at := now();
      if new.priority = 'urgent' then new.priority := 'high'; end if;
      new.escalated_at := null; new.escalated_by := null;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.guard_support_case() from public, anon, authenticated;

-- Límite anti-abuso: 10 casos al día por persona (en la base de datos, no solo en la interfaz).
create or replace function public.limit_support_cases()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.rate_limit_hit('support_cases', 10, interval '1 day');
  return new;
end;
$$;
revoke execute on function public.limit_support_cases() from public, anon, authenticated;
drop trigger if exists limit_support_cases on public.support_cases;
create trigger limit_support_cases before insert on public.support_cases for each row execute function public.limit_support_cases();

-- La persona responde en su propio caso (nunca en uno ajeno ni en uno cerrado). Su mensaje siempre es visible.
create or replace function public.support_case_reply(p_case uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.support_cases; v_id uuid; v_body text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into c from public.support_cases where id = p_case for update;
  if c.id is null or c.requester_id is distinct from auth.uid() then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status = 'closed' then raise exception 'case_closed' using errcode = 'P0001'; end if;
  if char_length(v_body) < 2 or char_length(v_body) > 4000 then raise exception 'invalid_body' using errcode = 'P0001'; end if;
  perform public.rate_limit_hit('support_reply', 30, interval '1 day');
  insert into public.support_case_notes (case_id, author_id, body, internal, author_kind)
  values (p_case, auth.uid(), v_body, false, 'requester') returning id into v_id;
  -- La respuesta devuelve el caso a la cola: si esperábamos a la persona, sigue «en curso»; si estaba resuelto, se reabre.
  update public.support_cases
     set status = case status when 'waiting_user' then 'in_progress' when 'resolved' then 'open' else status end
   where id = p_case;
  perform public.audit('support_case_replied', 'support_case', p_case, c.organization_id, '{}'::jsonb, null, 'normal', null);
  return v_id;
end;
$$;
revoke execute on function public.support_case_reply(uuid, text) from public, anon;
grant execute on function public.support_case_reply(uuid, text) to authenticated;

-- Prioridad: solo el equipo de soporte. Queda auditada.
create or replace function public.support_case_set_priority(p_case uuid, p_priority text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.support_cases;
begin
  if not public.has_admin_role('support') then raise exception 'admin_only' using errcode = '42501'; end if;
  if p_priority not in ('low', 'normal', 'high', 'urgent') then raise exception 'invalid_priority' using errcode = 'P0001'; end if;
  select * into c from public.support_cases where id = p_case for update;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  update public.support_cases set priority = p_priority, assigned_to = coalesce(assigned_to, auth.uid()) where id = p_case;
  perform public.audit('support_case_priority', 'support_case', p_case, c.organization_id,
                       jsonb_build_object('from', c.priority, 'to', p_priority), null, 'normal', null);
end;
$$;
revoke execute on function public.support_case_set_priority(uuid, text) from public, anon;
grant execute on function public.support_case_set_priority(uuid, text) to authenticated;

-- Escalar: motivo obligatorio (solo en nota interna y auditoría: la persona ve su fila de support_cases), sube la prioridad a «alta» como mínimo, deja nota interna y queda auditado.
create or replace function public.support_case_escalate(p_case uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.support_cases; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.has_admin_role('support') then raise exception 'admin_only' using errcode = '42501'; end if;
  if char_length(v_reason) < 10 then raise exception 'reason_required' using errcode = 'P0001'; end if;
  select * into c from public.support_cases where id = p_case for update;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status = 'closed' then raise exception 'case_closed' using errcode = 'P0001'; end if;
  update public.support_cases
     set escalated_at = now(), escalated_by = auth.uid(),
         priority = case when priority in ('low', 'normal') then 'high' else priority end,
         status = case when status = 'open' then 'in_progress' else status end,
         assigned_to = coalesce(assigned_to, auth.uid())
   where id = p_case;
  insert into public.support_case_notes (case_id, author_id, body, internal, author_kind)
  values (p_case, auth.uid(), left('Escalado: ' || v_reason, 4000), true, 'staff');
  perform public.audit('support_case_escalated', 'support_case', p_case, c.organization_id, '{}'::jsonb, v_reason, 'normal', null);
end;
$$;
revoke execute on function public.support_case_escalate(uuid, text) from public, anon;
grant execute on function public.support_case_escalate(uuid, text) to authenticated;

-- 2. Moderación ----------------------------------------------------------------------------------------------
-- Cambiar una denuncia ya era solo de admins; ahora, además, solo de quien tiene el rol de Trust & Safety
-- (un admin de soporte o de finanzas no decide denuncias). Más estricto, nunca más laxo.
drop policy if exists reports_admin on public.content_reports;
create policy reports_admin on public.content_reports for update to authenticated
  using (public.has_admin_role('trust_safety')) with check (public.has_admin_role('trust_safety'));

-- Historial de cada denuncia: recepción, cambios de estado, decisiones, notas y evidencias. Solo Trust & Safety.
create table if not exists public.content_report_events (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.content_reports (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('created', 'status', 'decision', 'note', 'evidence', 'escalated')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists content_report_events_report on public.content_report_events (report_id, created_at);
create index if not exists content_report_events_actor on public.content_report_events (actor_id);
alter table public.content_report_events enable row level security;
create policy content_report_events_select on public.content_report_events for select to authenticated
  using (public.has_admin_role('trust_safety'));
grant select on public.content_report_events to authenticated;  -- sin insert/update/delete: solo por funciones y disparadores

-- El historial se escribe solo, pase la decisión por donde pase (cola, Trust & Safety o moderation_act).
create or replace function public.content_report_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    -- Sin actor: quien denuncia queda protegido también en el historial.
    insert into public.content_report_events (report_id, actor_id, kind, body) values (new.id, null, 'created', 'Denuncia recibida');
    return null;
  end if;
  if new.case_id is not null and old.case_id is distinct from new.case_id then
    insert into public.content_report_events (report_id, actor_id, kind, body)
    values (new.id, auth.uid(), 'escalated', 'Vinculada a un caso de Trust & Safety');
  end if;
  if new.status is distinct from old.status then
    insert into public.content_report_events (report_id, actor_id, kind, body)
    values (new.id, auth.uid(), case when new.status in ('actioned', 'dismissed') then 'decision' else 'status' end,
            left(case new.status when 'reviewing' then 'En revisión' when 'actioned' then 'Actuada' when 'dismissed' then 'Desestimada' else 'Abierta' end
                 || coalesce(': ' || nullif(new.decision_reason, ''), ''), 2000));
  end if;
  return null;
end;
$$;
revoke execute on function public.content_report_history() from public, anon, authenticated;
drop trigger if exists content_report_history on public.content_reports;
create trigger content_report_history after insert or update of status, case_id on public.content_reports
  for each row execute function public.content_report_history();

-- ¿Afecta a un menor? Lo decide la base de datos (fecha de nacimiento real), no la interfaz.
create or replace function public.content_report_involves_minor(p_entity_type text, p_entity_id uuid, p_reason text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_reason = 'child_safety' or coalesce(case p_entity_type
    when 'athlete_profile' then public.is_minor(p_entity_id)
    when 'athlete_update' then exists (select 1 from public.athlete_updates u where u.id = p_entity_id and public.is_minor(u.athlete_id))
    when 'contact_request' then exists (select 1 from public.contact_requests q where q.id = p_entity_id
                                                and (q.is_minor_at_request or public.is_minor(q.athlete_id)))
    else false end, false);
$$;
revoke execute on function public.content_report_involves_minor(text, uuid, text) from public, anon, authenticated;

-- Cola única: todas las denuncias con gravedad de partida, menores, evidencia, decisión e historial.
-- Orden de la base de datos: menores primero, luego prioridad y antigüedad (el límite nunca deja fuera a un menor).
create or replace function public.moderation_queue(p_open_only boolean default true, p_limit integer default 200)
returns table (id uuid, entity_type text, entity_id uuid, reason text, details text, status text, priority integer,
               created_at timestamptz, decided_at timestamptz, decision_reason text, case_id uuid, case_status text,
               involves_minor boolean, same_entity_reports integer, events jsonb)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.has_admin_role('trust_safety') then raise exception 'admin_only' using errcode = '42501'; end if;
  return query
    with r as (
      select c.*, public.content_report_involves_minor(c.entity_type, c.entity_id, c.reason) as minor
        from public.content_reports c
       where not coalesce(p_open_only, true) or c.status in ('open', 'reviewing'))
    select r.id, r.entity_type, r.entity_id, r.reason, r.details, r.status, r.priority, r.created_at, r.decided_at, r.decision_reason,
           r.case_id, s.status, r.minor,
           (select count(*)::int from public.content_reports o where o.entity_type = r.entity_type and o.entity_id = r.entity_id),
           coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'body', e.body, 'at', e.created_at) order by e.created_at)
                       from public.content_report_events e where e.report_id = r.id), '[]'::jsonb)
      from r left join public.safety_cases s on s.id = r.case_id
     order by (r.status in ('open', 'reviewing')) desc, r.minor desc, r.priority, r.created_at
     limit least(greatest(coalesce(p_limit, 200), 1), 500);
end;
$$;
revoke execute on function public.moderation_queue(boolean, integer) from public, anon;
grant execute on function public.moderation_queue(boolean, integer) to authenticated;

-- Decidir desde la cola: tomar (en revisión), desestimar o marcar como actuada. Siempre con motivo y auditado.
create or replace function public.content_report_decide(p_report uuid, p_status text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.content_reports; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.has_admin_role('trust_safety') then raise exception 'admin_only' using errcode = '42501'; end if;
  if p_status not in ('reviewing', 'dismissed', 'actioned') then raise exception 'invalid_status' using errcode = 'P0001'; end if;
  select * into r from public.content_reports where id = p_report for update;
  if r.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if r.status in ('actioned', 'dismissed') then raise exception 'already_decided' using errcode = 'P0001'; end if;
  if p_status <> 'reviewing' and char_length(v_reason) < 10 then raise exception 'decision_reason_required' using errcode = 'P0001'; end if;
  update public.content_reports
     set status = p_status, decision_reason = case when p_status = 'reviewing' then decision_reason else left(v_reason, 2000) end
   where id = p_report;
  perform public.audit('content_report_' || p_status, 'content_report', p_report, null,
                       jsonb_build_object('minor', public.content_report_involves_minor(r.entity_type, r.entity_id, r.reason), 'reason_code', r.reason),
                       nullif(v_reason, ''), 'security', null);
end;
$$;
revoke execute on function public.content_report_decide(uuid, text, text) from public, anon;
grant execute on function public.content_report_decide(uuid, text, text) to authenticated;

-- Añadir una nota o una evidencia al historial de la denuncia (auditado).
create or replace function public.content_report_note(p_report uuid, p_kind text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare v_body text := btrim(coalesce(p_body, ''));
begin
  if not public.has_admin_role('trust_safety') then raise exception 'admin_only' using errcode = '42501'; end if;
  if p_kind not in ('note', 'evidence') then raise exception 'invalid_kind' using errcode = 'P0001'; end if;
  if char_length(v_body) < 3 then raise exception 'invalid_body' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.content_reports where id = p_report) then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.content_report_events (report_id, actor_id, kind, body) values (p_report, auth.uid(), p_kind, left(v_body, 2000));
  perform public.audit('content_report_' || p_kind, 'content_report', p_report, null, '{}'::jsonb, null, 'security', null);
end;
$$;
revoke execute on function public.content_report_note(uuid, text, text) from public, anon;
grant execute on function public.content_report_note(uuid, text, text) to authenticated;

-- Las denuncias anteriores a esta migración arrancan su historial con la recepción y, si ya se decidieron, la decisión.
insert into public.content_report_events (report_id, actor_id, kind, body, created_at)
select c.id, null, 'created', 'Denuncia recibida', c.created_at from public.content_reports c
 where not exists (select 1 from public.content_report_events e where e.report_id = c.id);
insert into public.content_report_events (report_id, actor_id, kind, body, created_at)
select c.id, c.decided_by, 'decision',
       left(case c.status when 'actioned' then 'Actuada' else 'Desestimada' end || coalesce(': ' || nullif(c.decision_reason, ''), ''), 2000),
       coalesce(c.decided_at, c.created_at)
  from public.content_reports c
 where c.status in ('actioned', 'dismissed')
   and not exists (select 1 from public.content_report_events e where e.report_id = c.id and e.kind = 'decision');

/* ROLLBACK
   drop function public.content_report_note(uuid, text, text); drop function public.content_report_decide(uuid, text, text);
   drop function public.moderation_queue(boolean, integer); drop function public.content_report_involves_minor(text, uuid, text);
   drop trigger content_report_history on public.content_reports; drop function public.content_report_history();
   drop table public.content_report_events;
   drop policy reports_admin on public.content_reports;
   create policy reports_admin on public.content_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
   drop function public.support_case_escalate(uuid, text); drop function public.support_case_set_priority(uuid, text);
   drop function public.support_case_reply(uuid, text);
   drop trigger limit_support_cases on public.support_cases; drop function public.limit_support_cases();
   (guard_support_case: versión de 20261201000100_16_admin_ops)
   alter table public.support_case_notes drop constraint support_note_requester_public, drop column author_kind;
   update public.support_cases set category = 'other' where category in ('platform', 'onboarding');
   alter table public.support_cases drop column escalated_by, drop column escalated_at, drop column priority;
   (support_cases_category_check: lista de 20261201000100_16_admin_ops) */
