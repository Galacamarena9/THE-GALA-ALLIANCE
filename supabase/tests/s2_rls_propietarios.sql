-- S2 · THE-GALA-ALLIANCE · comprobaciones de propietario con roles reales (set local role + request.jwt.claim.sub / claims).
-- Siembra dos usuarios (A y B) como superusuario y comprueba que cada uno solo ve y toca lo suyo, y que anon no ve nada.
-- Solo ASCII a propósito. Cualquier discrepancia hace «raise exception 'FALLO …'».
\set ON_ERROR_STOP on

create schema s2_test;
create function s2_test.como_usuario(u uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $f$;
create function s2_test.como_anon() returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
end $f$;

-- Siembra (como superusuario): A y B (el trigger on_auth_user_created crea sus profiles) y una busqueda guardada cada uno
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@s2.test'), ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@s2.test');
-- Los triggers de guarda (p. ej. rol de recruiter) no son el objeto de esta prueba: se saltan solo en la siembra
set session_replication_role = replica;
insert into public.saved_searches (owner_id, label) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'busqueda A'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'busqueda B');
reset session_replication_role;

-- P1 · saved_searches (ALL por propietario): A solo ve y toca lo suyo
do $s2$
declare a constant uuid := 'aaaaaaaa-0000-0000-0000-00000000000a'; b constant uuid := 'bbbbbbbb-0000-0000-0000-00000000000b'; n bigint; filas int;
begin
  if (select count(*) from public.profiles where id in (a, b)) <> 2 then raise exception 'FALLO P1: el trigger no creo los profiles de A y B'; end if;
  perform s2_test.como_usuario(a);
  select count(*) into n from public.saved_searches;
  if n <> 1 then raise exception 'FALLO P1: A ve % busquedas y deberia ver 1', n; end if;
  select count(*) into n from public.saved_searches where owner_id = b;
  if n <> 0 then raise exception 'FALLO P1: A ve % busquedas de B', n; end if;
  update public.saved_searches set label = 'hackeado' where owner_id = b; get diagnostics filas = row_count;
  if filas <> 0 then raise exception 'FALLO P1: A modifico % busquedas de B', filas; end if;
  delete from public.saved_searches where owner_id = b; get diagnostics filas = row_count;
  if filas <> 0 then raise exception 'FALLO P1: A borro % busquedas de B', filas; end if;
  begin
    insert into public.saved_searches (owner_id, label) values (b, 'x_b');
    raise exception 'S2_NO_DEBE_LLEGAR';
  exception when others then
    -- un trigger de guarda puede rechazar antes que la RLS (otro SQLSTATE); lo que no puede ocurrir es que el INSERT prospere
    if sqlerrm = 'S2_NO_DEBE_LLEGAR' then raise exception 'FALLO P1: A pudo insertar una busqueda a nombre de B'; end if;
  end;
  update public.saved_searches set label = 'mi cambio' where owner_id = a; get diagnostics filas = row_count;
  if filas <> 1 then raise exception 'FALLO P1: A no pudo modificar su propia busqueda (%)', filas; end if;
  reset role;
  raise notice 'OK P1: saved_searches, A solo ve y modifica lo suyo; no escribe a nombre de B';
end $s2$;

-- P2 · saved_searches: anon no ve nada ni escribe
do $s2$
declare n bigint;
begin
  perform s2_test.como_anon();
  begin
    select count(*) into n from public.saved_searches;
    if n <> 0 then raise exception 'FALLO P2: anon ve % busquedas', n; end if;
  exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'OK P2: anon no ve saved_searches';
end $s2$;

-- P3 · profiles: cada uno edita el suyo; no el de otro
do $s2$
declare a constant uuid := 'aaaaaaaa-0000-0000-0000-00000000000a'; b constant uuid := 'bbbbbbbb-0000-0000-0000-00000000000b'; filas int;
begin
  perform s2_test.como_usuario(a);
  update public.profiles set display_name = 'x' where id = b; get diagnostics filas = row_count;
  if filas <> 0 then raise exception 'FALLO P3: A modifico el perfil de B'; end if;
  update public.profiles set display_name = 'Ana' where id = a; get diagnostics filas = row_count;
  if filas <> 1 then raise exception 'FALLO P3: A no pudo editar su perfil (%)', filas; end if;
  reset role;
  raise notice 'OK P3: profiles, aislamiento entre A y B';
