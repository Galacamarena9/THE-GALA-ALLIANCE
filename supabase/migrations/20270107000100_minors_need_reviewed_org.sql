-- =============================================================================================================
-- Plan «producto estrella» (dic-2026) · Menores: solo organizaciones revisadas por una persona.
--
-- Hasta ahora una organización se verificaba sola si el dominio del correo confirmado de quien la creaba coincidía
-- con la web que esa misma persona declaraba (auto_verify_organization + org_domain_matches). Con eso, quien la creó
-- (admin, con la capacidad 'discover') ya veía perfiles de menores con familia vinculada (can_view_athlete →
-- is_verified_recruiter) y podía pedirles contacto. Bastaba un dominio propio o un correo gratuito que no estuviera
-- en la lista de 21 proveedores (faltaban casi todos los europeos: web.de, libero.it, orange.fr…).
--
-- Ahora:
--   1. «Revisada por una persona» = verificada y con verified_by. Todo paso a 'verified' lo sobrescribe
--      (guard_org_verification): la verificación automática lo deja vacío y la de un admin pone su id. Un no-admin no
--      puede cambiarlo después (el guardián lo restaura) ni llegar a 'verified' con un valor propio.
--   2. Ver el perfil de un menor (can_view_athlete) y pedirle contacto (contact_requests) exige, a universidades,
--      colleges, clubes y academias, una organización revisada. Las agencias no cambian: solo escriben a menores que
--      representan con aprobación de la familia (guard_agency_contact_authority). Para adultos no cambia nada.
--   3. admin_confirm_org_review(): el admin confirma a mano una organización que se verificó sola.
--   4. La lista de correos gratuitos añade los proveedores europeos más comunes. Es una mitigación: el control que
--      protege a los menores es el punto 2, no la lista.
--
-- Si se borra la cuenta del admin que revisó, verified_by queda vacío (FK on delete set null) y la organización vuelve
-- a necesitar revisión para menores: falla hacia el lado seguro.
-- =============================================================================================================

-- 1. Reclutador de una organización revisada por una persona ----------------------------------------------------
create or replace function public.is_reviewed_recruiter()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
      join public.organizations o on o.id = m.organization_id
     where m.user_id = auth.uid()
       and o.verification_status = 'verified'
       and o.verified_by is not null
       and o.org_status = 'active'
       and o.type in ('university', 'college', 'club', 'academy')
       and 'discover' = any (public.org_role_caps(m.member_role::text))
  );
$$;
revoke all on function public.is_reviewed_recruiter() from public, anon;
grant execute on function public.is_reviewed_recruiter() to authenticated;

-- 2a. Ver a un menor exige organización revisada (el resto de can_view_athlete no cambia) --------------------------
create or replace function public.can_view_athlete(p_athlete uuid, p_block text default 'profile'::text)
returns boolean language plpgsql stable security definer set search_path to 'public' as $function$
declare
  v_vis public.visibility_level;
  v_minor boolean;
  v_uid uuid := auth.uid();
begin
  if v_uid is not null and v_uid = p_athlete then return true; end if;
  if public.is_admin() then return true; end if;
  if public.has_family_link(p_athlete, case p_block when 'academics' then 'view_academics' else 'view_profile' end) then
    return true;
  end if;
  if v_uid is not null and public.is_blocked_by_athlete(p_athlete) then return false; end if;
  if v_uid is not null and public.is_blocked_by_user(p_athlete) then return false; end if;
  -- 12B: el agente asignado con passport.view ve el Passport aunque sea privado (lo eligió el atleta).
  -- Académico no: no hay permiso de agente para ello.
  if p_block <> 'academics' and public.agent_can(p_athlete, 'passport.view') then return true; end if;

  select case p_block
           when 'academics' then academics_visibility
           when 'stats' then stats_visibility
           when 'sport' then sport_visibility
           when 'videos' then videos_visibility
           when 'goals' then goals_visibility
           else profile_visibility
         end
    into v_vis
    from public.athlete_profiles where user_id = p_athlete;

  if v_vis is null or v_vis = 'private' then return false; end if;
  if p_block <> 'profile' and not public.can_view_athlete(p_athlete, 'profile') then
    return false;
  end if;
  if public.has_connection_with_athlete(p_athlete) then return true; end if;

  v_minor := public.is_minor(p_athlete);
  if v_minor then
    -- Menor: solo organizaciones revisadas por una persona (no basta el dominio del correo) y solo si tiene
    -- un tutor adulto activo vinculado.
    return v_uid is not null and v_vis in ('public', 'members', 'verified_orgs') and public.is_reviewed_recruiter()
       and public.minor_has_active_family(p_athlete);
  end if;

  return case v_vis
           when 'public' then true
           when 'members' then v_uid is not null
           when 'verified_orgs' then v_uid is not null and public.is_verified_recruiter()
           else false
         end;
