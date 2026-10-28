#!/usr/bin/env bash
# Stops what local-up.sh started. Leaves the Postgres container and its data alone.
APP_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
PID_FILE="$APP_DIR/e2e-results/auth-stub.pid"

[[ -f "$PID_FILE" ]] && kill "$(cat "$PID_FILE")" 2>/dev/null && rm -f "$PID_FILE"
pkill -f "nest start" 2>/dev/null || true
pkill -f "dist/src/main" 2>/dev/null || true
echo "stopped auth stub and API"
