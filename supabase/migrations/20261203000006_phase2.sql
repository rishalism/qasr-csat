-- Phase 2: customers, insights, reports, alert emails, self-service profile

-- Customers with aggregates (RLS of the caller applies to both tables)
create view public.customer_stats with (security_invoker = true) as
select c.id, c.name, c.phone_e164, c.email, c.consent_whatsapp, c.consent_marketing,
       count(r.id)::int as reviews,
       round(avg(r.rating)::numeric, 2) as avg_rating,
       (count(r.id) filter (where r.rating <= 2))::int as negative,
       min(r.created_at) as first_review_at,
       max(r.created_at) as last_review_at,
       coalesce(array_agg(distinct o.name) filter (where o.name is not null), '{}') as outlets
from public.customers c
join public.reviews r on r.customer_id = c.id
left join public.outlets o on o.id = r.outlet_id
group by c.id;
grant select on public.customer_stats to authenticated;

-- Alert email bookkeeping
alter table public.alerts add column notified_at timestamptz, add column notified_count int not null default 0;

-- Staff may edit their own name, phone and email preference, never their role.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, notify_email) on public.profiles to authenticated;
create policy profiles_self_update on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Reports ---------------------------------------------------------------
create or replace function public.report_outlet_performance(p_outlet_ids uuid[], p_from timestamptz, p_to timestamptz)
returns table (
  outlet text, city text, reviews int, avg_rating numeric, five_star int, negative int, negative_pct numeric,
  positive_sentiment int, neutral_sentiment int, negative_sentiment int,
  negative_resolved int, avg_resolution_hours numeric, scans int, conversion_pct numeric
)
language sql stable security invoker set search_path = public as $$
  select o.name, o.city,
         count(r.id)::int,
         round(avg(r.rating)::numeric, 2),
         (count(r.id) filter (where r.rating = 5))::int,
         (count(r.id) filter (where r.rating <= 2))::int,
         round(100.0 * count(r.id) filter (where r.rating <= 2) / nullif(count(r.id), 0), 1),
         (count(r.id) filter (where r.sentiment = 'positive'))::int,
         (count(r.id) filter (where r.sentiment = 'neutral'))::int,
         (count(r.id) filter (where r.sentiment = 'negative'))::int,
         (count(r.id) filter (where r.rating <= 2 and r.status = 'resolved'))::int,
         round((avg(extract(epoch from (r.resolved_at - r.created_at)) / 3600) filter (where r.rating <= 2 and r.resolved_at is not null))::numeric, 1),
         (select count(*)::int from qr_scans s where s.outlet_id = o.id and s.scanned_at >= p_from and s.scanned_at < p_to),
         round(100.0 * count(r.id) / nullif((select count(*) from qr_scans s where s.outlet_id = o.id and s.scanned_at >= p_from and s.scanned_at < p_to), 0), 1)
  from outlets o
  left join reviews r on r.outlet_id = o.id and r.created_at >= p_from and r.created_at < p_to
  where p_outlet_ids is null or o.id = any(p_outlet_ids)
  group by o.id
  order by avg(r.rating) desc nulls last;
$$;

create or replace function public.report_monthly(p_outlet_ids uuid[], p_from timestamptz, p_to timestamptz)
returns table (
  month date, outlet text, reviews int, avg_rating numeric, five_star int, negative int,
  positive_sentiment int, neutral_sentiment int, negative_sentiment int, customers int
)
language sql stable security invoker set search_path = public as $$
  select date_trunc('month', r.created_at)::date, o.name,
         count(*)::int, round(avg(r.rating)::numeric, 2),
         (count(*) filter (where r.rating = 5))::int,
         (count(*) filter (where r.rating <= 2))::int,
         (count(*) filter (where r.sentiment = 'positive'))::int,
         (count(*) filter (where r.sentiment = 'neutral'))::int,
         (count(*) filter (where r.sentiment = 'negative'))::int,
         count(distinct r.customer_id)::int
  from reviews r join outlets o on o.id = r.outlet_id
  where r.created_at >= p_from and r.created_at < p_to
    and (p_outlet_ids is null or r.outlet_id = any(p_outlet_ids))
  group by 1, 2
  order by 1 desc, 2;
$$;

create or replace function public.report_products(p_outlet_ids uuid[], p_from timestamptz, p_to timestamptz)
returns table (
  product text, category text, mentions int, avg_rating numeric, loved int, disliked int, loved_pct numeric, top_complaints text
)
language sql stable security invoker set search_path = public as $$
  with base as (
    select p.id, p.name->>'en' as name, p.category, r.rating, r.topics
    from products p
    join review_products rp on rp.product_id = p.id
    join reviews r on r.id = rp.review_id
    where r.created_at >= p_from and r.created_at < p_to
      and (p_outlet_ids is null or r.outlet_id = any(p_outlet_ids))
  ),
  complaints as (
    select id, string_agg(topic || ' (' || n || ')', ', ' order by n desc) as top
    from (
      select id, t.topic, count(*) as n,
             row_number() over (partition by id order by count(*) desc) as rk
      from base, unnest(topics) as t(topic)
      where rating <= 3
      group by id, t.topic
    ) x where rk <= 3
    group by id
  )
  select b.name, b.category, count(*)::int, round(avg(b.rating)::numeric, 2),
         (count(*) filter (where b.rating >= 4))::int,
         (count(*) filter (where b.rating <= 2))::int,
         round(100.0 * count(*) filter (where b.rating >= 4) / nullif(count(*), 0), 1),
         c.top
  from base b left join complaints c on c.id = b.id
  group by b.id, b.name, b.category, c.top
  order by count(*) desc;
$$;

-- Insights: topic counts by outlet, week and side (complaint = 1-3 stars, praise = 4-5)
create or replace function public.insight_topics(p_outlet_ids uuid[], p_from timestamptz, p_to timestamptz)
returns table (topic text, outlet_id uuid, week date, complaint boolean, n int)
language sql stable security invoker set search_path = public as $$
  select t.topic, r.outlet_id, date_trunc('week', r.created_at)::date, r.rating <= 3, count(*)::int
  from reviews r, unnest(r.topics) as t(topic)
  where r.created_at >= p_from and r.created_at < p_to
    and (p_outlet_ids is null or r.outlet_id = any(p_outlet_ids))
  group by 1, 2, 3, 4;
$$;

grant execute on function public.report_outlet_performance(uuid[], timestamptz, timestamptz) to authenticated;
grant execute on function public.report_monthly(uuid[], timestamptz, timestamptz) to authenticated;
grant execute on function public.report_products(uuid[], timestamptz, timestamptz) to authenticated;
grant execute on function public.insight_topics(uuid[], timestamptz, timestamptz) to authenticated;
