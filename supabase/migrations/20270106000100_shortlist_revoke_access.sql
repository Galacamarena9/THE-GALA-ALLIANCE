-- =============================================================================================================
-- Revisión funcional (diciembre de 2026) · Shortlists: quien gestiona una shortlist siempre puede retirar un acceso.
--
-- Antes, retirar un acceso (update ... set revoked_at = now()) fallaba en dos casos:
--   1. Si la persona ya no tenía permiso de shortlists, por un cambio de rol o por dejar la organización:
--      guard_shortlist_access volvía a exigirlo. Mientras tanto no veía la lista (shortlist_role exige el permiso),
--      pero el acceso seguía vivo y volvía en cuanto recuperaba el rol. Ahora se puede retirar.
--   2. Si el acceso lo dio otra persona: sa_write exigía granted_by = auth.uid() también al revocar.
-- Un acceso revocado no da nada: shortlist_role, can_see_shortlist y can_edit_shortlist exigen revoked_at is null.
-- Dar o devolver un acceso sigue exigiendo un miembro con permiso de shortlists y queda a nombre de quien lo da.
-- Al revocar no se puede cambiar nada más: persona, lista, rol, quién lo dio ni cuándo. Y un acceso nace activo.
-- Si se borra la cuenta de quien dio el acceso, la FK (on delete set null) vacía granted_by y el trigger lo respeta,
-- esté el acceso activo o retirado: el borrado de una cuenta nunca falla por esto.
-- =============================================================================================================

create or replace function public.guard_shortlist_access()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.organization_id := (select organization_id from public.org_shortlists where id = new.shortlist_id);
  -- Borrado de la cuenta de quien lo dio: la FK solo vacía granted_by. Nada más puede cambiar en la misma fila.
  if tg_op = 'UPDATE' and new.granted_by is null and old.granted_by is not null
     and not exists (select 1 from public.profiles p where p.id = old.granted_by)
     and (new.shortlist_id, new.user_id, new.access_role, new.granted_at, new.revoked_at)
         is not distinct from (old.shortlist_id, old.user_id, old.access_role, old.granted_at, old.revoked_at) then
    return new;
  end if;
  if tg_op = 'INSERT' and new.revoked_at is not null then
    raise exception 'invalid_shortlist_access' using errcode = 'P0001';
  end if;
  -- Revocar no exige que la persona siga teniendo permiso, pero solo cambia revoked_at.
  if tg_op = 'UPDATE' and new.revoked_at is not null then
    if new.user_id <> old.user_id or new.shortlist_id <> old.shortlist_id then
      raise exception 'invalid_shortlist_access' using errcode = 'P0001';
    end if;
    new.access_role := old.access_role;
    new.granted_by := old.granted_by;
    new.granted_at := old.granted_at;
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

-- La excepción a granted_by = auth.uid() solo sirve para revocar: el trigger impide insertar filas revocadas y,
-- al revocar, conserva granted_by, access_role y granted_at.
alter policy sa_write on public.shortlist_access
  using (public.shortlist_role(shortlist_id) = 'owner' or public.org_can(organization_id, 'manage_members'))
  with check ((public.shortlist_role(shortlist_id) = 'owner' or public.org_can(organization_id, 'manage_members'))
              and (granted_by = (select auth.uid()) or revoked_at is not null));

/* ROLLBACK: volver a la función y a la política de 20261120000500 (sin la rama de revocación y con granted_by = auth.uid()). */
