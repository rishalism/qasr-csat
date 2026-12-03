-- Alert email recipients configured in Settings, in addition to staff with email alerts on.
--   outlet_id null  -> receives low-rating alerts for every outlet (super admin manages)
--   outlet_id set   -> receives alerts for that outlet only (super admin, managers, and
--                      that outlet's own outlet managers manage)

create table public.alert_recipients (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid references public.outlets(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- One address per scope (case-insensitive); the all-outlets scope uses a sentinel uuid.
create unique index alert_recipients_scope_email_key
  on public.alert_recipients (coalesce(outlet_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(email));
create index alert_recipients_outlet_idx on public.alert_recipients (outlet_id);

alter table public.alert_recipients enable row level security;

create policy alert_recipients_select on public.alert_recipients for select to authenticated
  using (
    case when outlet_id is null
      then public.auth_role() in ('super_admin', 'manager')
      else public.can_access_outlet(outlet_id)
    end
  );

create policy alert_recipients_write on public.alert_recipients for all to authenticated
  using (
    case when outlet_id is null
      then public.auth_role() = 'super_admin'
      else public.can_access_outlet(outlet_id)
    end
  )
  with check (
    case when outlet_id is null
      then public.auth_role() = 'super_admin'
      else public.can_access_outlet(outlet_id)
    end
  );

revoke all on public.alert_recipients from anon, authenticated;
grant select, insert, delete on public.alert_recipients to authenticated;