end;
$function$;
grant execute on function public.can_view_athlete(uuid, text) to anon;
grant execute on function public.can_view_athlete(uuid, text) to authenticated;

-- 2b. Pedir contacto a un menor exige organización revisada -----------------------------------------------------
-- Disparador aparte, después de guard_contact_request (orden alfabético): una organización sin verificar sigue
-- recibiendo 'verified_organization_required'; solo la verificada por dominio recibe este error. Solo para los tipos
-- que descubren talento (los mismos que is_reviewed_recruiter): las agencias ya dependen de la representación.
create or replace function public.guard_contact_request_reviewed_org()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_minor(new.athlete_id) and not exists (
       select 1 from public.organizations o
        where o.id = new.organization_id
          and (o.type not in ('university', 'college', 'club', 'academy')
               or (o.verification_status = 'verified' and o.verified_by is not null))) then
    raise exception 'reviewed_organization_required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_contact_request_reviewed_org() from public, anon, authenticated;
drop trigger if exists guard_contact_request_reviewed_org on public.contact_requests;
create trigger guard_contact_request_reviewed_org before insert on public.contact_requests
  for each row execute function public.guard_contact_request_reviewed_org();

-- 3. El admin confirma a mano una organización verificada por dominio -------------------------------------------
create or replace function public.admin_confirm_org_review(p_org uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  update public.organizations set verified_by = auth.uid(), verified_at = now()
   where id = p_org and verification_status = 'verified' and verified_by is null;
  if not found then raise exception 'not_pending_review' using errcode = 'P0002'; end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'organization.human_reviewed', 'organizations', p_org, jsonb_build_object('previous', 'email_domain'));
end;
$$;
revoke all on function public.admin_confirm_org_review(uuid) from public, anon;
grant execute on function public.admin_confirm_org_review(uuid) to authenticated;

-- 4. Correos gratuitos: los proveedores europeos más comunes ----------------------------------------------------
create or replace function public.free_email_domain(p_domain text)
returns boolean language sql immutable set search_path = public as $$
  select lower(p_domain) = any (array[
    'gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.es', 'hotmail.fr', 'hotmail.it', 'hotmail.de', 'hotmail.co.uk',
    'outlook.com', 'outlook.es', 'outlook.fr', 'outlook.de', 'outlook.it', 'live.com', 'live.fr', 'live.it', 'live.de',
    'live.co.uk', 'live.nl', 'msn.com', 'yahoo.com', 'yahoo.es', 'yahoo.fr', 'yahoo.it', 'yahoo.de', 'yahoo.co.uk',
    'ymail.com', 'rocketmail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com',
    'protonmail.ch', 'pm.me', 'tutanota.com', 'tuta.io', 'gmx.com', 'gmx.es', 'gmx.de', 'gmx.net', 'gmx.at', 'gmx.ch',
    'gmx.fr', 'web.de', 't-online.de', 'freenet.de', 'mail.com', 'zoho.com', 'yandex.com', 'yandex.ru', 'mail.ru',
    'telefonica.net', 'terra.es', 'libero.it', 'virgilio.it', 'tiscali.it', 'alice.it', 'orange.fr', 'wanadoo.fr',
    'free.fr', 'laposte.net', 'sfr.fr', 'sapo.pt', 'btinternet.com', 'sky.com', 'virginmedia.com', 'seznam.cz',
    'wp.pl', 'o2.pl', 'onet.pl', 'interia.pl', 'fastmail.com', 'mailbox.org', 'posteo.de', 'bluewin.ch', 'telenet.be',
    'skynet.be', 'ziggo.nl']);
$$;

/* ROLLBACK:
   - can_view_athlete: volver a la definición de 20261223000100 (is_verified_recruiter en la rama de menores).
   - drop trigger guard_contact_request_reviewed_org on public.contact_requests;
     drop function public.guard_contact_request_reviewed_org(); drop function public.admin_confirm_org_review(uuid);
     drop function public.is_reviewed_recruiter();
   - free_email_domain: volver a la lista de 20261113000800. */
