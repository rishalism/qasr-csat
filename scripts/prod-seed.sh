#!/usr/bin/env bash
# Load the catalog (outlets, QR codes, products, questions) and the demo reviews into a
# remote database. Never loads the demo staff logins (seeds/02_demo_staff.sql).
#   DATABASE_URL='postgresql://...' scripts/prod-seed.sh
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL to the Supabase connection string}"
cd "$(dirname "$0")/../supabase/seeds"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f 01_catalog.sql -f 03_demo_reviews.sql
echo "Seeded catalog and demo reviews."
