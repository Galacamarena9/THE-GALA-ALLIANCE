-- =============================================================================
-- Interés de los programas (revisión funcional de diciembre de 2026, hueco 7 frente a la competencia).
--
-- Vista de agencia: sus envíos a coaches (case_outreach) con las aperturas del enlace privado al Passport,
-- para ver de un vistazo qué programas lo han abierto y a quién conviene hacer seguimiento.
-- Solo lectura. Devuelve lo mismo que case_outreach_list ya enseña proceso a proceso, sin nada nuevo:
--   · solo procesos de agencias de las que la persona es miembro;
--   · y solo los que puede ver (case_access, la misma regla que case_access_by_id y la ficha del proceso);
--   · la agencia sigue sin leer recruiting_link_views directamente: solo el recuento y la última fecha.
-- Rendimiento: la regla de acceso se evalúa una vez por proceso visible (CTE materializada), no por envío.
-- Como mucho 500 filas, ya ordenadas por prioridad (abiertos sin respuesta, luego enviados sin abrir…):
-- la pantalla avisa si se llega al tope.
-- =============================================================================

create or replace function public.agency_outreach_interest()
returns table (id uuid, case_id uuid, athlete_id uuid, institution_name text, stage text, to_email text,
               status text, sent_at timestamptz, replied_at timestamptz, created_at timestamptz,
               views int, last_viewed_at timestamptz, link_active boolean)
language sql stable security definer set search_path = public as $$
  with visible as materialized (
    select c.id, c.athlete_id, c.institution_name, c.stage
      from public.recruiting_cases c
     where c.agency_id in (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid()))
       and public.case_access(c.agency_id, c.athlete_id, false, c.sport_id)
  ),
  scored as (
    select o.id, o.case_id, v.athlete_id, v.institution_name, v.stage, o.to_email,
           o.status, o.sent_at, o.replied_at, o.created_at,
           coalesce(w.n, 0) as views, w.last_at as last_viewed_at,
           coalesce((select l.revoked_at is null and l.expires_at > now() from public.recruiting_links l where l.id = o.link_id), false) as link_active
      from visible v
      join public.case_outreach o on o.case_id = v.id
      left join lateral (
        select count(*)::int as n, max(rv.viewed_at) as last_at
          from public.recruiting_link_views rv where rv.link_id = o.link_id
      ) w on true
  )
  select s.id, s.case_id, s.athlete_id, s.institution_name, s.stage, s.to_email, s.status, s.sent_at, s.replied_at,
         s.created_at, s.views, s.last_viewed_at, s.link_active
    from scored s
   order by case when s.status = 'replied' then 2 when s.status = 'bounced' then 3
                 when s.views > 0 then 0 when s.status = 'draft' then 4 else 1 end,
            case when s.views > 0 and s.status not in ('replied', 'bounced') then s.last_viewed_at end desc nulls last,
            case when s.views = 0 and s.status in ('sent', 'no_reply') then coalesce(s.sent_at, s.created_at) end asc nulls last,
            coalesce(s.sent_at, s.created_at) desc
   limit 500;
$$;

revoke all on function public.agency_outreach_interest() from public, anon;
grant execute on function public.agency_outreach_interest() to authenticated;

-- ROLLBACK (solo lectura, sin datos implicados):
--   drop function if exists public.agency_outreach_interest();
