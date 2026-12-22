#!/usr/bin/env bash
# Puts the local test database back to the seeded baseline between Maestro flows, so a flow never
# sees ratings, favorites, reports or recipes another flow created. Only rows owned by the
# e2e personas (ids starting with "e2e") are touched; the catalog and seeded comment stay.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/../../.." && pwd)"
CONTAINER="${E2E_DB_CONTAINER:-suliv-local-test-postgres-1}"

docker exec -i "$CONTAINER" psql -U suliv_test -d suliv_test -q -v ON_ERROR_STOP=1 <<'SQL'
delete from comments_ratings where user_id like 'e2e%'
  or recipe_id in (select id from recipes where author_id like 'e2e%');
delete from favorites where user_id like 'e2e%'
  or recipe_id in (select id from recipes where author_id like 'e2e%');
delete from reports where reporter_user_id like 'e2e%';
delete from sync_operations where user_id like 'e2e%';
delete from rate_limit_events where user_id like 'e2e%';
delete from analytics_events where user_id like 'e2e%';
delete from user_allergies where user_id like 'e2e%';
delete from recipe_versions where recipe_id in (select id from recipes where author_id like 'e2e%');
delete from recipes where author_id like 'e2e%';
SQL

# Restores persona profiles and re-creates the seeded author recipes and their favorites.
(cd "$REPO_DIR/api" && node ../scripts/local-test-env.mjs api:seed-e2e >/dev/null)
