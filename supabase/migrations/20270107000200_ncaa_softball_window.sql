-- =============================================================================================================
-- Cumplimiento NCAA · sóftbol D-I: el primer contacto abre el 1 de septiembre de 11.º grado, no el 15 de junio.
--
-- Fuente oficial (NCAA LSDBi, propuesta 2026-16, adoptada el 24-06-2026, efecto inmediato; Bylaws 13.4.1.3 y
-- 13.1.3.1.3): en sóftbol, ni materiales de recruiting, ni correspondencia electrónica, ni llamadas antes de las
-- 13:00 (hora central de EE. UU.) del 1 de septiembre al empezar el 11.º grado (junior year).
-- La plataforma abría el 15 de junio de 10.º grado: casi tres meses antes de lo permitido.
--
-- Comparamos fechas UTC, no horas: usamos el 2 de septiembre para no abrir antes de las 13:00 centrales del día 1
-- (18:00 UTC). Es más estricto por unas horas, nunca más permisivo.
-- ncaa_contact_closed comparaba con current_date, que depende de la zona horaria de la sesión: una sesión al este
-- de UTC abría cualquier ventana horas antes. Ahora compara con la fecha UTC; el resto de la función no cambia.
-- El resto de la función queda igual. Limitación conocida: lacrosse no distingue masculino (miércoles después del
-- Labor Day) de femenino (1 de septiembre); lacrosse no está en el catálogo de deportes.
--
-- ROLLBACK: volver a aplicar ncaa_contact_opens_on de 20261116000100_ncaa_contact_window.sql y
--   ncaa_contact_closed de 20261223000200_ncaa_window_everywhere.sql.
-- =============================================================================================================
create or replace function public.ncaa_contact_opens_on(p_grad_year int, p_division public.division, p_sport text)
returns date language sql immutable set search_path = public as $$
  select case
    when p_grad_year is null or p_division is null then null
    when p_division = 'ncaa_d1' and p_sport = 'baseball' then make_date(p_grad_year - 2, 8, 1)
    when p_division = 'ncaa_d1' and p_sport = 'softball' then make_date(p_grad_year - 2, 9, 2)
    when p_division = 'ncaa_d1' and p_sport = 'lacrosse' then make_date(p_grad_year - 2, 9, 1)
    when p_division in ('ncaa_d1', 'ncaa_d2') then make_date(p_grad_year - 2, 6, 15)
    else null
  end
$$;

create or replace function public.ncaa_contact_closed(p_org uuid, p_athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.organizations o
    join public.athlete_profiles ap on ap.user_id = p_athlete
    where o.id = p_org
      and o.type in ('university', 'college')
      and public.ncaa_contact_opens_on(ap.graduation_year, coalesce(o.division, 'ncaa_d1'::public.division), ap.sport_id) > (now() at time zone 'utc')::date
  )
$$;
revoke all on function public.ncaa_contact_closed(uuid, uuid) from public, anon, authenticated;
