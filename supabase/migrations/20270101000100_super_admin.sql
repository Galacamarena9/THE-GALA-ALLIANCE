-- =============================================================================================================
-- Addendum §1 Global Super Admin y §3 Founder Business Intelligence.
-- REUSE (sin tablas nuevas):
--   - permisos: is_admin() + has_admin_role() (roles internos de 14_trust_safety; sin filas = super admin);
--   - suspensión: moderation_actions / moderation_act('suspended') / moderation_revert (14), que ya bloquean contacto,
--     mensajes, descubrimiento, publicación, ofertas, representación y candidaturas vía is_restricted();
--   - auditoría: audit() + audit_logs;
--   - dinero: subscriptions, billing_ledger y stripe_events, que SOLO escribe el webhook firmado (billing_apply_event);
--   - privacidad: misma convención que admin_marketplace_metrics (17): todo agregado y grupos de menos de 5 ocultos.
-- NEW: cuatro funciones SECURITY DEFINER con comprobación de rol en la base de datos y una de supresión.
-- =============================================================================================================

-- 0. Supresión de grupos pequeños (k = 5): 1-4 personas → NULL («<5» en pantalla). 0 se enseña: no identifica a nadie.
create or replace function public.admin_k_suppress(p_n bigint)
returns bigint language sql immutable set search_path = public as $$
  select case when p_n between 1 and 4 then null else p_n end;
$$;
revoke execute on function public.admin_k_suppress(bigint) from public, anon, authenticated;

