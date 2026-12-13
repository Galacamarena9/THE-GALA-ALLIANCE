-- =============================================================================
-- Interés de los programas (revisión funcional de diciembre de 2026, hueco 7 frente a la competencia).
--
-- Vista de agencia: todos sus envíos a coaches (case_outreach) con las aperturas del enlace privado al
-- Passport, para ver de un vistazo qué programas lo han abierto y a quién conviene hacer seguimiento.
-- Solo lectura. Devuelve lo mismo que case_outreach_list ya enseña proceso a proceso, sin nada nuevo:
--   · solo envíos de agencias de las que la persona es miembro;
--   · y solo de procesos que puede ver (case_access_by_id, la misma regla de la ficha del proceso);
--   · la agencia sigue sin leer recruiting_link_views directamente: solo el recuento y la última fecha.
-- =============================================================================

create or replace function public.agency_outreach_interest()
returns table (id uuid, case_id uuid, athlete_id uuid, institution_name text, stage text, to_email text,
               status text, sent_at timestamptz, replied_at timestamptz, created_at timestamptz,
               views int, last_viewed_at timestamptz, link_active boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.case_id, c.athlete_id, c.institution_name, c.stage, o.to_email,
         o.status, o.sent_at, o.replied_at, o.created_at,
         coalesce(v.n, 0), v.last_at,
         coalesce((select l.revoked_at is null and l.expires_at > now() from public.recruiting_links l where l.id = o.link_id), false)
    from public.case_outreach o
    join public.recruiting_cases c on c.id = o.case_id
    left join lateral (
      select count(*)::int as n, max(rv.viewed_at) as last_at
        from public.recruiting_link_views rv where rv.link_id = o.link_id
    ) v on true
   where o.agency_id in (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid()))
     and public.case_access_by_id(o.case_id, false)
   order by v.last_at desc nulls last, coalesce(o.sent_at, o.created_at) desc
   limit 300;
$$;

revoke all on function public.agency_outreach_interest() from public, anon;
grant execute on function public.agency_outreach_interest() to authenticated;

-- ROLLBACK (solo lectura, sin datos implicados):
--   drop function if exists public.agency_outreach_interest();
