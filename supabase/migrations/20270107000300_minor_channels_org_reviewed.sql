-- =============================================================================================================
-- Menores · cada canal comprueba la organización con la que se actúa, no solo a la persona.
--
-- Hallazgo de la revisión independiente de 20270107000100 (menores solo con organizaciones revisadas):
-- can_view_athlete decide por el USUARIO (is_reviewed_recruiter: ¿es miembro de ALGUNA organización revisada?).
-- Quien pertenece a una organización revisada (A) y a otra verificada solo por dominio (B) podía descubrir,
-- guardar en listas, pedir información o invitar a un menor actuando como B.
--
-- Ahora, cuando el atleta es menor, la organización en cuyo nombre se actúa tiene que estar revisada por una persona
-- (mismos tipos que is_reviewed_recruiter: universidad, college, club y academia; las agencias dependen de la
-- representación aprobada por la familia y no cambian):
--   - can_discover_athlete(org, atleta): descubrir (buscador y discover_athlete_ids).
--   - info_requests, org_shortlist_members y opportunity_invitations: disparador BEFORE INSERT.
--   - contact_requests ya lo hacía (20270107000100); su disparador pasa a usar la misma función.
--
-- ROLLBACK: can_discover_athlete de 20261122000200_11d_pentest_fixes.sql;
--   drop trigger guard_minor_org_reviewed on public.info_requests / org_shortlist_members / opportunity_invitations;
--   guard_contact_request_reviewed_org de 20270107000100; drop function public.org_reviewed_for_minors(uuid),
--   public.guard_minor_org_reviewed().
-- =============================================================================================================

-- ¿Puede esta organización tratar con menores? Las que descubren talento, solo si una persona la revisó.
create or replace function public.org_reviewed_for_minors(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organizations o
     where o.id = p_org
       and (o.type not in ('university', 'college', 'club', 'academy')
            or (o.verification_status = 'verified' and o.verified_by is not null))
  );
$$;
revoke all on function public.org_reviewed_for_minors(uuid) from public, anon, authenticated;

-- Solo responde con este error a quien ya puede ver al atleta: a los demás los rechazan la RLS (info_requests,
-- org_shortlist_members) o trial_org_invite ('athlete_not_visible'), así que el error no revela si alguien es menor.
create or replace function public.guard_minor_org_reviewed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_minor(new.athlete_id) and not public.org_reviewed_for_minors(new.organization_id)
     and public.can_view_athlete(new.athlete_id, 'profile') then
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

-- Contacto directo: misma regla, misma función (antes la condición estaba escrita dentro).
create or replace function public.guard_contact_request_reviewed_org()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_minor(new.athlete_id) and not public.org_reviewed_for_minors(new.organization_id) then
    raise exception 'reviewed_organization_required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_contact_request_reviewed_org() from public, anon, authenticated;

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
  if public.is_minor(p_athlete) and not public.org_reviewed_for_minors(p_org) then return false; end if;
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
