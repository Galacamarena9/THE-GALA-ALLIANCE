-- =============================================================================================================
-- Menores · cada canal comprueba la organización con la que se actúa, no solo a la persona.
--
-- Hallazgo de la revisión independiente de 20270107000100 (menores solo con organizaciones revisadas):
-- can_view_athlete decide por el USUARIO (is_reviewed_recruiter: ¿es miembro de ALGUNA organización revisada?).
-- Quien pertenece a una organización revisada (A) y a otra no revisada (B) podía descubrir, guardar en listas,
-- pedir información, invitar, abrir un proceso o registrar una oferta a un menor actuando como B. También creando
-- una agencia o una marca propias (cualquiera puede crearlas y el dominio del correo las verifica solas).
--
-- Regla (lista de permitidos, deny by default). Con un menor solo puede actuar una organización que:
--   - esté revisada por una persona (verified y verified_by no nulo) y no sea una marca, o
--   - sea una agencia con una representación vigente de ese atleta (aprobada por la familia).
-- Las marcas nunca actúan con menores (las colaboraciones son solo para mayores de edad).
--
-- Dónde se aplica:
--   - can_discover_athlete(org, atleta): descubrir (buscador y discover_athlete_ids).
--   - info_requests, org_shortlist_members, opportunity_invitations y contact_requests: disparador BEFORE INSERT
--     (también cuando insertan funciones SECURITY DEFINER como trial_org_invite).
--   - org_candidates: política de inserción (las candidaturas del propio atleta las crea una función SECURITY DEFINER
--     que no pasa por la RLS, así que el menor puede seguir presentándose a cualquier oportunidad).
--   - org_record_offer: registrar una oferta.
-- El error 'reviewed_organization_required' solo se da a quien ya ve al atleta: a los demás los rechaza la RLS o la
-- función, así que el error no revela si alguien es menor. Sin sesión (tareas del sistema) se aplica siempre.
--
-- ROLLBACK: can_discover_athlete de 20261122000200_11d_pentest_fixes.sql; candidates_write de
--   20261122000100_11b_clubs_rls.sql; org_record_offer de 20261117001000_coach_portal.sql;
--   drop trigger guard_minor_org_reviewed on public.info_requests / org_shortlist_members / opportunity_invitations;
--   guard_contact_request_reviewed_org de 20270107000100; drop function public.org_may_act_on_minor(uuid, uuid),
--   public.org_may_handle_athlete(uuid, uuid), public.guard_minor_org_reviewed().
-- =============================================================================================================

create or replace function public.org_may_act_on_minor(p_org uuid, p_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organizations o
     where o.id = p_org
       and o.type <> 'brand'
       and ((o.verification_status = 'verified' and o.verified_by is not null)
            or (o.type = 'agency' and exists (
                  select 1 from public.agent_representations r
                   where r.agency_id = o.id and r.athlete_id = p_athlete and public.representation_effective(r.id))))
  );
$$;
revoke all on function public.org_may_act_on_minor(uuid, uuid) from public, anon, authenticated;

