# Qasar Laban Feedback

QR-driven customer feedback for Qasar Laban outlets, plus a management console.

- **Customer flow** `/r/<qr-token>`: welcome, animated star rating, outlet-specific questions, name + mobile, thank you. Outlet and placement come from the QR code.
- **Admin console** `/admin`: dashboard, insights, reviews, alerts, customers, reports, outlets, QR codes, questions, products, team, with role-based access.

Stack: Next.js 16 (App Router, Cache Components), Tailwind v4, Motion, Supabase (Postgres, Auth, Storage, RLS), Recharts, Vitest, Playwright.

## Run locally

Requires Node 20.9+ and Docker.

```bash
npm install
npx supabase start          # local Postgres/Auth/Storage in Docker
npx supabase db reset       # migrations + seed data
cp .env.example .env.local  # fill from `npx supabase status`
npm run dev                 # http://localhost:3100
```

Seeded staff logins (password `qasar-demo-2026`):

| Email | Role |
|---|---|
| owner@qasarlaban.test | Super Admin |
| ops@qasarlaban.test | Manager (all outlets) |
| kochi@qasarlaban.test | Outlet Manager (Kochi only) |

Try the customer flow: http://localhost:3100/r/kochi-table (also `kochi-counter`, `kochi-takeaway`, `kochi-delivery`, `calicut-table`, `calicut-counter`, `calicut-takeaway`, `mlp-table`, `mlp-counter`, `mlp-delivery`).

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project |
| `NEXT_PUBLIC_SITE_URL` | Base URL printed into QR codes and alert emails |
| `NEXT_PUBLIC_BUSINESS_TZ` | Timezone for every date shown, filtered or exported (default `Asia/Kolkata`; the SQL functions in migration 0007 use the same zone) |
| `RESEND_API_KEY`, `ALERT_FROM_EMAIL` | Low-rating alert emails in production |
| `MAILPIT_URL` | Local alert emails; view them at http://127.0.0.1:54324 |

Without an email provider configured, alerts still appear in the console and the email is only logged.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3100 |
| `npm test` | Unit tests (question engine, sentiment, phone, exports, timezone), run with `TZ=UTC` like production |
| `npm run test:e2e` | Playwright: customer flow on iPhone + Pixel, admin on desktop |
| `npm run db:reset` | Re-apply migrations and seed |
| `npm run db:types` | Regenerate `src/lib/supabase/database.types.ts` |

## How it fits together

- `supabase/migrations/` schema, RLS (`can_access_outlet`), triggers (auto counter QR per outlet, low-rating alerts, scan counts), `dashboard_stats` RPC, stats views.
- `src/app/r/[token]/` customer page, flow state machine, submit server action (honeypot, timing check, per-IP and per-phone throttling, server-side answer validation, rule-based sentiment).
- `src/lib/questions/engine.ts` decides which questions show for an outlet, rating and earlier answers. Used by the customer flow, the server validator and the admin preview.
- `src/lib/sentiment/` rule-based sentiment and topic detection (English, Manglish, Malayalam, Arabic keywords) behind an `Analyzer` interface.
- `src/lib/qr/generate.ts` SVG, PNG and A6 PDF print cards.
- `src/app/admin/(console)/` console pages; mutations are server actions guarded by `requireRole` and RLS.

QR codes encode `NEXT_PUBLIC_SITE_URL/r/<token>`. Set that to the production domain **before printing**.

## Deploy (Vercel + Supabase)

1. **Supabase**: create a project (region `ap-south-1`, Mumbai), then
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push            # migrations
   npx supabase config push        # auth settings: public sign-up off, site URL
   DATABASE_URL='<session pooler connection string>' scripts/prod-seed.sh   # catalog + demo reviews, never demo staff
   SUPABASE_URL=<url> SUPABASE_SERVICE_ROLE_KEY=<key> node scripts/create-admin.mjs you@example.com "Your Name"
   ```
2. **Vercel**: import the repo (or `npx vercel link`), set the env vars from the table above for Production, deploy. `vercel.json` pins functions to Mumbai (`bom1`) next to the database.
3. Set `NEXT_PUBLIC_SITE_URL` to the final domain and redeploy **before printing QR codes**; the QR images encode it.
4. Optional: Resend for alert emails (verify a sending domain, then set `RESEND_API_KEY` and `ALERT_FROM_EMAIL`).

Free-tier notes: Vercel Hobby is for non-commercial use, so move to Pro when the business relies on it. Supabase Free pauses a project after a week with no activity and keeps no point-in-time backups.

## Brand assets still needed

No verified Qasar Laban brand files were found publicly, so these are placeholders:

- Logo: `src/components/brand/logo.tsx` is a placeholder Q mark + wordmark. Swap in the official SVG.
- Brand blue: `--brand`, `--brand-deep`, `--brand-soft` in `src/app/globals.css` (currently `#1a4bd1`).
- Dessert photos: drop files into `public/desserts/` (see the README there), or upload per product in Admin > Products. Until then the UI shows emoji tiles.

## Status

**Phase 1 (done):** customer flow, outlets, QR management, question builder (all 8 types, rating bands, show-if follow-ups, reorder, live preview), products, review management (notes, status, handling timeline), dashboard with filters, roles.

**Phase 2 (done):**
- Insights: top complaints with change vs previous period, what customers love, weekly complaint trend, complaints by outlet, quotes per topic.
- Alerts: every 1-2★ review raises an alert and emails the outlet's managers plus Managers/Super Admins who have email alerts on. Inbox with "I'm on it", aging (over a day, overdue at 3 days) and email status. Open negatives are flagged in the reviews list.
- Customers: searchable database with segments (repeat, unhappy, WhatsApp opt-in), full history, outlets visited, desserts tried, consent.
- Reports: outlet performance (incl. hours to resolve and scan conversion), monthly, product feedback, all reviews, customer list. Preview, then CSV or Excel. Customer contact export is Super Admin only; Managers get masked phone numbers in review exports. CSV cells are protected against spreadsheet formula injection.
- Team: add staff with a one-time temporary password, change role/outlets/email alerts, reset password, remove access. Account page for own profile, alerts and password.

**Phase 3 (next):** Malayalam and Arabic UI (question text is already stored per language), loyalty campaigns (never rating-gated), WhatsApp notifications for consenting customers.
