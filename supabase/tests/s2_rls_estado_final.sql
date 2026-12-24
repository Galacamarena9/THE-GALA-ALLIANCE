-- S2 · THE-GALA-ALLIANCE · comprobaciones del estado FINAL de la RLS y los privilegios, tras aplicar todas las migraciones.
-- Generado por scripts/s2_rls/gen_s2_tests.py a partir de una plantilla común; las listas de abajo son las que
-- declaró S1 (informe 2026-12-18_S1_supabase_rls.md y su verificación independiente) o lo medido hoy, y se dice cuál.
-- Convención: cualquier discrepancia hace «raise exception 'FALLO …'» y aborta la sesión (psql ON_ERROR_STOP).
-- Las expectativas DOCUMENTADAS (hallazgos conocidos de S1) miden el número actual y pasan hoy; para volverlas
-- estrictas tras corregir el hallazgo, ejecuta con  PGOPTIONS="-c s2.strict=on".
-- Solo ASCII a propósito: no depende de la codificación del cliente.

\set ON_ERROR_STOP on

-- S2-01 · RLS activada en TODAS las tablas de public, y el recuento coincide con S1 --------------------------------
do $s2$
declare n int; faltan text;
begin
  select count(*), string_agg(c.relname, ', ' order by c.relname) filter (where not c.relrowsecurity)
    into n, faltan
    from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
   where ns.nspname = 'public' and c.relkind in ('r','p');
  if faltan is not null then raise exception 'FALLO S2-01: tablas de public sin RLS: %', faltan; end if;
  if n <> 175 then raise exception 'FALLO S2-01: hay % tablas en public y S1 contaba 175', n; end if;
  raise notice 'OK S2-01: RLS activada en las % tablas de public', n;
end $s2$;

-- S2-02 · ninguna política da INSERT/UPDATE/DELETE/ALL a anon o public (UNA excepcion documentada: INSERT anonimo en cookie_consent_logs, que S1 no listo (con CHECK user_id is null OR propio)) ----------------------
do $s2$
declare esperado text[] := array['public.cookie_consent_logs.cookies_insert.INSERT']::text[]; real text[];
begin
  select coalesce(array_agg(schemaname||'.'||tablename||'.'||policyname||'.'||cmd order by schemaname, tablename, policyname), '{}')
    into real
    from pg_policies
   where roles && array['anon','public']::name[] and cmd <> 'SELECT';
  if real <> esperado then
    raise exception 'FALLO S2-02: politicas de escritura para anon/public = % ; esperadas = %', real, esperado;
  end if;
  raise notice 'OK S2-02: politicas de escritura para anon/public: % (esperadas: %)', cardinality(real), cardinality(esperado);
end $s2$;

-- S2-03 · las políticas SELECT de anon/public con USING true son EXACTAMENTE el catálogo que listó S1 ---------------
do $s2$
declare esperado text[] := array['age_categories', 'feature_flags', 'institution_programs', 'institutions', 'showcase_events', 'sport_positions', 'sport_stat_definitions', 'sports', 'sports_seasons', 'territory_regions']::text[]; real text[];
begin
  select coalesce(array_agg(distinct tablename order by tablename), '{}') into real
    from pg_policies
   where schemaname = 'public' and cmd = 'SELECT' and roles && array['anon','public']::name[] and qual = 'true';
  if real <> esperado then
    raise exception 'FALLO S2-03: tablas con SELECT abierto (true) para anon/public = % ; catalogo S1 = %', real, esperado;
  end if;
  raise notice 'OK S2-03: SELECT abierto a anon/public solo en el catalogo S1 (% tablas)', cardinality(real);
end $s2$;