-- Para la RLS (se evalúa con los permisos de quien consulta, así que necesita EXECUTE). Solo dice "no" a quien es
-- miembro de esa organización y ya ve al atleta: a cualquier otro le responde "sí" y no le revela nada (ni si el
-- atleta es menor ni si esa agencia lo representa); a esos ya los frena org_can_scope en la misma política.
create or replace function public.org_may_handle_athlete(p_org uuid, p_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select not public.can_view_athlete(p_athlete, 'profile')
      or not exists (select 1 from public.organization_members m where m.organization_id = p_org and m.user_id = auth.uid())
      or not public.is_minor(p_athlete)
      or public.org_may_act_on_minor(p_org, p_athlete);
$$;
revoke all on function public.org_may_handle_athlete(uuid, uuid) from public, anon;
grant execute on function public.org_may_handle_athlete(uuid, uuid) to authenticated;

create or replace function public.guard_minor_org_reviewed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_minor(new.athlete_id) and not public.org_may_act_on_minor(new.organization_id, new.athlete_id)
     and (auth.uid() is null or public.can_view_athlete(new.athlete_id, 'profile')) then
    raise exception 'reviewed_organization_required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_minor_org_reviewed() from public, anon, authenticated;

drop trigger if exists guard_minor_org_reviewed on public.info_requests;
create trigger guard_minor_org_reviewed before insert on public.info_requests
  for each row execute function public.guard_minor_org_reviewed();
drop trigger if exists guard_minor_org_reviewed on public.org_shortlist_members;
create trigger guard_minor_org_reviewed before insert on public.org_shortlist_members
  for each row execute function public.guard_minor_org_reviewed();
drop trigger if exists guard_minor_org_reviewed on public.opportunity_invitations;
create trigger guard_minor_org_reviewed before insert on public.opportunity_invitations
  for each row execute function public.guard_minor_org_reviewed();

-- Contacto directo: misma regla y misma función (el disparador de 20270107000100 sigue en su sitio).
create or replace function public.guard_contact_request_reviewed_org()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_minor(new.athlete_id) and not public.org_may_act_on_minor(new.organization_id, new.athlete_id)
     and (auth.uid() is null or public.can_view_athlete(new.athlete_id, 'profile')) then
    raise exception 'reviewed_organization_required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_contact_request_reviewed_org() from public, anon, authenticated;

-- Procesos (org_candidates): copia de 20261122000100 con la regla de menores.
drop policy if exists candidates_write on public.org_candidates;
create policy candidates_write on public.org_candidates for insert to authenticated with check (
  public.org_can_scope(organization_id, 'pipeline', program_id, team_id) and public.can_view_athlete(athlete_id, 'profile')
  and public.org_may_handle_athlete(organization_id, athlete_id));

-- Ofertas: copia de 20261117001000 con la regla de menores tras el permiso.
create or replace function public.org_record_offer(p_candidate uuid, p_annual_cost int, p_aid int, p_renewable text, p_in_writing boolean, p_deadline date, p_type text)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.org_candidates; o public.organizations; v_id uuid; v_proc uuid;
begin
  select * into c from public.org_candidates where id = p_candidate;
  if c.id is null or not public.org_can(c.organization_id, 'offers', c.program_id) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if public.is_minor(c.athlete_id) and not public.org_may_act_on_minor(c.organization_id, c.athlete_id) then
    raise exception 'reviewed_organization_required' using errcode = 'P0001';
  end if;
  if p_aid is not null and p_annual_cost is not null and p_aid > p_annual_cost then raise exception 'aid_above_cost' using errcode = '22023'; end if;
  select * into o from public.organizations where id = c.organization_id;
  if o.institution_id is not null then
    select id into v_proc from public.saved_items where athlete_id = c.athlete_id and target_kind = 'institution' and target_id = o.institution_id;
  end if;
  insert into public.athlete_offers (athlete_id, university_name, institution_id, process_id, annual_cost_usd, aid_amount_usd, renewable, in_writing, deadline, source, scholarship_type)
  values (c.athlete_id, o.name, o.institution_id, v_proc, p_annual_cost, p_aid, coalesce(p_renewable, 'unknown'), coalesce(p_in_writing, false), p_deadline, 'organization', coalesce(p_type, 'unknown'))
  returning id into v_id;
  update public.org_candidates set internal_stage = 'offer' where id = c.id and internal_stage not in ('offer', 'committed');
  perform public.org_log(c.organization_id, c.athlete_id, 'offer_recorded', jsonb_build_object('in_writing', p_in_writing));
  perform public.notify(c.athlete_id, 'offer.received', o.name || ' ha registrado una oferta', 'Revísala y compárala en tu pipeline.', '/app/offers');
  return v_id;
end; $$;
revoke all on function public.org_record_offer(uuid, int, int, text, boolean, date, text) from public, anon;
grant execute on function public.org_record_offer(uuid, int, int, text, boolean, date, text) to authenticated;

-- Descubrir: copia de 20261122000200 con una comprobación nueva para menores tras can_view_athlete.
CREATE OR REPLACE FUNCTION public.can_discover_athlete(p_org uuid, p_athlete uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare s record; o record;
begin
  if not public.org_can(p_org, 'discover') then return false; end if;
  if not exists (select 1 from public.athlete_profiles where user_id = p_athlete and open_to_opportunities) then return false; end if;
  if not public.can_view_athlete(p_athlete, 'profile') then return false; end if;
  -- Menores: la organización en cuyo nombre se busca tiene que estar revisada (no basta con que lo esté otra del usuario).
  if public.is_minor(p_athlete) and not public.org_may_act_on_minor(p_org, p_athlete) then return false; end if;
  -- 11D (G-06): si el atleta o su familia bloquean a alguien de la organización, esa organización deja de encontrarle.
  if public.athlete_blocks_org(p_athlete, p_org) then return false; end if;
  select * into s from public.athlete_discovery_settings where athlete_id = p_athlete;
  if s.athlete_id is null then return true; end if;
  if s.mode = 'off' then return false; end if;
  if s.visible_from is not null and current_date < s.visible_from then return false; end if;
  if s.visible_until is not null and current_date > s.visible_until then return false; end if;
  select type, country into o from public.organizations where id = p_org;
  if s.mode = 'selected_organization_types' and not (o.type = any (s.organization_types)) then return false; end if;
  if cardinality(s.regions) > 0 and (o.country is null or not (o.country = any (s.regions))) then return false; end if;
  return true;
end;
$function$;
