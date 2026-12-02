-- Product photos bucket (public read; writes go through server actions with the service role)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create view public.product_stats with (security_invoker = true) as
select p.id,
       count(r.id)::int as mentions,
       round(avg(r.rating)::numeric, 2) as avg_rating,
       (count(r.id) filter (where r.rating >= 4))::int as loved,
       (count(r.id) filter (where r.rating <= 2))::int as disliked
from public.products p
left join public.review_products rp on rp.product_id = p.id
left join public.reviews r on r.id = rp.review_id
group by p.id;

grant select on public.product_stats to authenticated;