-- S2-04 · OBSERVACION (no estaba en la lista de S1): otras políticas SELECT visibles a anon/public, con condición ----
-- Son lecturas condicionadas (publicada, activa, can_view_*...). Se fijan para que un cambio no pase inadvertido.
do $s2$
declare esperado text[] := array['academy_program_details', 'athlete_achievements', 'athlete_career', 'athlete_languages', 'athlete_links', 'athlete_profiles', 'athlete_statistics', 'athlete_updates', 'athlete_videos', 'club_recommendations', 'news_posts', 'opportunities', 'opportunity_cost_components', 'opportunity_questions', 'opportunity_required_materials', 'opportunity_requirements', 'organizations', 'plan_catalog', 'profiles', 'trial_details']::text[]; real text[];
begin
  select coalesce(array_agg(distinct tablename order by tablename), '{}') into real
    from pg_policies
   where schemaname = 'public' and cmd = 'SELECT' and roles && array['anon','public']::name[] and qual <> 'true';
  if real <> esperado then
    raise exception 'FALLO S2-04: tablas con SELECT condicionado visible a anon/public = % ; documentadas = %', real, esperado;
  end if;
  raise notice 'OK S2-04: lecturas condicionadas para anon/public documentadas (% tablas)', cardinality(real);
end $s2$;

-- S2-05 · tablas solo para la service role: RLS activada y NINGUNA política (lista de S1) ---------------------------
do $s2$
declare esperado text[] := array['outreach_suppressions', 'passport_views', 'rate_limit_events', 'stripe_events', 'waitlist_attempts', 'waitlist_tokens']::text[]; real text[];
begin
  select coalesce(array_agg(c.relname::text order by c.relname), '{}') into real
    from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
   where ns.nspname = 'public' and c.relkind in ('r','p') and c.relrowsecurity
     and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname);
  if real <> esperado then
    raise exception 'FALLO S2-05: tablas con RLS y sin politicas = % ; S1 = %', real, esperado;
  end if;
  raise notice 'OK S2-05: tablas solo-servicio exactamente las de S1 (% tablas)', cardinality(real);
end $s2$;

