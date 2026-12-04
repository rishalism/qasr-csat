-- Optional per outlet: offer the Google review link only to guests who rated 4 or 5 stars.
-- Off by default. Google's review policy forbids selectively asking happy customers
-- ("review gating"), so turning this on risks Google removing reviews or flagging the
-- listing. The admin form says so next to the toggle.

alter table public.outlets
  add column google_positive_only boolean not null default false;
