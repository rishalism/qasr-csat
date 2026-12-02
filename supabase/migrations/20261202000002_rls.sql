-- Row Level Security: staff roles
-- super_admin: everything. manager: all outlets (read + review handling).
-- outlet_manager: only assigned outlets.
-- Customers (anonymous) never touch tables directly. The QR flow runs through
-- server actions using the service-role key after validating the QR token.

create or replace function public.auth_role()
returns public.staff_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where user_id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where user_id = auth.uid())
$$;

create or replace function public.can_access_outlet(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case public.auth_role()
    when 'super_admin' then true
    when 'manager' then true
    when 'outlet_manager' then exists (
      select 1 from public.outlet_managers om
      where om.user_id = auth.uid() and om.outlet_id = target
    )
    else false
  end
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
      where r.customer_id = target and public.can_access_outlet(r.outlet_id)
    )
$$;

alter table public.outlets enable row level security;
alter table public.qr_codes enable row level security;
alter table public.qr_scans enable row level security;
alter table public.products enable row level security;
alter table public.questions enable row level security;
alter table public.customers enable row level security;
alter table public.reviews enable row level security;
alter table public.review_answers enable row level security;
alter table public.review_products enable row level security;
alter table public.review_events enable row level security;
alter table public.profiles enable row level security;
alter table public.outlet_managers enable row level security;
alter table public.alerts enable row level security;
alter table public.submit_throttle enable row level security;

-- Outlets
create policy outlets_select on public.outlets for select to authenticated
  using (public.can_access_outlet(id));
create policy outlets_write on public.outlets for all to authenticated
  using (public.auth_role() = 'super_admin') with check (public.auth_role() = 'super_admin');

-- QR codes
create policy qr_select on public.qr_codes for select to authenticated
  using (public.can_access_outlet(outlet_id));
create policy qr_write on public.qr_codes for all to authenticated
  using (public.auth_role() = 'super_admin') with check (public.auth_role() = 'super_admin');

create policy qr_scans_select on public.qr_scans for select to authenticated
  using (public.can_access_outlet(outlet_id));

-- Products: every staff member can read; super_admin writes
create policy products_select on public.products for select to authenticated
  using (public.is_staff());
create policy products_write on public.products for all to authenticated
  using (public.auth_role() = 'super_admin') with check (public.auth_role() = 'super_admin');

-- Questions: staff read global + their outlets; super_admin writes
create policy questions_select on public.questions for select to authenticated
  using (public.is_staff() and (outlet_id is null or public.can_access_outlet(outlet_id)));
create policy questions_write on public.questions for all to authenticated
  using (public.auth_role() = 'super_admin') with check (public.auth_role() = 'super_admin');

-- Customers (PII): only staff who can see one of their reviews
create policy customers_select on public.customers for select to authenticated
  using (public.can_access_customer(id));

-- Reviews: read + status updates within scope
create policy reviews_select on public.reviews for select to authenticated
  using (public.can_access_outlet(outlet_id));
create policy reviews_update on public.reviews for update to authenticated
  using (public.can_access_outlet(outlet_id)) with check (public.can_access_outlet(outlet_id));

create policy review_answers_select on public.review_answers for select to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and public.can_access_outlet(r.outlet_id)));
create policy review_products_select on public.review_products for select to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and public.can_access_outlet(r.outlet_id)));

create policy review_events_select on public.review_events for select to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and public.can_access_outlet(r.outlet_id)));
create policy review_events_insert on public.review_events for insert to authenticated
  with check (
    actor_id = auth.uid()
    and exists (select 1 from public.reviews r where r.id = review_id and public.can_access_outlet(r.outlet_id))
  );

-- Profiles: read own + super_admin reads all; super_admin manages
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = auth.uid() or public.auth_role() in ('super_admin', 'manager'));
create policy profiles_write on public.profiles for all to authenticated
  using (public.auth_role() = 'super_admin') with check (public.auth_role() = 'super_admin');

create policy outlet_managers_select on public.outlet_managers for select to authenticated
  using (user_id = auth.uid() or public.auth_role() in ('super_admin', 'manager'));
create policy outlet_managers_write on public.outlet_managers for all to authenticated
  using (public.auth_role() = 'super_admin') with check (public.auth_role() = 'super_admin');

-- Alerts
create policy alerts_select on public.alerts for select to authenticated
  using (public.can_access_outlet(outlet_id));
create policy alerts_update on public.alerts for update to authenticated
  using (public.can_access_outlet(outlet_id)) with check (public.can_access_outlet(outlet_id));

-- submit_throttle: no policies -> service role only.

-- Lock anon out explicitly (RLS already denies, this removes grants too)
revoke all on all tables in schema public from anon;
