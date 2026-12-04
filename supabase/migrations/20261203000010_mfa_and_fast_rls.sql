-- Two-factor authentication, enforced in the database, plus faster row level security.
--
-- 2FA rule: Super Admins and Managers must use an authenticator app; anyone who has enrolled
-- one (e.g. an Outlet Manager who opted in) must use it too. A session that has not passed
-- the second factor (JWT aal = 'aal1') gets auth_role() = null, so every policy below denies
-- it. Only its own profile row and outlet assignments stay readable, which the console needs
-- to send the person to the 2FA screen.
--
-- Speed: policies used to call per-row helpers (role lookup for every row). They now compare
-- against values wrapped in (select ...), which Postgres evaluates once per statement.

-- Helpers --------------------------------------------------------------------------------

create or replace function public.mfa_status()
returns table (required boolean, enrolled boolean, satisfied boolean)
language sql
stable
security definer
set search_path = public
as $$
  with s as (
    select
      exists (
        select 1 from public.profiles p
        where p.user_id = auth.uid() and p.role in ('super_admin', 'manager')
      ) as by_role,
      exists (
        select 1 from auth.mfa_factors f
        where f.user_id = auth.uid() and f.status = 'verified'
      ) as enrolled,
      coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' as aal2
  )
  select by_role or enrolled, enrolled, aal2 or not (by_role or enrolled) from s
$$;

-- The staff role of the caller, or null when they are not staff or have not passed 2FA.
create or replace function public.auth_role()
returns public.staff_role
language sql
stable
security definer
set search_path = public
as $$
  select p.role from public.profiles p
  where p.user_id = auth.uid()
    and (select m.satisfied from public.mfa_status() m)
$$;

-- Outlets the caller may see (empty when not staff or 2FA is pending).
create or replace function public.accessible_outlet_ids()
returns uuid[]
language sql
stable
security definer
set search_path = public
as $$
  select case public.auth_role()
    when 'super_admin' then (select coalesce(array_agg(o.id), '{}') from public.outlets o)
    when 'manager' then (select coalesce(array_agg(o.id), '{}') from public.outlets o)
    when 'outlet_manager' then (
      select coalesce(array_agg(om.outlet_id), '{}') from public.outlet_managers om where om.user_id = auth.uid()
    )
    else '{}'::uuid[]
  end
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.auth_role() is not null
$$;

-- Kept for compatibility; now 2FA-aware through auth_role().
create or replace function public.can_access_outlet(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target = any (public.accessible_outlet_ids())
$$;

create or replace function public.can_access_customer(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.auth_role() in ('super_admin', 'manager')
    or exists (
      select 1 from public.reviews r
      where r.customer_id = target and r.outlet_id = any (public.accessible_outlet_ids())
    )
$$;

revoke execute on function public.mfa_status(), public.accessible_outlet_ids() from public, anon;
grant execute on function public.mfa_status(), public.accessible_outlet_ids() to authenticated, service_role;

-- Policies ---------------------------------------------------------------------------------

drop policy outlets_select on public.outlets;
drop policy outlets_write on public.outlets;
create policy outlets_select on public.outlets for select to authenticated
  using (id = any ((select public.accessible_outlet_ids())::uuid[]));
create policy outlets_write on public.outlets for all to authenticated
  using ((select public.auth_role()) = 'super_admin') with check ((select public.auth_role()) = 'super_admin');

drop policy qr_select on public.qr_codes;
drop policy qr_write on public.qr_codes;
create policy qr_select on public.qr_codes for select to authenticated
  using (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]));
create policy qr_write on public.qr_codes for all to authenticated
  using ((select public.auth_role()) = 'super_admin') with check ((select public.auth_role()) = 'super_admin');

drop policy qr_scans_select on public.qr_scans;
create policy qr_scans_select on public.qr_scans for select to authenticated
  using (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]));

drop policy products_select on public.products;
drop policy products_write on public.products;
create policy products_select on public.products for select to authenticated
  using ((select public.auth_role()) is not null);
create policy products_write on public.products for all to authenticated
  using ((select public.auth_role()) = 'super_admin') with check ((select public.auth_role()) = 'super_admin');

