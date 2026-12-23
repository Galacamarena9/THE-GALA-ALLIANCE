-- =============================================================================================================
-- Menores y NCAA · cabos sueltos de la segunda revisión independiente (PR #180). Todos son anteriores a esa PR.
--
-- 1. guard_contact_request, guard_info_request y guard_news_post daban su propio error antes de que la RLS rechazara la
--    fila: 'guardian_required', 'ncaa_contact_window_closed' o 'minors_not_taggable' decían que un atleta que no se puede
--    ver es menor. Ahora, quien no ve al atleta recibe siempre el mismo rechazo.
--    Tampoco los ajenos a la organización: 'blocked_by_athlete' decía que ese atleta la había bloqueado y
--    'representation_inactive' (guard_agency_contact_authority) que una agencia tiene o tuvo su representación.
-- 2. record_passport_view apuntaba la visita a la membresía verificada más antigua de quien mira. Quien ve a un menor
--    gracias a su universidad podía salir en las estadísticas del menor como otro club sin revisar o como una marca.
-- 3. ncaa_contact_closed comparaba con la fecha UTC, que va hasta 10 horas por delante de Hawái: la ventana se abría la
--    tarde anterior para una universidad de EE. UU. Ahora se usa la fecha de Honolulu, la más tardía con universidades
--    NCAA D-I y D-II: se abre a la hora oficial o unas horas más tarde, nunca antes.
--
-- ROLLBACK: guard_contact_request y guard_info_request de 20261223000200; guard_news_post de 20261210000100;
--   guard_agency_contact_authority de 20261213000100; record_passport_view y passport_view_stats de 20261117000200; ncaa_contact_closed de 20270107000200.
-- Los permisos (grant/revoke) no cambian: create or replace los conserva.
-- =============================================================================================================

create or replace function public.guard_contact_request()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare
  v_uid uuid := auth.uid();
  v_is_guardian boolean;
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.organizations where id = new.organization_id and verification_status = 'verified') then
      raise exception 'verified_organization_required' using errcode = 'P0001';
    end if;
    -- Quien no puede contactar en nombre de esa organización no recibe ninguna pista sobre el atleta (ni si la bloqueó).
    if v_uid is not null and not public.org_can(new.organization_id, 'contact') then
      raise exception 'new row violates row-level security policy for table "contact_requests"' using errcode = '42501';
    end if;
    if exists (select 1 from public.contact_requests where organization_id = new.organization_id
               and athlete_id = new.athlete_id and status = 'blocked') then
      raise exception 'blocked_by_athlete' using errcode = '42501';
    end if;
    -- Quien no ve al atleta recibe siempre el mismo rechazo que daría la RLS: ningún error posterior (familia o
    -- NCAA) le dice si es menor, de qué promoción es o si existe.
    if v_uid is not null and not public.can_view_athlete(new.athlete_id, 'profile') then
      raise exception 'new row violates row-level security policy for table "contact_requests"' using errcode = '42501';
    end if;
    -- Cumplimiento NCAA: una universidad no inicia contacto antes de la ventana (división null → regla D-I).
    if public.ncaa_contact_closed(new.organization_id, new.athlete_id) then
      raise exception 'ncaa_contact_window_closed' using errcode = 'P0001';
    end if;
    new.requested_by := v_uid;
    new.is_minor_at_request := public.is_minor(new.athlete_id);
    new.guardian_approved_by := null;
    new.responded_at := null;
    if new.is_minor_at_request then
      if not exists (select 1 from public.parent_athlete_links where athlete_id = new.athlete_id and status = 'approved') then
        raise exception 'guardian_required' using errcode = 'P0001';
      end if;
      new.status := 'pending_guardian';
    else
      new.status := 'pending';
    end if;
    if (select count(*) from public.contact_requests where requested_by = v_uid and created_at > now() - interval '1 day') >= 20 then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if (new.organization_id, new.requested_by, new.athlete_id, new.message, new.is_minor_at_request, new.created_at)
     is distinct from (old.organization_id, old.requested_by, old.athlete_id, old.message, old.is_minor_at_request, old.created_at) then
    raise exception 'contact_request_immutable' using errcode = '42501';
  end if;
  if new.status is not distinct from old.status then return new; end if;

  v_is_guardian := public.is_active_guardian(new.athlete_id);
  if old.status = 'pending_guardian' and v_is_guardian and new.status in ('pending', 'declined', 'blocked') then
    new.guardian_approved_by := case when new.status = 'pending' then v_uid else null end;
    new.responded_at := case when new.status = 'pending' then null else now() end;
  elsif old.status = 'pending' and v_uid = new.athlete_id and new.status in ('accepted', 'declined', 'blocked') then
    new.responded_at := now();
  elsif old.status in ('accepted', 'declined') and (v_uid = new.athlete_id or (new.is_minor_at_request and v_is_guardian)) and new.status = 'blocked' then
    new.responded_at := now();
  else
    raise exception 'contact_transition_not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$fn$;

