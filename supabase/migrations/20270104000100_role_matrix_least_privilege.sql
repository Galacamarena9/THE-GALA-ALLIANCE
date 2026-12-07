-- Slice 1 de la auditoría frente a la Spec v3 (docs/product/AUDITORIA_SPEC_V3.md): matriz rol × dato.
-- Mínimo privilegio y deny by default, sin crear roles ni capacidades nuevas.
--
-- H1 · admissions deja de leer y escribir notas internas de scouting (org_notes): pierde 'notes'.
-- H3 · compliance deja de ver candidatos, necesidades y la actividad ligada a atletas: pierde 'candidates'. Hasta que exista
--      la cola de compliance (slice 8) conserva solo 'audit'.
-- H2 · is_verified_recruiter() deja de valer para cualquier miembro: exige una organización activa
--      (no suspendida, comprometida ni cerrada) y un rol con la capacidad 'discover' del catálogo.
--      Pierden la visibilidad de atletas «verified_orgs» y de menores: viewer, staff, compliance y admissions.
--      La conservan los roles que ya podían descubrir atletas (incluido analyst; ver decisión D3).

create or replace function public.org_policy_version() returns text language sql immutable set search_path = public as $$ select 'org-policy-2027-01-04' $$;

create or replace function public.org_role_caps(p_role text)
returns text[] language sql immutable set search_path = public as $$
  select case p_role
    when 'owner' then array['manage_org','manage_members','manage_programs','opportunities','needs','discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact','offers','export','audit']
    when 'admin' then array['manage_org','manage_members','manage_programs','opportunities','needs','discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact','offers','export','audit']
    when 'athletic_director' then array['manage_programs','opportunities','needs','discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact','offers','export','audit']
    when 'head_coach' then array['manage_programs','opportunities','needs','discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact','offers','export']
    when 'coach' then array['opportunities','needs','discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact']
    when 'recruiter' then array['opportunities','needs','discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact']
    when 'recruiting_coordinator' then array['needs','discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact','export']
    when 'assistant_coach' then array['discover','shortlist','notes','pipeline','tasks','candidates','academic','request_info','contact']
    when 'analyst' then array['discover','shortlist','candidates']
    when 'admissions' then array['candidates','academic','tasks']
    when 'compliance' then array['audit']
    when 'staff' then array['candidates','tasks']
    when 'viewer' then array[]::text[]
    else array[]::text[] end;
$$;

-- Reclutador verificado = miembro, con un rol que puede descubrir atletas, de una universidad/college/club/academia
-- verificada y activa. Es la puerta de los perfiles «verified_orgs» y de los menores con tutor activo.
create or replace function public.is_verified_recruiter()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
      join public.organizations o on o.id = m.organization_id
     where m.user_id = auth.uid()
       and o.verification_status = 'verified'
       and o.org_status = 'active'
       and o.type in ('university', 'college', 'club', 'academy')
       and 'discover' = any (public.org_role_caps(m.member_role::text))
  );
$$;

-- H3 (cont.) · El feed de actividad revelaba a compliance qué atletas son candidatos (athlete_id, etapas, notas).
-- Con solo 'audit' se ven los eventos de la organización que no apuntan a un atleta (miembros, roles,
-- exportaciones); los eventos de un atleta exigen 'candidates'. Sin cambios para quien ya tenía 'candidates'.
drop policy if exists org_activity_select on public.org_activity;
create policy org_activity_select on public.org_activity for select to authenticated
  using (public.org_can(organization_id, 'candidates')
         or (athlete_id is null and public.org_can(organization_id, 'audit'))
         or public.is_admin());