drop policy questions_select on public.questions;
drop policy questions_write on public.questions;
create policy questions_select on public.questions for select to authenticated
  using (
    (select public.auth_role()) is not null
    and (outlet_id is null or outlet_id = any ((select public.accessible_outlet_ids())::uuid[]))
  );
create policy questions_write on public.questions for all to authenticated
  using ((select public.auth_role()) = 'super_admin') with check ((select public.auth_role()) = 'super_admin');

drop policy customers_select on public.customers;
create policy customers_select on public.customers for select to authenticated
  using (
    (select public.auth_role()) in ('super_admin', 'manager')
    or id in (
      select r.customer_id from public.reviews r
      where r.outlet_id = any ((select public.accessible_outlet_ids())::uuid[])
    )
  );

drop policy reviews_select on public.reviews;
drop policy reviews_update on public.reviews;
create policy reviews_select on public.reviews for select to authenticated
  using (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]));
create policy reviews_update on public.reviews for update to authenticated
  using (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]))
  with check (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]));

drop policy review_answers_select on public.review_answers;
create policy review_answers_select on public.review_answers for select to authenticated
  using (review_id in (select r.id from public.reviews r where r.outlet_id = any ((select public.accessible_outlet_ids())::uuid[])));

drop policy review_products_select on public.review_products;
create policy review_products_select on public.review_products for select to authenticated
  using (review_id in (select r.id from public.reviews r where r.outlet_id = any ((select public.accessible_outlet_ids())::uuid[])));

drop policy review_events_select on public.review_events;
drop policy review_events_insert on public.review_events;
create policy review_events_select on public.review_events for select to authenticated
  using (review_id in (select r.id from public.reviews r where r.outlet_id = any ((select public.accessible_outlet_ids())::uuid[])));
create policy review_events_insert on public.review_events for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and review_id in (select r.id from public.reviews r where r.outlet_id = any ((select public.accessible_outlet_ids())::uuid[]))
  );

drop policy profiles_select on public.profiles;
drop policy profiles_write on public.profiles;
drop policy profiles_self_update on public.profiles;
-- Own row stays readable before 2FA so the console can route to the 2FA screen.
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.auth_role()) in ('super_admin', 'manager'));
create policy profiles_write on public.profiles for all to authenticated
  using ((select public.auth_role()) = 'super_admin') with check ((select public.auth_role()) = 'super_admin');
create policy profiles_self_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid()) and (select public.auth_role()) is not null)
  with check (user_id = (select auth.uid()));

drop policy outlet_managers_select on public.outlet_managers;
drop policy outlet_managers_write on public.outlet_managers;
create policy outlet_managers_select on public.outlet_managers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.auth_role()) in ('super_admin', 'manager'));
create policy outlet_managers_write on public.outlet_managers for all to authenticated
  using ((select public.auth_role()) = 'super_admin') with check ((select public.auth_role()) = 'super_admin');

drop policy alerts_select on public.alerts;
drop policy alerts_update on public.alerts;
create policy alerts_select on public.alerts for select to authenticated
  using (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]));
create policy alerts_update on public.alerts for update to authenticated
  using (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]))
  with check (outlet_id = any ((select public.accessible_outlet_ids())::uuid[]) and acknowledged_by = (select auth.uid()));

drop policy alert_recipients_select on public.alert_recipients;
drop policy alert_recipients_write on public.alert_recipients;
create policy alert_recipients_select on public.alert_recipients for select to authenticated
  using (
    case when outlet_id is null
      then (select public.auth_role()) in ('super_admin', 'manager')
      else outlet_id = any ((select public.accessible_outlet_ids())::uuid[])
    end
  );
create policy alert_recipients_write on public.alert_recipients for all to authenticated
  using (
    case when outlet_id is null
      then (select public.auth_role()) = 'super_admin'
      else outlet_id = any ((select public.accessible_outlet_ids())::uuid[])
    end
  )
  with check (
    case when outlet_id is null
      then (select public.auth_role()) = 'super_admin'
      else outlet_id = any ((select public.accessible_outlet_ids())::uuid[])
    end
  );