-- 1. Panel global de la fundadora: solo super admin. Filtros de fechas, país, deporte y rol; nunca filas personales.
--    Con cualquier filtro activo, todo recuento de personas (o de su actividad) pasa por la supresión k = 5.
--    Los desgloses por país y deporte siempre se suprimen.
create or replace function public.admin_global_overview(p_from date default null, p_to date default null,
                                                        p_country text default null, p_sport text default null, p_role text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_to date := coalesce(p_to, current_date);
  v_from date := coalesce(p_from, coalesce(p_to, current_date) - 29);
  v_since timestamptz;
  v_until timestamptz;
  v_country text := nullif(upper(btrim(coalesce(p_country, ''))), '');
  v_sport text := nullif(btrim(coalesce(p_sport, '')), '');
  v_role_txt text := nullif(btrim(coalesce(p_role, '')), '');
  v_role public.app_role;
  v_seg boolean;
  k constant integer := 5;
  v_out jsonb;
begin
  if not public.has_admin_role('super_admin') then raise exception 'admin_only' using errcode = '42501'; end if;
  if v_from > v_to then raise exception 'invalid_range' using errcode = 'P0001'; end if;
  if v_to - v_from > 730 then raise exception 'range_too_long' using errcode = 'P0001'; end if;
  if v_country is not null and v_country !~ '^[A-Z]{2}$' then raise exception 'invalid_country' using errcode = 'P0001'; end if;
  if v_sport is not null and not exists (select 1 from public.sports where id = v_sport) then raise exception 'invalid_sport' using errcode = 'P0001'; end if;
  if v_role_txt is not null then
    if v_role_txt not in ('athlete', 'parent', 'coach', 'university', 'agent', 'brand') then raise exception 'invalid_role' using errcode = 'P0001'; end if;
    v_role := v_role_txt::public.app_role;
  end if;
  v_since := v_from::timestamptz;
  v_until := (v_to + 1)::timestamptz;
  v_seg := v_country is not null or v_sport is not null or v_role is not null;

  with seg as (
    -- Personas del segmento (sin el equipo interno de Gala).
    select p.id, p.created_at from public.profiles p
     where not exists (select 1 from public.user_roles a where a.user_id = p.id and a.role = 'admin')
       and (v_country is null or p.country = v_country)
       and (v_role is null or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = v_role))
       and (v_sport is null or exists (select 1 from public.athlete_profiles ap where ap.user_id = p.id and ap.sport_id = v_sport))
  ), act as (
    select distinct e.user_id from public.product_events e join seg on seg.id = e.user_id
     where e.created_at >= v_since and e.created_at < v_until
  ), orgs as (
    select o.type::text as type, o.verification_status::text as vs from public.organizations o
     where (v_country is null or o.country = v_country) and (v_sport is null or v_sport = any (o.sport_ids))
  ), opps as (
    select o.status::text as status, o.deadline, o.created_at from public.opportunities o
      left join public.organizations g on g.id = o.organization_id
     where (v_sport is null or o.sport_id = v_sport) and (v_country is null or g.country = v_country)
  ), cases as (
    -- Procesos de agencia del segmento: por su atleta o, si se filtra por agentes, por quien lleva la agencia.
    select c.stage, c.created_at from public.recruiting_cases c
     where not v_seg
        or (v_role = 'agent' and exists (select 1 from public.organization_members m join seg on seg.id = m.user_id where m.organization_id = c.agency_id))
        or (v_role is distinct from 'agent' and exists (select 1 from seg where seg.id = c.athlete_id))
  ), apps as (
    select a.created_at from public.applications a join seg on seg.id = a.athlete_id
  ), msgs as (
    select m.created_at from public.contact_messages m join seg on seg.id = m.sender_id
     where m.created_at >= v_since and m.created_at < v_until
  )
  select jsonb_build_object(
    'range', jsonb_build_object('from', v_from, 'to', v_to),
    'filters', jsonb_build_object('country', v_country, 'sport', v_sport, 'role', v_role_txt),
    'segmented', v_seg,
    'k', k,
    'users', jsonb_build_object(
      'total', case when v_seg then public.admin_k_suppress((select count(*) from seg)) else (select count(*) from seg) end,
      'new', case when v_seg then public.admin_k_suppress((select count(*) from seg where created_at >= v_since and created_at < v_until))
                  else (select count(*) from seg where created_at >= v_since and created_at < v_until) end,
      'active', case when v_seg then public.admin_k_suppress((select count(*) from act)) else (select count(*) from act) end),
    'by_role', (
      select jsonb_object_agg(x.r, case when v_seg then public.admin_k_suppress(x.n) else x.n end)
        from (select r::text as r, (select count(*) from seg join public.user_roles ur on ur.user_id = seg.id and ur.role = r) as n
                from unnest(array['athlete', 'parent', 'coach', 'university', 'agent', 'brand']::public.app_role[]) r) x),
    -- Organizaciones (no son personas): recuentos exactos por tipo y estado de verificación.
    'organizations', (
      select jsonb_object_agg(t, jsonb_build_object(
               'total', (select count(*) from orgs o where o.type = t or (t = 'university' and o.type = 'college')),
               'verified', (select count(*) from orgs o where (o.type = t or (t = 'university' and o.type = 'college')) and o.vs = 'verified'),
               'pending', (select count(*) from orgs o where (o.type = t or (t = 'university' and o.type = 'college')) and o.vs = 'submitted')))
        from unnest(array['agency', 'club', 'academy', 'university', 'brand']) t),
    'opportunities', jsonb_build_object(
      'active', (select count(*) from opps where status = 'published' and (deadline is null or deadline >= current_date)),
      'expired', (select count(*) from opps where status = 'expired' or (status = 'published' and deadline < current_date)),
      'pending_review', (select count(*) from opps where status = 'pending_review'),
      'new', (select count(*) from opps where created_at >= v_since and created_at < v_until)),
    'processes', jsonb_build_object(
      'open', case when v_seg then public.admin_k_suppress((select count(*) from cases where stage not in ('committed', 'closed')))
                   else (select count(*) from cases where stage not in ('committed', 'closed')) end,
      'new', case when v_seg then public.admin_k_suppress((select count(*) from cases where created_at >= v_since and created_at < v_until))
                  else (select count(*) from cases where created_at >= v_since and created_at < v_until) end,
      'applications', case when v_seg then public.admin_k_suppress((select count(*) from apps where created_at >= v_since and created_at < v_until))
                           else (select count(*) from apps where created_at >= v_since and created_at < v_until) end),
    'messages', case when v_seg then public.admin_k_suppress((select count(*) from msgs)) else (select count(*) from msgs) end,
    -- Denuncias: cola de toda la plataforma (no se segmentan: el objeto denunciado puede ser de cualquier tipo).
    'reports', jsonb_build_object(
      'open', (select count(*) from public.content_reports where status in ('open', 'reviewing')),
      'child_safety_open', (select count(*) from public.content_reports where status in ('open', 'reviewing') and reason = 'child_safety'),
      'new', (select count(*) from public.content_reports where created_at >= v_since and created_at < v_until)),
    'by_country', jsonb_build_object(
      'rows', coalesce((select jsonb_agg(jsonb_build_object('country', c, 'users', n) order by n desc, c)
                          from (select p.country as c, count(*) as n from seg join public.profiles p on p.id = seg.id
                                 where p.country is not null group by p.country having count(*) >= k order by count(*) desc limit 15) s), '[]'::jsonb),
      'hidden_groups', (select count(*) from (select 1 from seg join public.profiles p on p.id = seg.id where p.country is not null
                                                group by p.country having count(*) < k) h)),
    'by_sport', coalesce((
      select jsonb_agg(jsonb_build_object('sport', s.id, 'name', s.name_es, 'athletes', public.admin_k_suppress(s.athletes), 'opportunities', s.opps)
                       order by s.athletes desc, s.opps desc, s.id)
        from (select sp.id, sp.name_es,
                     (select count(*) from seg join public.athlete_profiles ap on ap.user_id = seg.id where ap.sport_id = sp.id) as athletes,
                     (select count(*) from public.opportunities o left join public.organizations g on g.id = o.organization_id
                       where o.sport_id = sp.id and o.status = 'published' and (o.deadline is null or o.deadline >= current_date)
                         and (v_country is null or g.country = v_country)) as opps
                from public.sports sp where v_sport is null or sp.id = v_sport) s
       where s.athletes > 0 or s.opps > 0), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$$;
revoke execute on function public.admin_global_overview(date, date, text, text, text) from public, anon;
grant execute on function public.admin_global_overview(date, date, text, text, text) to authenticated;

-- 2. Ingresos: rol de finanzas (o super admin). Fuente única: lo que escribió el webhook firmado de Stripe.
--    Devuelve agregados por plan y estado; el MRR/ARR (estimado a precio de catálogo) se calcula en la app.
create or replace function public.admin_revenue_overview(p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_to date := coalesce(p_to, current_date);
  v_from date := coalesce(p_from, coalesce(p_to, current_date) - 29);
  v_since timestamptz;
  v_until timestamptz;
begin
  if not public.has_admin_role('finance') then raise exception 'admin_only' using errcode = '42501'; end if;
  if v_from > v_to then raise exception 'invalid_range' using errcode = 'P0001'; end if;
  if v_to - v_from > 730 then raise exception 'range_too_long' using errcode = 'P0001'; end if;
  v_since := v_from::timestamptz;
  v_until := (v_to + 1)::timestamptz;
  return jsonb_build_object(
    'range', jsonb_build_object('from', v_from, 'to', v_to),
    'source', jsonb_build_object(
      'events_total', (select count(*) from public.stripe_events),
      'events_in_range', (select count(*) from public.stripe_events where stripe_created >= v_since and stripe_created < v_until),
      'unprocessed', (select count(*) from public.stripe_events where processed_at is null),
      'last_event_at', (select max(received_at) from public.stripe_events)),
    'subscriptions', coalesce((
      select jsonb_agg(jsonb_build_object('plan', plan_code, 'name', name, 'audience', audience, 'interval', billing_interval,
                                          'price_cents', price_cents, 'currency', currency, 'status', status, 'agency', agency,
                                          'count', n, 'quantity', q) order by plan_code, status)
        from (select s.plan_code, c.name, c.audience, c.billing_interval, c.price_cents, c.currency, s.status,
                     coalesce(o.type = 'agency', false) as agency, count(*) as n, sum(s.seats) as q
                from public.subscriptions s
                join public.plan_catalog c on c.code = s.plan_code and c.version = s.plan_version
                join public.billing_accounts b on b.id = s.billing_account_id
                left join public.organizations o on o.id = b.organization_id
               group by 1, 2, 3, 4, 5, 6, 7, 8) g), '[]'::jsonb),
    'paying_agencies', (
      select count(distinct b.organization_id) from public.subscriptions s
        join public.plan_catalog c on c.code = s.plan_code and c.version = s.plan_version
        join public.billing_accounts b on b.id = s.billing_account_id
        join public.organizations o on o.id = b.organization_id and o.type = 'agency'
       where s.status in ('active', 'past_due') and coalesce(c.price_cents, 0) > 0),
    -- Pruebas que terminaron en el periodo y cuántas pasaron a pago (suscripción viva o cobro posterior en el libro).
    'trials', (
      select jsonb_build_object('ended', count(*), 'converted', count(*) filter (where s.status in ('active', 'past_due')
               or exists (select 1 from public.billing_ledger l where l.billing_account_id = s.billing_account_id
                           and l.kind = 'charge' and l.amount_cents > 0 and l.occurred_at >= s.trial_end)))
        from public.subscriptions s
       where s.trial_end is not null and s.trial_end >= v_since and s.trial_end < least(v_until, now())),
    'trialing_now', (select count(*) from public.subscriptions where status = 'trialing'),
    'canceled_in_range', (select count(*) from public.subscriptions where status = 'canceled' and last_event_at >= v_since and last_event_at < v_until),
    'past_due_now', (select count(*) from public.subscriptions where status = 'past_due'),
    'payment_failed_in_range', (select count(*) from public.stripe_events where type = 'invoice.payment_failed'
                                   and stripe_created >= v_since and stripe_created < v_until),
    'ledger', coalesce((
      select jsonb_object_agg(currency, jsonb_build_object('charges', charges, 'refunds', refunds, 'disputes', disputes, 'net', net))
        from (select currency,
                     sum(amount_cents) filter (where kind = 'charge') as charges,
                     coalesce(sum(amount_cents) filter (where kind = 'refund'), 0) as refunds,
                     coalesce(sum(amount_cents) filter (where kind = 'dispute'), 0) as disputes,
                     sum(amount_cents) as net
                from public.billing_ledger where occurred_at >= v_since and occurred_at < v_until group by currency) l), '{}'::jsonb)
  );
end;
$$;
revoke execute on function public.admin_revenue_overview(date, date) from public, anon;
grant execute on function public.admin_revenue_overview(date, date) to authenticated;

-- 3. Buscar una persona para gestionarla: soporte o Trust & Safety. Datos mínimos (sin email, teléfono ni fecha de
--    nacimiento); de un menor, tampoco el país. Cada búsqueda queda auditada (sin guardar el email buscado).
create or replace function public.admin_user_lookup(p_query text)
returns table (user_id uuid, display_name text, roles text[], country text, is_minor boolean, created_at timestamptz,
               email_confirmed boolean, verification text, consents jsonb, suspended boolean, suspended_since timestamptz,
               suspension_reason text)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
  v_kind text;
  v_ids uuid[];
begin
  if not (public.has_admin_role('support') or public.has_admin_role('trust_safety')) then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if char_length(v_q) < 3 then raise exception 'query_too_short' using errcode = 'P0001'; end if;
  if char_length(v_q) > 120 then raise exception 'query_too_long' using errcode = 'P0001'; end if;
  if v_q ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_kind := 'id';
    select array_agg(p.id) into v_ids from public.profiles p where p.id = v_q::uuid;
  elsif position('@' in v_q) > 0 then
    v_kind := 'email';   -- solo coincidencia exacta: no se puede rastrear por trozos de correo
    select array_agg(u.id) into v_ids from auth.users u where lower(u.email) = lower(v_q);
  else
    v_kind := 'name';
    select array_agg(id) into v_ids from (select p.id from public.profiles p where p.display_name ilike '%' || replace(replace(v_q, '%', ''), '_', '') || '%'
                                          order by p.created_at desc limit 20) x;
  end if;
  insert into public.audit_logs (actor_id, action, entity, details, classification)
  values (auth.uid(), 'admin_user_lookup', 'search',
          jsonb_build_object('kind', v_kind, 'query', case when v_kind = 'name' then left(v_q, 60) end, 'results', coalesce(cardinality(v_ids), 0)),
          'security');
  return query
    select p.id, coalesce(nullif(p.display_name, ''), 'Usuario'),
           coalesce((select array_agg(r.role::text order by r.role::text) from public.user_roles r where r.user_id = p.id), '{}'),
           case when public.is_minor(p.id) then null else p.country end,
           public.is_minor(p.id), p.created_at,
           (select u.email_confirmed_at is not null from auth.users u where u.id = p.id),
           case when exists (select 1 from public.verification_requests v where v.subject_user = p.id and v.status in ('approved', 'partially_approved')) then 'verified'
                when exists (select 1 from public.verification_requests v where v.subject_user = p.id and v.status in ('submitted', 'pending_evidence', 'under_review')) then 'pending'
                else 'none' end,
           coalesce((select jsonb_object_agg(c.purpose, c.granted)
                       from (select distinct on (purpose) purpose, granted from public.consents where consents.user_id = p.id
                              order by purpose, consents.created_at desc) c), '{}'::jsonb),
           a.id is not null, a.starts_at, a.reason
      from public.profiles p
      left join lateral (select m.id, m.starts_at, m.reason from public.moderation_actions m
                          where m.subject_user = p.id and m.action = 'suspended' and m.reverted_at is null
                            and m.starts_at <= now() and (m.ends_at is null or m.ends_at > now())
                          order by m.starts_at desc limit 1) a on true
     where p.id = any (coalesce(v_ids, '{}'))
     order by p.created_at desc;
end;
$$;
revoke execute on function public.admin_user_lookup(text) from public, anon;
grant execute on function public.admin_user_lookup(text) to authenticated;

-- 4. Suspender o reactivar una cuenta: Trust & Safety, motivo obligatorio (10-2000). Reutiliza moderation_act /
--    moderation_revert (aviso a la persona, apelación y auditoría de moderación) y añade una entrada de auditoría propia.
create or replace function public.admin_set_user_suspension(p_user uuid, p_suspend boolean, p_reason text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_action uuid;
  v_n integer := 0;
begin
  if not public.has_admin_role('trust_safety') then raise exception 'admin_only' using errcode = '42501'; end if;
  if char_length(v_reason) < 10 or char_length(v_reason) > 2000 then raise exception 'reason_required' using errcode = 'P0001'; end if;
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_user = auth.uid() then raise exception 'cannot_moderate_self' using errcode = '42501'; end if;
  if p_suspend then
    -- A otra persona del equipo se le retira el rol (doble aprobación), no se la suspende desde aquí.
    if exists (select 1 from public.user_roles where user_id = p_user and role = 'admin') then
      raise exception 'cannot_suspend_admin' using errcode = '42501';
    end if;
    if exists (select 1 from public.moderation_actions m where m.subject_user = p_user and m.action = 'suspended' and m.reverted_at is null
                 and m.starts_at <= now() and (m.ends_at is null or m.ends_at > now())) then
      return 'already_suspended';
    end if;
    v_action := public.moderation_act('suspended', v_reason, p_user);
    perform public.audit('admin_user_suspended', 'user', p_user, null, jsonb_build_object('moderation_action', v_action), v_reason, 'security', null);
    return 'suspended';
  end if;
  for v_action in select m.id from public.moderation_actions m where m.subject_user = p_user and m.action = 'suspended' and m.reverted_at is null loop
    perform public.moderation_revert(v_action, v_reason);
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then return 'not_suspended'; end if;
  perform public.audit('admin_user_reactivated', 'user', p_user, null, jsonb_build_object('reverted', v_n), v_reason, 'security', null);
  return 'reactivated';
end;
$$;
revoke execute on function public.admin_set_user_suspension(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_user_suspension(uuid, boolean, text) to authenticated;

/* ROLLBACK: drop function admin_set_user_suspension(uuid, boolean, text), admin_user_lookup(text),
   admin_revenue_overview(date, date), admin_global_overview(date, date, text, text, text), admin_k_suppress(bigint).
   No hay tablas ni datos que deshacer: las suspensiones viven en moderation_actions (14) y se retiran con moderation_revert. */
