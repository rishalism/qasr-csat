-- Qasar Laban feedback platform: core schema

create extension if not exists pgcrypto;

-- Enums -------------------------------------------------------------------
create type public.qr_placement as enum ('table', 'counter', 'takeaway', 'delivery', 'other');
create type public.question_type as enum (
  'single', 'multi', 'emoji', 'stars', 'yes_no', 'short_text', 'long_text', 'products'
);
create type public.review_status as enum ('new', 'in_review', 'resolved');
create type public.sentiment as enum ('positive', 'neutral', 'negative');
create type public.staff_role as enum ('super_admin', 'manager', 'outlet_manager');
create type public.review_event_kind as enum ('note', 'status_change', 'contacted');

-- Short URL-safe token for QR codes (no ambiguous chars)
create or replace function public.gen_qr_token(len int default 10)
returns text
language plpgsql
volatile
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  result text := '';
  i int;
begin
  for i in 1..len loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return result;
end;
$$;

-- Outlets -----------------------------------------------------------------
create table public.outlets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  city text not null,
  address text,
  phone text,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- QR codes ----------------------------------------------------------------
create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  placement public.qr_placement not null default 'counter',
  label text,
  token text not null unique default public.gen_qr_token(10),
  is_active boolean not null default true,
  scan_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index qr_codes_outlet_idx on public.qr_codes(outlet_id);

create table public.qr_scans (
  id bigint generated always as identity primary key,
  qr_id uuid not null references public.qr_codes(id) on delete cascade,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  scanned_at timestamptz not null default now(),
  ua_hash text
);
create index qr_scans_outlet_time_idx on public.qr_scans(outlet_id, scanned_at);

-- Products ----------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name jsonb not null,                -- {"en": "...", "ml": "...", "ar": "..."}
  category text,
  emoji text,
  image_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint products_name_en check (name ? 'en' and length(name->>'en') > 0)
);

-- Questions ---------------------------------------------------------------
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid references public.outlets(id) on delete cascade, -- null = all outlets
  type public.question_type not null,
  prompt jsonb not null,             -- {"en": "...", ...}
  options jsonb not null default '[]'::jsonb, -- [{id, label:{en..}, emoji?, polarity?, topic?}]
  is_required boolean not null default false,
  is_enabled boolean not null default true,
  sort_order integer not null default 0,
  rating_min smallint not null default 1 check (rating_min between 1 and 5),
  rating_max smallint not null default 5 check (rating_max between 1 and 5),
  show_if jsonb,                     -- {question_id, op: equals|includes|not_equals, value}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_rating_band check (rating_min <= rating_max),
  constraint questions_prompt_en check (prompt ? 'en' and length(prompt->>'en') > 0)
);
create index questions_outlet_idx on public.questions(outlet_id);

-- Customers ---------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  phone_e164 text not null unique,
  name text not null,
  email text,
  consent_marketing boolean not null default false,
  consent_whatsapp boolean not null default false,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index customers_name_idx on public.customers using gin (to_tsvector('simple', name));

-- Reviews -----------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets(id) on delete restrict,
  qr_id uuid references public.qr_codes(id) on delete set null,
  placement public.qr_placement not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  sentiment public.sentiment not null default 'neutral',
  topics text[] not null default '{}',
  status public.review_status not null default 'new',
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index reviews_outlet_time_idx on public.reviews(outlet_id, created_at desc);
create index reviews_customer_idx on public.reviews(customer_id);
create index reviews_rating_idx on public.reviews(rating);
create index reviews_status_idx on public.reviews(status);

create table public.review_answers (
  id bigint generated always as identity primary key,
  review_id uuid not null references public.reviews(id) on delete cascade,
  question_id uuid references public.questions(id) on delete set null,
  question_snapshot jsonb not null,  -- {type, prompt, options}
  value jsonb not null
);
create index review_answers_review_idx on public.review_answers(review_id);
create index review_answers_question_idx on public.review_answers(question_id);

create table public.review_products (
  review_id uuid not null references public.reviews(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  primary key (review_id, product_id)
);
create index review_products_product_idx on public.review_products(product_id);

create table public.review_events (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  kind public.review_event_kind not null,
  body text,
  from_status public.review_status,
  to_status public.review_status,
  created_at timestamptz not null default now()
);
create index review_events_review_idx on public.review_events(review_id, created_at);

-- Staff -------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  role public.staff_role not null default 'outlet_manager',
  phone text,
  notify_email boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.outlet_managers (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  primary key (user_id, outlet_id)
);

-- Alerts ------------------------------------------------------------------
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  outlet_id uuid not null references public.outlets(id) on delete cascade,
  kind text not null default 'low_rating',
  created_at timestamptz not null default now(),
  acknowledged_by uuid references auth.users(id) on delete set null,
  acknowledged_at timestamptz
);
create index alerts_outlet_idx on public.alerts(outlet_id, created_at desc);

-- Submission rate limiting (server-side only) --------------------------------
create table public.submit_throttle (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);