create or replace function public.guard_info_request()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare v_org text;
begin
  if auth.uid() is not null and not public.can_view_athlete(new.athlete_id, 'profile') then
    raise exception 'new row violates row-level security policy for table "info_requests"' using errcode = '42501';
  end if;
  -- Cumplimiento NCAA: pedir información es correspondencia de reclutamiento; misma ventana que el contacto.
  if public.ncaa_contact_closed(new.organization_id, new.athlete_id) then
    raise exception 'ncaa_contact_window_closed' using errcode = 'P0001';
  end if;
  -- Menores: la familia decide.
  new.status := case when public.is_minor(new.athlete_id) then 'pending_guardian' else 'pending' end;
  if (select count(*) from public.info_requests where organization_id = new.organization_id and created_at > now() - interval '1 day') >= 50 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select name into v_org from public.organizations where id = new.organization_id;
  if new.status = 'pending' then
    perform public.notify(new.athlete_id, 'contact.info_request', left(v_org, 100) || ' te pide información', 'Decide si la compartes. Nada se envía sin tu permiso.', '/app/requests');
  end if;
  perform public.notify(l.parent_id, 'family.info_request', left(v_org, 100) || ' pide información de tu hijo/a', 'Revisa la solicitud: tú decides.', '/app/requests')
     from public.parent_athlete_links l where l.athlete_id = new.athlete_id and l.status = 'approved';
  perform public.org_log(new.organization_id, new.athlete_id, 'info_requested', jsonb_build_object('kind', new.kind));
  return new;
end;
$fn$;

CREATE OR REPLACE FUNCTION public.guard_news_post()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    new.author_id := v_uid;
    new.hidden_reason := null;
    new.athlete_consented_at := null;
    -- Editorial sin organización: solo admin. Con organización: solo verificada.
    if new.organization_id is null and not public.is_admin() then
      raise exception 'editorial_admin_only' using errcode = '42501';
    end if;
    if new.organization_id is not null and not exists (
         select 1 from public.organizations where id = new.organization_id and verification_status = 'verified') then
      raise exception 'verified_organization_required' using errcode = 'P0001';
    end if;
    if new.athlete_id is not null then
      -- Solo se etiqueta a quien se puede ver; el mismo error para un menor, un adulto oculto o un identificador inventado.
      if v_uid is not null and not public.can_view_athlete(new.athlete_id, 'profile') then
        raise exception 'athlete_not_accessible' using errcode = '42501';
      end if;
      -- v1: los menores no aparecen en publicaciones.
      if public.is_minor(new.athlete_id) then raise exception 'minors_not_taggable' using errcode = 'P0001'; end if;
      new.status := 'pending_consent';
    else
      new.status := 'published';
    end if;
    return new;
  end if;
  if public.is_admin() then return new; end if;
  if (new.organization_id, new.author_id, new.kind, new.title, new.body, new.source_url, new.athlete_id, new.created_at)
     is distinct from (old.organization_id, old.author_id, old.kind, old.title, old.body, old.source_url, old.athlete_id, old.created_at) then
    raise exception 'news_post_immutable' using errcode = '42501';
  end if;
  -- El atleta etiquetado da (o retira) su consentimiento; el autor puede ocultar su publicación.
  if v_uid = new.athlete_id and old.status = 'pending_consent' and new.status = 'published' then
    new.athlete_consented_at := now();
  elsif v_uid = new.athlete_id and new.status = 'hidden' then
    new.hidden_reason := 'Retirado por el atleta';
  elsif public.is_org_member(new.organization_id) and new.status = 'hidden' then
    new.hidden_reason := 'Retirado por la organización';
  else
    raise exception 'news_transition_not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$function$;

