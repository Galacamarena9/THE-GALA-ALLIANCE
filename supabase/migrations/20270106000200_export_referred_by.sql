-- =============================================================================================================
-- Revisión funcional (diciembre de 2026) · Descarga RGPD: «quién te invitó».
-- referrals solo la lee la administración (quien invita ve solo cuántas personas se unieron), así que la sección
-- referred_by de la descarga salía siempre vacía. La persona invitada recibe aquí su propia atribución: el código
-- que usó y la fecha, sin el identificador de quien la invitó. La RLS de referrals no cambia.
-- =============================================================================================================
create or replace function public.my_referral_attribution()
returns table (code text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.code, r.created_at from public.referrals r where r.referred_user = (select auth.uid());
$$;
revoke execute on function public.my_referral_attribution() from public, anon;
grant execute on function public.my_referral_attribution() to authenticated;

/* ROLLBACK: drop function public.my_referral_attribution(); */
