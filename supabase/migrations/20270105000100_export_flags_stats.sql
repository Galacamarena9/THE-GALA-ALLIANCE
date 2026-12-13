-- =============================================================================
-- H4 · athlete_export_flags también devuelve el permiso de exportar el bloque «stats».
--
-- El CSV de «Mis atletas» dice si un atleta tiene estadísticas validadas. Ese dato es del bloque «stats»
-- del Passport, que tiene su propio allow_export en passport_field_policies (sin preferencia = no).
-- Solo añade una columna al resultado; los permisos y la lógica de las otras dos no cambian.
-- Cambiar las columnas de salida obliga a borrar y crear la función (no hay datos implicados).
-- =============================================================================

drop function if exists public.athlete_export_flags(uuid[]);

create function public.athlete_export_flags(p_athletes uuid[])
returns table (athlete_id uuid, allow_physical boolean, allow_videos boolean, allow_stats boolean)
language sql stable security invoker set search_path = public as $$
  select a.id,
         public.athlete_field_allows(a.id, 'physical', 'export'),
         public.athlete_field_allows(a.id, 'videos', 'export'),
         public.athlete_field_allows(a.id, 'stats', 'export')
    from unnest(p_athletes[1:2000]) as a(id);
$$;

revoke all on function public.athlete_export_flags(uuid[]) from public, anon;
grant execute on function public.athlete_export_flags(uuid[]) to authenticated;
