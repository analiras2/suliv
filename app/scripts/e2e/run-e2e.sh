#!/usr/bin/env bash
# Runs the Maestro E2E suite by profile.
#
#   scripts/e2e/run-e2e.sh smoke      fast gate (~minutes): login, session, feed, tabs, settings
#   scripts/e2e/run-e2e.sh online     every flow that needs no airplane mode, minus destructive/slow
#   scripts/e2e/run-e2e.sh offline    flows using setAirplaneMode (Android emulator only)
#   scripts/e2e/run-e2e.sh destructive  sign-out + account deletion (burn their token pairs)
#   scripts/e2e/run-e2e.sh slow       real-time timers
#   scripts/e2e/run-e2e.sh full       online, then offline, then slow, then destructive
#   scripts/e2e/run-e2e.sh area:<tag> a single feature area (auth, feed, cook, ...)
#
# Token pairs come from the environment (see scripts/e2e/mint-tokens.mjs) or
# from app/.maestro/.env.e2e (git-ignored), one KEY=value per line.
set -euo pipefail

cd "$(dirname "$0")/../.."
PROFILE="${1:-smoke}"
RESULTS_DIR="e2e-results"
ENV_FILE=".maestro/.env.e2e"

REQUIRED_PREFIXES=(PERSISTED MAGIC_LINK OAUTH SETTINGS THEME ONBOARDING EMPTY_CATALOG RECIPE_AUTHOR SIGN_OUT DELETE)

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

missing=()
for prefix in "${REQUIRED_PREFIXES[@]}"; do
  for suffix in ACCESS_TOKEN REFRESH_TOKEN; do
    name="${prefix}_${suffix}"
    [[ -n "${!name:-}" ]] || missing+=("$name")
  done
done
if ((${#missing[@]} > 0)) && [[ "$PROFILE" != "smoke" ]]; then
  echo "Missing token variables: ${missing[*]}" >&2
  echo "Run: node scripts/e2e/mint-tokens.mjs > $ENV_FILE" >&2
  exit 2
fi

command -v maestro >/dev/null || { echo "maestro CLI not found (https://maestro.dev)" >&2; exit 2; }

mkdir -p "$RESULTS_DIR"

# Maestro only forwards MAESTRO_-prefixed shell vars, so pass the flow variables with -e.
# APP_ID defaults to the local development build; use host.exp.Exponent only for Expo Go
# flows that do not rely on the suliv:// scheme.
APP_ID="${APP_ID:-com.anonymous.suliv}"
MAESTRO_ENV_ARGS=(-e "APP_ID=$APP_ID")
for prefix in "${REQUIRED_PREFIXES[@]}"; do
  for suffix in ACCESS_TOKEN REFRESH_TOKEN; do
    name="${prefix}_${suffix}"
    [[ -n "${!name:-}" ]] && MAESTRO_ENV_ARGS+=(-e "$name=${!name}")
  done
done

run_tags() {
  local label="$1" include="$2" exclude="${3:-}"
  local args=(test "${MAESTRO_ENV_ARGS[@]}" .maestro/ --format junit --output "$RESULTS_DIR/$label.xml" --include-tags "$include")
  [[ -n "$exclude" ]] && args+=(--exclude-tags "$exclude")
  maestro "${args[@]}"
}

case "$PROFILE" in
  smoke) run_tags smoke smoke ;;
  online) run_tags online online destructive,slow,empty-catalog ;;
  offline) run_tags offline offline ;;
  destructive) run_tags destructive destructive ;;
  slow) run_tags slow slow ;;
  full)
    status=0
    run_tags online online destructive,slow,empty-catalog || status=1
    run_tags offline offline || status=1
    run_tags slow slow || status=1
    run_tags destructive destructive || status=1
    exit "$status"
    ;;
  area:*) run_tags "${PROFILE#area:}" "${PROFILE#area:}" ;;
  *) echo "Unknown profile: $PROFILE" >&2; exit 2 ;;
esac
