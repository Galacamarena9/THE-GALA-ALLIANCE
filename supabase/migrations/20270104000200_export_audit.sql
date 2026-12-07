-- Slice 2 de la auditoría frente a la Spec v3 (H4): exportaciones auditadas y con el consentimiento del atleta.
--
-- log_export(): cada exportación (CSV o JSON) deja una fila inmutable en audit_logs con quién, qué, alcance,
-- número de filas y finalidad. Si es de una organización, también una fila 'export' en org_activity.
-- Las rutas llaman a log_export ANTES de entregar el archivo: si el registro falla, no hay archivo (fail closed).
-- Alcance: lo audita la ruta de la aplicación; leer los mismos datos por la API con la RLS no pasa por aquí.
-- athlete_export_flags(): respeta passport_field_policies.allow_export (sin fila = no exportar) por atleta.

create index if not exists audit_logs_export_actor_idx on public.audit_logs (actor_id, created_at desc) where action = 'data.export';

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
    if p_entity_id is null or not exists (select 1 from public.org_shortlists where id = p_entity_id and organization_id = p_org) then
      raise exception 'export_scope_mismatch' using errcode = '22023';
    end if;
  elsif p_kind = 'waitlist' then
    if not public.is_admin() or p_org is not null then raise exception 'export_forbidden' using errcode = '42501'; end if;
  elsif p_kind in ('agency_cases', 'agency_portfolio') then
    if p_org is not null and not public.is_org_member(p_org) then raise exception 'export_forbidden' using errcode = '42501'; end if;
  elsif p_org is not null then
    raise exception 'export_forbidden' using errcode = '42501';
  end if;

  -- Freno al ruido: como mucho 120 exportaciones por persona y hora.
  if (select count(*) from public.audit_logs
       where actor_id = v_uid and action = 'data.export' and created_at > now() - interval '1 hour') >= 120 then
    raise exception 'export_rate_limited' using errcode = '54000';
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

-- Qué bloques del Passport permite exportar cada atleta. SECURITY INVOKER; athlete_field_allows aplica la
-- visibilidad del bloque para quien pregunta + allow_export (sin preferencia guardada = no).
create or replace function public.athlete_export_flags(p_athletes uuid[])
returns table (athlete_id uuid, allow_physical boolean, allow_videos boolean)
language sql stable security invoker set search_path = public as $$
  select a.id,
         public.athlete_field_allows(a.id, 'physical', 'export'),
         public.athlete_field_allows(a.id, 'videos', 'export')
    from unnest(p_athletes[1:2000]) as a(id);
$$;
revoke all on function public.athlete_export_flags(uuid[]) from public, anon;
grant execute on function public.athlete_export_flags(uuid[]) to authenticated;
