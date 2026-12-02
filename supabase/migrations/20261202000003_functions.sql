-- Triggers, throttling and analytics RPCs

-- Every new outlet gets a counter QR automatically
create or replace function public.tg_outlet_default_qr()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.qr_codes (outlet_id, placement, label)
  values (new.id, 'counter', 'Billing counter');
  return new;
end;
$$;
create trigger outlets_default_qr
  after insert on public.outlets
  for each row execute function public.tg_outlet_default_qr();

-- Keep questions.updated_at fresh
create or replace function public.tg_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger questions_touch
  before update on public.questions
  for each row execute function public.tg_touch_updated_at();

-- Scan counter
create or replace function public.tg_qr_scan_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.qr_codes set scan_count = scan_count + 1 where id = new.qr_id;
  return new;
end;
$$;
create trigger qr_scans_count
  after insert on public.qr_scans
  for each row execute function public.tg_qr_scan_count();

-- Low rating alerts + customer last seen
create or replace function public.tg_review_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.customers
    set last_seen_at = greatest(last_seen_at, new.created_at),
        first_seen_at = least(first_seen_at, new.created_at)
    where id = new.customer_id;
  if new.rating <= 2 then
    insert into public.alerts (review_id, outlet_id, kind, created_at)
    values (new.id, new.outlet_id, 'low_rating', new.created_at);
  end if;
  return new;
end;
$$;
create trigger reviews_after_insert
  after insert on public.reviews
  for each row execute function public.tg_review_after_insert();

-- Resolving a review acknowledges its alert
create or replace function public.tg_review_resolved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'resolved' and old.status is distinct from 'resolved' then
    new.resolved_at := now();
    new.resolved_by := auth.uid();
    update public.alerts
      set acknowledged_at = coalesce(acknowledged_at, now()),
          acknowledged_by = coalesce(acknowledged_by, auth.uid())
      where review_id = new.id;
  elsif new.status <> 'resolved' then
    new.resolved_at := null;
    new.resolved_by := null;
  end if;
  return new;
end;
$$;
create trigger reviews_resolved
  before update of status on public.reviews
  for each row execute function public.tg_review_resolved();

-- Fixed-window throttle used by the public submit action (service role only)
create or replace function public.hit_throttle(p_key text, p_window_seconds int, p_max int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n int;
begin
  insert into public.submit_throttle as t (key, window_start, hits)
  values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = t.hits + 1
  returning hits into n;
  delete from public.submit_throttle where window_start < now() - interval '1 day';
  return n <= p_max;
end;
$$;
revoke all on function public.hit_throttle(text, int, int) from public, anon, authenticated;

-- Dashboard analytics in one round trip. SECURITY INVOKER so RLS scopes data.
create or replace function public.dashboard_stats(
  p_outlet_ids uuid[],
  p_from timestamptz,
  p_to timestamptz
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  span interval := p_to - p_from;
  prev_from timestamptz := p_from - (p_to - p_from);
  bucket text := case when (p_to - p_from) > interval '120 days' then 'week' else 'day' end;
  result jsonb;
begin
  with
  scoped as (
    select r.* from reviews r
    where (p_outlet_ids is null or r.outlet_id = any(p_outlet_ids))
  ),
  cur as (select * from scoped where created_at >= p_from and created_at < p_to),
  prev as (select * from scoped where created_at >= prev_from and created_at < p_from),
  kpi_cur as (
    select count(*) as total,
           round(avg(rating)::numeric, 2) as avg_rating,
           count(distinct customer_id) as customers,
           count(*) filter (where rating = 5) as five_star,
           count(*) filter (where rating <= 2) as negative,
           count(*) filter (where rating <= 2 and status <> 'resolved') as unresolved_negative
    from cur
  ),
  kpi_prev as (
    select count(*) as total,
           round(avg(rating)::numeric, 2) as avg_rating,
           count(distinct customer_id) as customers,
           count(*) filter (where rating = 5) as five_star,
           count(*) filter (where rating <= 2) as negative
    from prev
  ),
  buckets as (
    select generate_series(date_trunc(bucket, p_from), date_trunc(bucket, p_to - interval '1 second'),
                           ('1 ' || bucket)::interval) as b
  ),
  series as (
    select bk.b,
           count(c.id) as reviews,
           round(avg(c.rating)::numeric, 2) as avg_rating,
           count(c.id) filter (where c.sentiment = 'positive') as positive,
           count(c.id) filter (where c.sentiment = 'neutral') as neutral,
           count(c.id) filter (where c.sentiment = 'negative') as negative
    from buckets bk
    left join cur c on date_trunc(bucket, c.created_at) = bk.b
    group by bk.b
  ),
  scans as (
    select bk.b, count(s.id) as scans
    from buckets bk
    left join qr_scans s
      on date_trunc(bucket, s.scanned_at) = bk.b
     and s.scanned_at >= p_from and s.scanned_at < p_to
     and (p_outlet_ids is null or s.outlet_id = any(p_outlet_ids))
    group by bk.b
  ),
  dist as (
    select g.r as rating, count(c.id) as n
    from generate_series(1, 5) g(r)
    left join cur c on c.rating = g.r
    group by g.r
  ),
  outlet_perf as (
    select o.id, o.name, o.city,
           count(c.id) as reviews,
           round(avg(c.rating)::numeric, 2) as avg_rating,
           count(c.id) filter (where c.rating <= 2) as negative,
           count(c.id) filter (where c.rating = 5) as five_star
    from outlets o
    left join cur c on c.outlet_id = o.id
    where (p_outlet_ids is null or o.id = any(p_outlet_ids))
    group by o.id
  ),
  product_perf as (
    select p.id, p.name->>'en' as name, p.emoji,
           count(c.id) as mentions,
           round(avg(c.rating)::numeric, 2) as avg_rating,
           count(c.id) filter (where c.rating >= 4) as positive,
           count(c.id) filter (where c.rating <= 2) as negative
    from products p
    join review_products rp on rp.product_id = p.id
    join cur c on c.id = rp.review_id
    group by p.id
  ),
  placement_perf as (
    select placement, count(*) as reviews, round(avg(rating)::numeric, 2) as avg_rating
    from cur group by placement
  )
  select jsonb_build_object(
    'bucket', bucket,
    'kpis', (select to_jsonb(k) from kpi_cur k),
    'previous', (select to_jsonb(k) from kpi_prev k),
    'active_outlets', (select count(*) from outlets o
                        where o.is_active and (p_outlet_ids is null or o.id = any(p_outlet_ids))),
    'series', coalesce((select jsonb_agg(jsonb_build_object(
        'date', s.b, 'reviews', s.reviews, 'avg_rating', s.avg_rating,
        'positive', s.positive, 'neutral', s.neutral, 'negative', s.negative,
        'scans', sc.scans) order by s.b)
      from series s join scans sc on sc.b = s.b), '[]'::jsonb),
    'distribution', (select jsonb_agg(jsonb_build_object('rating', rating, 'count', n) order by rating) from dist),
    'outlets', coalesce((select jsonb_agg(to_jsonb(o) order by o.avg_rating desc nulls last) from outlet_perf o), '[]'::jsonb),
    'products', coalesce((select jsonb_agg(to_jsonb(p) order by p.mentions desc) from product_perf p), '[]'::jsonb),
    'placements', coalesce((select jsonb_agg(to_jsonb(p)) from placement_perf p), '[]'::jsonb),
    'total_scans', (select coalesce(sum(scans), 0) from scans)
  ) into result;
  return result;
end;
$$;
grant execute on function public.dashboard_stats(uuid[], timestamptz, timestamptz) to authenticated;
