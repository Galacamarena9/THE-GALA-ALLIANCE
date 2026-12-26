-- =============================================================================================================
-- Menores · Showcase Day y mensajes: los dos huecos que quedaban abiertos (decisión de Gala, 26-12-2026).
--
-- 1. Showcase Day: un menor podía inscribirse solo. Ahora lo inscribe su madre, padre o tutor verificado y activo.
--    El menor puede retirarse cuando quiera (sen_delete no cambia). Un atleta adulto sigue igual.
-- 2. Mensajes: por la organización solo escribe quien podría iniciar ese contacto hoy. cmsg_insert pedía únicamente
--    ser miembro, así que en una conversación ya aceptada podían escribir una organización suspendida o alguien con
--    un rol sin permiso de contacto (viewer, staff, admissions, compliance, analyst). org_may_message exige:
--      - permiso 'contact' en una organización activa y verificada (org_can);
--      - la autoridad de la agencia, si lo es (agency_may_message, sin cambios);
--      - con un menor, una organización que pueda tratar con él (org_may_act_on_minor, la regla de 20270107000300).
--    El atleta y el tutor activo de un menor escriben igual que antes. Leer la conversación tampoco cambia.
--    Quien es miembro de la organización y además consta como familiar (family_may_message):
--      - tutor verificado de un menor: escribe siempre. Si no, bastaría con que la organización lo añadiera como
--        miembro (no hace falta su permiso) para dejarlo sin voz en la conversación de su hijo;
--      - familiar sin verificar: solo con la regla de la organización. Si no, alguien de una organización suspendida
--        podía hacerse «familiar» y seguir escribiendo.
--
-- Qué revelan: a quien no es familia, showcase_can_enter responde siempre 'false' (menor, adulto o identificador
-- inventado). A quien no tiene permiso de contacto en esa organización, org_may_message responde siempre 'false', y a
-- quien no es familia activa del atleta, family_may_message también.
--
-- ROLLBACK (antes que el de 20270107000300, que borra org_may_act_on_minor): sen_insert de 20261116000600; cmsg_insert de 20261227000200;
--   drop function public.showcase_can_enter(uuid), public.org_may_message(uuid), public.family_may_message(uuid).
-- =============================================================================================================

create or replace function public.showcase_can_enter(p_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.is_minor(p_athlete) then public.is_guardian_of(p_athlete) and public.is_active_guardian(p_athlete)
    else coalesce(p_athlete = auth.uid(), false) or public.is_guardian_of(p_athlete)
  end;
$$;
revoke all on function public.showcase_can_enter(uuid) from public, anon;
grant execute on function public.showcase_can_enter(uuid) to authenticated;

drop policy if exists sen_insert on public.showcase_entries;
create policy sen_insert on public.showcase_entries for insert to authenticated with check (
  public.showcase_can_enter(athlete_id)
  and exists (select 1 from public.showcase_events e where e.id = event_id and e.ends_at > now())
);

create or replace function public.org_may_message(p_request uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.contact_requests r
     where r.id = p_request
       and public.org_can(r.organization_id, 'contact')
       and public.agency_may_message(r.organization_id, r.athlete_id)
       and (not public.is_minor(r.athlete_id) or public.org_may_act_on_minor(r.organization_id, r.athlete_id))
  );
$$;
revoke all on function public.org_may_message(uuid) from public, anon;
grant execute on function public.org_may_message(uuid) to authenticated;

create or replace function public.family_may_message(p_request uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.contact_requests r
     where r.id = p_request
       and r.is_minor_at_request
       and public.is_active_guardian(r.athlete_id)
       and (not public.is_org_member(r.organization_id)
            or (public.is_minor(r.athlete_id) and public.is_guardian_of(r.athlete_id)))
  );
$$;
revoke all on function public.family_may_message(uuid) from public, anon;
grant execute on function public.family_may_message(uuid) to authenticated;

-- Misma policy que 20261227000200; la rama de la organización pasa de agency_may_message a org_may_message y la del
-- tutor, de is_active_guardian a family_may_message.
drop policy if exists cmsg_insert on public.contact_messages;
create policy cmsg_insert on public.contact_messages for insert to authenticated with check (
  public.is_contact_participant(request_id)
  and not public.contact_thread_frozen(request_id)
  and not exists (
    select 1 from public.contact_requests r
     where r.id = request_id
       and ((r.athlete_id <> (select auth.uid()) and public.has_block_with(r.athlete_id))
            or (r.requested_by <> (select auth.uid()) and public.has_block_with(r.requested_by)))
  )
  and exists (
    select 1 from public.contact_requests r
     where r.id = request_id
       and (r.athlete_id = (select auth.uid())
            or public.family_may_message(r.id)
            or public.org_may_message(r.id))
  )
);
