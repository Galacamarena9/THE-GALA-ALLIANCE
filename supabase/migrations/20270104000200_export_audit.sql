-- Slice 2 de la auditoría frente a la Spec v3 (H4): exportaciones auditadas y con el consentimiento del atleta.
--
-- log_export(): cada exportación (CSV o JSON) deja una fila inmutable en audit_logs con quién, qué, alcance,
-- número de filas y finalidad. Si es de una organización, también una fila 'export' en org_activity.
-- Las rutas llaman a log_export ANTES de entregar el archivo: si el registro falla, no hay archivo (fail closed).
-- shortlist_export_flags(): respeta passport_field_policies.allow_export (sin fila = no exportar) por atleta.

create or replace function public.log_export(p_kind text, p_rows int, p_org uuid default null, p_entity_id uuid default null,
  p_purpose text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id bigint;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('agency_cases', 'agency_portfolio', 'recruit_shortlist', 'saved_list', 'personal_data', 'waitlist') then
    raise exception 'invalid_export_kind' using errcode = '22023';
  end if;
  if p_rows is null or p_rows < 0 or p_rows > 100000 then raise exception 'invalid_export_rows' using errcode = '22023'; end if;
  if p_purpose is not null and char_length(p_purpose) > 200 then raise exception 'invalid_export_purpose' using errcode = '22023'; end if;

  -- Alcance: nadie registra (ni exporta) en nombre de una organización a la que no pertenece.
  if p_kind = 'recruit_shortlist' then
    if p_org is null or not public.org_can(p_org, 'export') then raise exception 'export_forbidden' using errcode = '42501'; end if;
  elsif p_kind = 'waitlist' then
    if not public.is_admin() or p_org is not null then raise exception 'export_forbidden' using errcode = '42501'; end if;
  elsif p_kind in ('agency_cases', 'agency_portfolio') then
    if p_org is not null and not public.is_org_member(p_org) then raise exception 'export_forbidden' using errcode = '42501'; end if;
  elsif p_org is not null then
    raise exception 'export_forbidden' using errcode = '42501';
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, organization_id, details, reason, classification)
  values (v_uid, 'data.export', p_kind, p_entity_id, p_org,
          jsonb_build_object('rows', p_rows, 'format', case when p_kind = 'personal_data' then 'json' else 'csv' end),
          coalesce(p_purpose, p_kind), 'sensitive')
  returning id into v_id;

  if p_org is not null then
    insert into public.org_activity (organization_id, actor_id, kind, detail)
    values (p_org, v_uid, 'export', jsonb_build_object('export', p_kind, 'rows', p_rows));
  end if;
  return v_id;
end;
$$;
revoke all on function public.log_export(text, int, uuid, uuid, text) from public, anon;
grant execute on function public.log_export(text, int, uuid, uuid, text) to authenticated;

-- Qué bloques del Passport permite exportar cada atleta de una shortlist. SECURITY INVOKER: la RLS de
-- org_shortlist_members decide qué listas ve quien pregunta; athlete_field_allows aplica visibilidad + allow_export.
create or replace function public.shortlist_export_flags(p_list uuid)
returns table (athlete_id uuid, allow_sport boolean, allow_physical boolean, allow_videos boolean)
language sql stable security invoker set search_path = public as $$
  select m.athlete_id,
         public.athlete_field_allows(m.athlete_id, 'sport', 'export'),
         public.athlete_field_allows(m.athlete_id, 'physical', 'export'),
         public.athlete_field_allows(m.athlete_id, 'videos', 'export')
    from public.org_shortlist_members m
   where m.shortlist_id = p_list;
$$;
revoke all on function public.shortlist_export_flags(uuid) from public, anon;
grant execute on function public.shortlist_export_flags(uuid) to authenticated;