end $s2$;

-- P4 · tablas solo-servicio: ni anon ni authenticated pueden insertar
do $s2$
declare t text; rol text;
begin
  foreach t in array array['outreach_suppressions', 'passport_views', 'rate_limit_events', 'stripe_events', 'waitlist_attempts', 'waitlist_tokens'] loop
    foreach rol in array array['anon', 'authenticated'] loop
      begin
        execute 'set local role ' || rol;
        execute format('insert into public.%I default values', t);
        execute 'reset role';
        raise exception 'FALLO P4: % pudo insertar en la tabla solo-servicio %', rol, t;
      exception when insufficient_privilege then execute 'reset role'; end;
    end loop;
  end loop;
  raise notice 'OK P4: las 6 tablas solo-servicio rechazan INSERT de anon y authenticated';
end $s2$;

-- P5 · catalogo publico con politica abierta: anon lee pero NO escribe
do $s2$
declare t text;
begin
  foreach t in array array['sports', 'sport_positions', 'institutions', 'feature_flags', 'territory_regions'] loop
    begin
      execute 'set local role anon';
      execute format('insert into public.%I default values', t);
      execute 'reset role';
      raise exception 'FALLO P5: anon pudo insertar en el catalogo %', t;
    exception when insufficient_privilege then execute 'reset role'; end;
  end loop;
  raise notice 'OK P5: el catalogo publico es de solo lectura para anon';
end $s2$;

-- P6 · cookie_consent_logs (la unica excepcion de INSERT anonimo): solo puede insertar con user_id nulo
do $s2$
declare a constant uuid := 'aaaaaaaa-0000-0000-0000-00000000000a'; n bigint;
begin
  perform s2_test.como_anon();
  insert into public.cookie_consent_logs (user_id, anonymous_id, analytics_allowed, functional_allowed, third_party_allowed)
    values (null, 'anon-12345678', false, false, false);
  begin
    insert into public.cookie_consent_logs (user_id, anonymous_id, analytics_allowed, functional_allowed, third_party_allowed)
      values (a, 'anon-87654321', false, false, false);
    raise exception 'FALLO P6: anon pudo registrar un consentimiento a nombre del usuario A';
  exception when insufficient_privilege then null; end;
  begin
    select count(*) into n from public.cookie_consent_logs;
    if n <> 0 then raise exception 'FALLO P6: anon puede leer % registros de consentimiento', n; end if;
  exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'OK P6: cookie_consent_logs, anon inserta solo con user_id nulo y no lee';
end $s2$;

-- P7 · Storage: anon y otro usuario no ven un documento de A en athlete-documents
do $s2$
declare a constant uuid := 'aaaaaaaa-0000-0000-0000-00000000000a'; b constant uuid := 'bbbbbbbb-0000-0000-0000-00000000000b'; n bigint;
begin
  insert into storage.objects (bucket_id, name, owner) values ('athlete-documents', a::text || '/cv.pdf', a);
  perform s2_test.como_anon();
  select count(*) into n from storage.objects where bucket_id = 'athlete-documents';
  if n <> 0 then raise exception 'FALLO P7: anon ve % objetos de athlete-documents', n; end if;
  reset role;
  perform s2_test.como_usuario(b);
  select count(*) into n from storage.objects where bucket_id = 'athlete-documents';
  if n <> 0 then raise exception 'FALLO P7: B ve % objetos de athlete-documents de A', n; end if;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('athlete-documents', a::text || '/b_intruso.pdf', b);
    raise exception 'FALLO P7: B pudo subir a la carpeta de A';
  exception when insufficient_privilege then null; end;
  reset role;
  perform s2_test.como_anon();
  begin
    insert into storage.objects (bucket_id, name) values ('athlete-documents', 'anon/x.pdf');
    raise exception 'FALLO P7: anon pudo subir un documento';
  exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'OK P7: storage.objects, aislamiento de athlete-documents (anon y otro usuario)';
end $s2$;

drop schema s2_test cascade;
do $s2$ begin raise notice 'TODAS LAS PRUEBAS S2 PASAN'; end $s2$;