create or replace function public.record_passport_view(p_athlete uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_kind text := 'anonymous';
begin
  if v_uid = p_athlete then return; end if;
  if not public.can_view_athlete(p_athlete, 'profile') then return; end if;
  if v_uid is not null then
    v_kind := 'member';
    if public.has_family_link(p_athlete, 'view_profile') then
      v_kind := 'family';
    else
      select o.id, case o.type when 'university' then 'university' when 'college' then 'university'
                               when 'club' then 'club' when 'academy' then 'club'
                               when 'agency' then 'agent' when 'brand' then 'brand' end
        into v_org, v_kind
        from public.organization_members m join public.organizations o on o.id = m.organization_id
       where m.user_id = v_uid and o.verification_status = 'verified'
         -- Con un menor solo cuenta la organización que puede tratar con él (es la que le permite verlo).
         and (not public.is_minor(p_athlete) or public.org_may_act_on_minor(o.id, p_athlete))
       order by m.created_at limit 1;
      v_kind := coalesce(v_kind, 'member');
    end if;
  end if;
  insert into public.passport_views (athlete_id, viewer_id, viewer_org_id, viewer_kind)
  values (p_athlete, v_uid, v_org, v_kind)
  on conflict do nothing;
end;
$$;

create or replace function public.passport_view_stats(p_athlete uuid)
returns table (total_views bigint, unique_members bigint, university_views bigint, club_views bigint, organizations text[])
language sql stable security definer set search_path = public as $$
  select count(*),
         count(distinct v.viewer_id),
         count(*) filter (where v.viewer_kind = 'university'),
         count(*) filter (where v.viewer_kind = 'club'),
         coalesce(array_agg(distinct o.name) filter (where o.name is not null), '{}')
    from public.passport_views v
    -- Visitas antiguas: a un menor (y a su familia) no se le nombra una organización que no puede tratar con él.
    left join public.organizations o on o.id = v.viewer_org_id
         and (not public.is_minor(p_athlete) or public.org_may_act_on_minor(o.id, p_athlete))
   where v.athlete_id = p_athlete
     and (auth.uid() = p_athlete or public.has_family_link(p_athlete, 'view_profile') or public.is_admin());
$$;

create or replace function public.ncaa_contact_closed(p_org uuid, p_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.organizations o
    join public.athlete_profiles ap on ap.user_id = p_athlete
    where o.id = p_org
      and o.type in ('university', 'college')
      and public.ncaa_contact_opens_on(ap.graduation_year, coalesce(o.division, 'ncaa_d1'::public.division), ap.sport_id) > (now() at time zone 'Pacific/Honolulu')::date
  )
$$;

create or replace function public.guard_agency_contact_authority()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- A quien no es de la agencia no se le dice nada de la representación: lo rechazan guard_contact_request y la RLS.
  if auth.uid() is not null and not public.is_org_member(new.organization_id) then return new; end if;
  if not public.agency_may_message(new.organization_id, new.athlete_id) then
    raise exception 'representation_inactive' using errcode = '42501';
  end if;
  return new;
end;
$$;
