-- =============================================================================================================
-- «Empieza aquí» (spec TGA A.1, D.1, Addendum §4): primeros pasos reanudables de agencias y coaches/universidades.
-- El estado de cada paso NO se guarda: se calcula con datos reales bajo RLS. Aquí solo se guarda lo mínimo:
--   - si la persona ocultó la lista (reanudable: puede volver a mostrarla);
--   - qué pasos ya se midieron y cuándo quedó activada (para no duplicar eventos).
-- Además: evento 'onboarding_step_completed' y las agencias pueden invitar a su equipo (enlace de un solo uso).
-- =============================================================================================================

-- 1. Estado mínimo por persona y tipo de lista -------------------------------------------------------------------
create table if not exists public.onboarding_checklist_state (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('agency', 'recruit')),
  hidden_at timestamptz,
  logged_steps text[] not null default '{}'
    check (cardinality(logged_steps) <= 20 and array_to_string(logged_steps, ',') ~ '^[a-z_,]*$'),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);
alter table public.onboarding_checklist_state enable row level security;

-- Solo la propia persona (deny by default para el resto, también para anon).
drop policy if exists onboarding_checklist_select on public.onboarding_checklist_state;
create policy onboarding_checklist_select on public.onboarding_checklist_state for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists onboarding_checklist_insert on public.onboarding_checklist_state;
create policy onboarding_checklist_insert on public.onboarding_checklist_state for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists onboarding_checklist_update on public.onboarding_checklist_state;
create policy onboarding_checklist_update on public.onboarding_checklist_state for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists onboarding_checklist_delete on public.onboarding_checklist_state;
create policy onboarding_checklist_delete on public.onboarding_checklist_state for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.onboarding_checklist_state from anon, authenticated;
grant select, insert, update, delete on table public.onboarding_checklist_state to authenticated;

-- 2. Evento de producto nuevo (se añade a la lista cerrada sin reescribirla) -----------------------------------------
do $$
declare v_def text;
begin
  select pg_get_constraintdef(oid) into v_def from pg_constraint
   where conrelid = 'public.product_events'::regclass and conname = 'product_events_event_check';
  if v_def is not null and position('onboarding_step_completed' in v_def) = 0 then
    execute 'alter table public.product_events drop constraint product_events_event_check';
    execute 'alter table public.product_events add constraint product_events_event_check '
         || replace(v_def, 'ARRAY[', 'ARRAY[''onboarding_step_completed''::text, ');
  end if;
end $$;

-- 3. Invitaciones al equipo de una agencia ---------------------------------------------------------------------------
-- Hasta ahora solo coaches y universidades podían aceptar. Una agencia invita a personas con perfil de agente;
-- el resto de reglas no cambia (un solo uso, caduca, solo adultos, límite de puestos del plan por trigger).
create or replace function public.accept_organization_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_inv public.organization_invitations;
  v_uid uuid := auth.uid();
  v_type public.org_type;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '28000'; end if;
  select * into v_inv from public.organization_invitations where token = p_token for update;
  if not found or v_inv.status <> 'pending' or v_inv.expires_at < now() then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  select type into v_type from public.organizations where id = v_inv.organization_id;
  if v_type = 'agency' then
    if not exists (select 1 from public.user_roles where user_id = v_uid and role = 'agent') then
      raise exception 'agent_role_required' using errcode = 'P0001';
    end if;
  elsif not exists (select 1 from public.user_roles where user_id = v_uid and role in ('coach', 'university')) then
    raise exception 'coach_role_required' using errcode = 'P0001';
  end if;
  if public.is_minor(v_uid) then raise exception 'adults_only' using errcode = 'P0001'; end if;

  insert into public.organization_members (organization_id, user_id, member_role)
  values (v_inv.organization_id, v_uid, v_inv.member_role)
  on conflict (organization_id, user_id) do nothing;
  update public.organization_invitations set status = 'accepted', accepted_by = v_uid where id = v_inv.id;
  insert into public.audit_logs (actor_id, action, entity, entity_id)
  values (v_uid, 'organization.member_joined', 'organizations', v_inv.organization_id);
  return v_inv.organization_id;
end;
$$;
revoke all on function public.accept_organization_invitation(text) from public, anon;
grant execute on function public.accept_organization_invitation(text) to authenticated;
