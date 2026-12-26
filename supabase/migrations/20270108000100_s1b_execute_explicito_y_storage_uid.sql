-- Permisos explícitos de ejecución en 8 funciones y políticas de storage evaluadas una sola vez por consulta.
-- No cambia lo que puede hacer un usuario con sesión.

-- D1 · EXECUTE explícito en lugar del que da Postgres por defecto.
-- 1) EXECUTE explícito para authenticated y service_role: las políticas RLS de authenticated las usan.
--    anon conserva el suyo solo donde ya lo tenía explícito (flag_enabled y opportunity_is_public, que usa
--    la política opps_select de anon). Las demás llamadas vienen de funciones SECURITY DEFINER, que corren
--    como su dueño y no dependen de este permiso.
grant execute on function
  public.can_edit_shortlist(uuid),
  public.can_see_shortlist(uuid),
  public.org_can(uuid, text, uuid),
  public.org_has_document_grant(uuid),
  public.program_in_org(uuid, uuid),
  public.team_in_org(uuid, uuid, uuid),
  public.flag_enabled(text),
  public.opportunity_is_public(uuid)
  to authenticated, service_role;

-- 2) Se retira PUBLIC.
revoke execute on function
  public.can_edit_shortlist(uuid),
  public.can_see_shortlist(uuid),
  public.org_can(uuid, text, uuid),
  public.org_has_document_grant(uuid),
  public.program_in_org(uuid, uuid),
  public.team_in_org(uuid, uuid, uuid),
  public.flag_enabled(text),
  public.opportunity_is_public(uuid)
  from public;

-- Las funciones nuevas siguen naciendo con EXECUTE para PUBLIC, como en Postgres: lo fija a propósito la prueba MP-1
-- de supabase/tests/rls.test.mjs, y cambiarlo es una decisión de diseño del equipo. Mientras tanto, la prueba S2-09
-- falla si una función SECURITY DEFINER nueva queda abierta a PUBLIC: hay que retirárselo al crearla.

-- D2 · 9 políticas de storage.objects usaban auth.uid() sin envolver: se evaluaba una vez por fila.
-- Misma reescritura que 20261116000200_advisor_hardening hizo en public; no cambia qué filas se ven.
do $$
declare r record; v_using text; v_check text; v_sql text;
begin
  for r in
    select schemaname, tablename, policyname, qual, with_check
      from pg_policies
     where schemaname in ('public', 'storage')
       and (coalesce(qual, '') ~ '(?<!SELECT )auth\.(uid|jwt)\(\)' or coalesce(with_check, '') ~ '(?<!SELECT )auth\.(uid|jwt)\(\)')
  loop
    v_using := regexp_replace(r.qual, '(?<!SELECT )auth\.(uid|jwt)\(\)', '(select auth.\1())', 'g');
    v_check := regexp_replace(r.with_check, '(?<!SELECT )auth\.(uid|jwt)\(\)', '(select auth.\1())', 'g');
    v_sql := format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
    if v_using is not null then v_sql := v_sql || format(' using (%s)', v_using); end if;
    if v_check is not null then v_sql := v_sql || format(' with check (%s)', v_check); end if;
    execute v_sql;
  end loop;
end $$;
