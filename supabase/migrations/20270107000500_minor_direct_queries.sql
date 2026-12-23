-- =============================================================================================================
-- Menores · dos funciones que cualquier usuario con sesión puede llamar directamente daban una pista sobre un atleta
-- que no puede ver (hallazgos 1 y 2 de la revisión independiente de la PR #187; las dos son anteriores a ella).
--
-- 1. agency_may_message(agencia, atleta): a un ajeno a la agencia le respondía 'false' si esa agencia tenía o tuvo la
--    representación del atleta y 'true' para un identificador inventado. Ahora, a quien no es de la organización,
--    siempre 'false'. La política cmsg_insert no cambia: el atleta y su tutor no pasan por esta función.
-- 2. minor_contact_mode(atleta, organización): para un atleta oculto decía si era menor. Ahora, quien no ve al atleta
--    recibe siempre 'contact_blocked', igual que con un identificador inventado.
--
-- ROLLBACK: agency_may_message de 20261213000100; minor_contact_mode de 20261122000100.
-- Los permisos (grant/revoke) no cambian: create or replace los conserva.
-- =============================================================================================================

create or replace function public.agency_may_message(p_org uuid, p_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is not null and not public.is_org_member(p_org) then false
    when not exists (select 1 from public.organizations o where o.id = p_org and o.type = 'agency') then true
    when not exists (select 1 from public.agent_representations r where r.agency_id = p_org and r.athlete_id = p_athlete) then true
    else public.agent_can(p_athlete, 'messages.participate')
  end;
$$;

create or replace function public.minor_contact_mode(p_athlete uuid, p_org uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when not public.org_can(p_org, 'contact') or not public.can_view_athlete(p_athlete, 'profile')
      or public.athlete_blocks_org(p_athlete, p_org) then 'contact_blocked'
    when not public.is_minor(p_athlete) then 'contact_allowed'
    when public.consent_granted(p_athlete, 'contact', 'organization', p_org) then 'guardian_visible'
    else 'guardian_approval_required'
  end;
$$;