-- S2-06 · TODA función SECURITY DEFINER fija search_path; y el recuento medido queda fijado ------------------------
do $s2$
declare sin text; n int;
begin
  select count(*), string_agg(ns.nspname||'.'||p.proname, ', ' order by ns.nspname, p.proname)
                   filter (where not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'))
    into n, sin
    from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where p.prosecdef and ns.nspname not in ('pg_catalog','information_schema');
  if sin is not null then raise exception 'FALLO S2-06: SECURITY DEFINER sin search_path: %', sin; end if;
  if n <> 383 then
    raise exception 'FALLO S2-06: hay % funciones SECURITY DEFINER y se esperaban 383 (377 hasta 20270106000200 y 6 más en 20270107000100 a 000500)', n;
  end if;
  raise notice 'OK S2-06: las % funciones SECURITY DEFINER fijan search_path', n;
end $s2$;

-- S2-07 · recuento de políticas ----------------------------------------------------------------------------------
do $s2$
declare npub int; nsto int;
begin
  select count(*) filter (where schemaname = 'public'), count(*) filter (where schemaname = 'storage') into npub, nsto from pg_policies;
  if npub <> 372 or nsto <> 11 then
    raise exception 'FALLO S2-07: politicas public=% (esperadas 372) storage=% (esperadas 11)', npub, nsto;
  end if;
  raise notice 'OK S2-07: % politicas en public y % en storage.objects', npub, nsto;
end $s2$;

-- S2-08 · vistas de public con security_invoker ------------------------------------------------------------------
do $s2$
declare esperado text[] := array['admin_representation_conflicts', 'agency_roster', 'athlete_directory']::text[]; real text[]; sin text;
begin
  select coalesce(array_agg(c.relname::text order by c.relname), '{}'),
         string_agg(c.relname, ', ') filter (where not coalesce(c.reloptions, '{}') @> array['security_invoker=true'])
    into real, sin
    from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
   where ns.nspname = 'public' and c.relkind in ('v','m');
  if real <> esperado then raise exception 'FALLO S2-08: vistas en public = % ; esperadas = %', real, esperado; end if;
  if sin is not null then raise exception 'FALLO S2-08: vistas sin security_invoker: %', sin; end if;
  raise notice 'OK S2-08: % vistas, todas con security_invoker', cardinality(real);
end $s2$;

-- S2-09 · ninguna función SECURITY DEFINER conserva EXECUTE para PUBLIC ------------------------------------------------------------------------------
do $s2$
declare esperado text[] := array[]::text[]; real text[];
        strict boolean := coalesce(nullif(current_setting('s2.strict', true), ''), 'off') = 'on';
begin
  select coalesce(array_agg(ns.nspname||'.'||p.proname order by ns.nspname, p.proname), '{}') into real
    from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where p.prosecdef and ns.nspname not in ('pg_catalog','information_schema') and has_function_privilege('public', p.oid, 'execute');
  if strict and cardinality(real) > 0 then
    raise exception 'FALLO S2-09 (estricto): % funciones SECURITY DEFINER conservan EXECUTE para PUBLIC: %', cardinality(real), real;
  end if;
  if real <> esperado then
    raise exception 'FALLO S2-09: SECURITY DEFINER con EXECUTE para PUBLIC = % ; documentadas = % (si bajan, el hallazgo se corrigio: activa s2.strict y vacia la lista)', real, esperado;
  end if;
  raise notice 'OK S2-09 (DOCUMENTADO): % funciones SECURITY DEFINER con EXECUTE para PUBLIC: %', cardinality(real), real;
end $s2$;

-- S2-10 · DOCUMENTADO rendimiento: políticas de public con auth.uid() sin envolver en (select ...) -----------------
do $s2$
declare esperado int := 0; n int;
        strict boolean := coalesce(nullif(current_setting('s2.strict', true), ''), 'off') = 'on';
begin
  select count(*) into n from pg_policies
   where schemaname = 'public'
     and (select count(*) from regexp_matches(coalesce(qual, '')||' '||coalesce(with_check, ''), 'auth\.uid\(\)', 'g'))
       > (select count(*) from regexp_matches(coalesce(qual, '')||' '||coalesce(with_check, ''), '\( ?SELECT auth\.uid\(\)', 'gi'));
  if strict and n > 0 then raise exception 'FALLO S2-10 (estricto): % politicas de public con auth.uid() sin envolver', n; end if;
  if n <> esperado then
    raise exception 'FALLO S2-10: % politicas de public con auth.uid() sin envolver; documentadas = % (si bajan, el hallazgo se corrigio: activa s2.strict)', n, esperado;
  end if;
  raise notice 'OK S2-10 (DOCUMENTADO, solo rendimiento): % politicas de public con auth.uid() sin envolver', n;
end $s2$;

-- S2-11 · CORREGIDO en S1b (erratum D2 de S1): ninguna política de storage.objects con auth.uid() sin envolver (antes 9) ------------------------------------------
do $s2$
declare esperado int := 0; n int;
        strict boolean := coalesce(nullif(current_setting('s2.strict', true), ''), 'off') = 'on';
begin
  select count(*) into n from pg_policies
   where schemaname = 'storage'
     and (select count(*) from regexp_matches(coalesce(qual, '')||' '||coalesce(with_check, ''), 'auth\.uid\(\)', 'g'))
       > (select count(*) from regexp_matches(coalesce(qual, '')||' '||coalesce(with_check, ''), '\( ?SELECT auth\.uid\(\)', 'gi'));
  if strict and n > 0 then raise exception 'FALLO S2-11 (estricto): % politicas de storage con auth.uid() sin envolver', n; end if;
  if n <> esperado then
    raise exception 'FALLO S2-11: % politicas de storage con auth.uid() sin envolver; documentadas = %', n, esperado;
  end if;
  raise notice 'OK S2-11 (DOCUMENTADO, solo rendimiento): % politicas de storage con auth.uid() sin envolver', n;
end $s2$;

-- S2-12 · conducta: anon NO puede insertar en ninguna tabla de public (salvo las documentadas en S2-02) -----------
-- Se intenta INSERT ... DEFAULT VALUES como anon dentro de un subbloque. Un error 42501 (permiso o RLS) prueba el cierre;
-- otro error (trigger, NOT NULL) no es concluyente y se cuenta aparte; si el INSERT TIENE EXITO, es un FALLO.
do $s2$
declare t record; cerradas int := 0; no_concluyentes int := 0; excepciones int := 0; abiertas text := '';
        permitidas text[] := array['cookie_consent_logs']::text[];
begin
  for t in select c.relname from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
            where ns.nspname = 'public' and c.relkind = 'r' order by 1 loop
    if t.relname = any (permitidas) then excepciones := excepciones + 1; continue; end if;
    begin
      execute 'set local role anon';
      execute format('insert into public.%I default values', t.relname);
      execute 'reset role';
      abiertas := abiertas || t.relname || ' ';
      raise exception 's2_rollback_insert';           -- deshace el INSERT que prosperó
    exception
      when insufficient_privilege then cerradas := cerradas + 1; execute 'reset role';
      when others then
        if sqlerrm = 's2_rollback_insert' then null; else no_concluyentes := no_concluyentes + 1; end if;
        execute 'reset role';
    end;
  end loop;
  if abiertas <> '' then raise exception 'FALLO S2-12: anon pudo insertar en: %', abiertas; end if;
  raise notice 'OK S2-12: anon no inserta en ninguna tabla de public (cerradas 42501: %, no concluyentes: %, excepciones documentadas: %)',
    cerradas, no_concluyentes, excepciones;
end $s2$;

-- S2-13 · OBSERVACION (informativa, no falla): privilegios de tabla de anon y EXECUTE de SECURITY DEFINER ------------
do $s2$
declare w int; r int; fa int; fu int;
begin
  select count(*) filter (where privilege_type in ('INSERT','UPDATE','DELETE')), count(*) filter (where privilege_type = 'SELECT')
    into w, r from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon';
  select count(*) filter (where has_function_privilege('anon', p.oid, 'execute')),
         count(*) filter (where has_function_privilege('authenticated', p.oid, 'execute'))
    into fa, fu from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where p.prosecdef and ns.nspname not in ('pg_catalog','information_schema');
  raise notice 'OBSERVACION S2-13: anon tiene % privilegios de escritura y % de lectura sobre tablas de public (la RLS es la barrera); SECURITY DEFINER ejecutables: anon=%, authenticated=%', w, r, fa, fu;
end $s2$;

-- S2-14 · TGA · los 3 buckets de Storage existen y NO son públicos (S1 §6) -----------------------------------------
do $s2$
declare n int; publicos text;
begin
  select count(*), string_agg(id, ', ') filter (where public) into n, publicos
    from storage.buckets where id in ('athlete-documents', 'athlete-photos', 'verification-evidence');
  if n <> 3 then raise exception 'FALLO S2-14: se esperaban 3 buckets y hay %', n; end if;
  if publicos is not null then raise exception 'FALLO S2-14: buckets publicos: %', publicos; end if;
  raise notice 'OK S2-14: los 3 buckets existen y son privados';
end $s2$;

-- S2-15 · TGA · OMITIDO pg_cron: no hay programación en el Postgres local --------------------------------------------
do $s2$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice 'S2-15: pg_cron presente (no esperado en local)';
  else
    raise notice 'OMITIDO S2-15: pg_cron no esta disponible en el PG19 local; las migraciones de TGA se saltan cron.schedule por si mismas';
  end if;
end $s2$;

-- S2-16 · TGA · S1b: authenticated conserva las 8 funciones de D1 y anon solo las 2 que tiene concedidas ---------------
do $s2$
declare f text; sin_auth text[] := '{}'; anon_mal text[] := '{}';
begin
  foreach f in array array['public.can_edit_shortlist(uuid)', 'public.can_see_shortlist(uuid)', 'public.org_can(uuid, text, uuid)', 'public.org_has_document_grant(uuid)', 'public.program_in_org(uuid, uuid)', 'public.team_in_org(uuid, uuid, uuid)', 'public.flag_enabled(text)', 'public.opportunity_is_public(uuid)']::text[] loop
    if not has_function_privilege('authenticated', f, 'execute') then sin_auth := sin_auth || f; end if;
    if has_function_privilege('anon', f, 'execute') <> (f in ('public.flag_enabled(text)', 'public.opportunity_is_public(uuid)')) then
      anon_mal := anon_mal || f;
    end if;
  end loop;
  if cardinality(sin_auth) > 0 then raise exception 'FALLO S2-16: authenticated perdio EXECUTE en %', sin_auth; end if;
  if cardinality(anon_mal) > 0 then raise exception 'FALLO S2-16: EXECUTE de anon distinto del esperado en %', anon_mal; end if;
  raise notice 'OK S2-16: authenticated conserva las 8 funciones y anon solo flag_enabled y opportunity_is_public';
end $s2$;
