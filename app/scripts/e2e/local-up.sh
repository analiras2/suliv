#!/usr/bin/env bash
# Brings up the whole E2E backend on this machine: test Postgres, migrations, seed,
# the local Supabase Auth stub and the API. Then mints the persona tokens.
# Stop everything with scripts/e2e/local-down.sh.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
REPO_DIR="$(cd "$APP_DIR/.." && pwd)"
RUN_DIR="$APP_DIR/e2e-results"
mkdir -p "$RUN_DIR"

docker compose -f "$REPO_DIR/docker-compose.test.yml" up -d --wait
(cd "$REPO_DIR/api" && npm run db:migrate:test && npm run db:seed:test)

nohup node "$APP_DIR/scripts/e2e/local-auth-server.mjs" >"$RUN_DIR/auth-stub.log" 2>&1 &
echo $! >"$RUN_DIR/auth-stub.pid"

(cd "$REPO_DIR/api" && nohup npm run start:test >"$RUN_DIR/api.log" 2>&1 &)
until grep -q "successfully started" "$RUN_DIR/api.log" 2>/dev/null; do sleep 2; done

(cd "$APP_DIR" && node scripts/e2e/mint-tokens.mjs >.maestro/.env.e2e)

cat <<'EOF'

E2E backend ready (API :3000, auth stub :54431, Postgres :54329).
Start the app against it in another terminal:
  iOS simulator : EXPO_PUBLIC_SUPABASE_URL=http://localhost:54431 EXPO_PUBLIC_SUPABASE_ANON_KEY=local EXPO_PUBLIC_API_URL=http://localhost:3000 npx expo start
  Android       : same, with 10.0.2.2 instead of localhost in the two URLs
Then: npm run e2e:smoke
EOF
