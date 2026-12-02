-- Aggregates for list pages. security_invoker keeps RLS of the caller.

create view public.qr_code_stats with (security_invoker = true) as
select q.id, q.outlet_id, q.placement, q.label, q.token, q.is_active, q.scan_count, q.created_at,
       (select count(*) from public.reviews r where r.qr_id = q.id)::int as reviews
from public.qr_codes q;

create view public.outlet_stats with (security_invoker = true) as
select o.id,
       count(r.id)::int as reviews,
       round(avg(r.rating)::numeric, 2) as avg_rating,
       (count(r.id) filter (where r.rating <= 2 and r.status <> 'resolved'))::int as unresolved_negative,
       (count(r.id) filter (where r.created_at >= now() - interval '30 days'))::int as reviews_30d,
       round((avg(r.rating) filter (where r.created_at >= now() - interval '30 days'))::numeric, 2) as avg_rating_30d,
       max(r.created_at) as last_review_at,
       (select count(*) from public.qr_codes q where q.outlet_id = o.id and q.is_active)::int as active_qr
from public.outlets o
left join public.reviews r on r.outlet_id = o.id
group by o.id;

grant select on public.qr_code_stats, public.outlet_stats to authenticated;
