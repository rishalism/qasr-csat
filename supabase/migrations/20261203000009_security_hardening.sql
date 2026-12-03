-- Security hardening (audit 2026-12-03)

-- 1. Reviews: staff may only change the workflow status. Previously any column of an
--    in-scope review was writable, so a staff member could re-point customer_id at another
--    customer and, through can_access_customer(), read that customer's contact details.
--    It also allowed editing a customer's rating or comment.
revoke update on public.reviews from authenticated;
grant update (status) on public.reviews to authenticated;

-- 2. Alerts: only the acknowledgement may change, and only as yourself.
revoke update on public.alerts from authenticated;
grant update (acknowledged_at, acknowledged_by) on public.alerts to authenticated;
drop policy if exists alerts_update on public.alerts;
create policy alerts_update on public.alerts for update to authenticated
  using (public.can_access_outlet(outlet_id))
  with check (public.can_access_outlet(outlet_id) and acknowledged_by = auth.uid());

-- 3. Anonymous (signed-out) API callers get nothing: no tables, views or functions.
--    The customer QR flow runs server-side with the service role, never as anon.
--    Views and functions created after the original lock-out inherited default grants.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;

-- 4. Functions: Postgres grants EXECUTE to PUBLIC by default, which anon inherits, so
--    revoking from anon alone is not enough. Revoke from PUBLIC and grant back only what
--    signed-in staff need (RLS helpers, analytics, QR token default). Trigger functions
--    need no grant: triggers fire regardless of the caller's EXECUTE privilege.
revoke execute on all functions in schema public from public;
alter default privileges in schema public revoke execute on functions from public;
grant execute on all functions in schema public to service_role;
revoke execute on function public.hit_throttle(text, int, int) from authenticated;
grant execute on function
  public.auth_role(),
  public.is_staff(),
  public.can_access_outlet(uuid),
  public.can_access_customer(uuid),
  public.gen_qr_token(int),
  public.dashboard_stats(uuid[], timestamptz, timestamptz),
  public.report_outlet_performance(uuid[], timestamptz, timestamptz),
  public.report_monthly(uuid[], timestamptz, timestamptz),
  public.report_products(uuid[], timestamptz, timestamptz),
  public.insight_topics(uuid[], timestamptz, timestamptz)
to authenticated;
revoke execute on function
  public.tg_outlet_default_qr(),
  public.tg_qr_scan_count(),
  public.tg_review_after_insert(),
  public.tg_review_resolved(),
  public.tg_touch_updated_at()
from authenticated;
