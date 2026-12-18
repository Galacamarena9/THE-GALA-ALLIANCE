-- =============================================================================================================
-- Revisión funcional (diciembre de 2026) · Shortlists: quien gestiona una shortlist siempre puede retirar un acceso.
--
-- Antes, retirar un acceso (update ... set revoked_at = now()) fallaba en dos casos:
--   1. Si la persona ya no tenía permiso de shortlists, por un cambio de rol o por dejar la organización:
--      guard_shortlist_access volvía a exigirlo. Esa persona seguía viendo la lista y nadie podía quitársela.
--   2. Si el acceso lo dio otra persona: sa_write exigía granted_by = auth.uid() también al revocar.
-- Un acceso revocado no da nada: shortlist_role, can_see_shortlist y can_edit_shortlist exigen revoked_at is null.
-- Dar o devolver un acceso sigue exigiendo un miembro con permiso de shortlists y queda a nombre de quien lo da.
-- =============================================================================================================

create or replace function public.guard_shortlist_access()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.organization_id := (select organization_id from public.org_shortlists where id = new.shortlist_id);
  -- Revocar, sin cambiar de persona ni de lista, no exige que la persona siga teniendo permiso.
  if tg_op = 'UPDATE' and new.revoked_at is not null
     and new.user_id = old.user_id and new.shortlist_id = old.shortlist_id then
    return new;
  end if;
  if not exists (select 1 from public.organization_members m where m.organization_id = new.organization_id and m.user_id = new.user_id
                 and 'shortlist' = any (public.org_role_caps(m.member_role::text))) then
    raise exception 'not_an_authorized_member' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
-- Las funciones trigger no se llaman por la API (S9-04).
revoke execute on function public.guard_shortlist_access() from public, anon, authenticated;

alter policy sa_write on public.shortlist_access
  using (public.shortlist_role(shortlist_id) = 'owner' or public.org_can(organization_id, 'manage_members'))
  with check ((public.shortlist_role(shortlist_id) = 'owner' or public.org_can(organization_id, 'manage_members'))
              and (granted_by = (select auth.uid()) or revoked_at is not null));

/* ROLLBACK: volver a la función y a la política de 20261120000500 (sin la rama de revocación y con granted_by = auth.uid()). */
