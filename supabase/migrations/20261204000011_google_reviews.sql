-- Google reviews: after sending feedback, every guest (any rating) is offered a link to post
-- a review on the outlet's Google Business Profile. Google forbids asking only happy guests
-- ("review gating"), so the prompt is never conditional on the rating.
--
-- google_place_id: the outlet's Google Place ID; no ID means no Google prompt.
-- google_clicked_at: when the guest tapped through to Google. We cannot see whether they
-- actually posted, only that they opened Google's review form.

alter table public.outlets
  add column google_place_id text
    check (google_place_id ~ '^[A-Za-z0-9_-]{10,255}$');

alter table public.reviews
  add column google_clicked_at timestamptz;

-- Staff update grants on reviews stay limited to (status); only the server (service role)
-- records Google clicks.
