#!/usr/bin/env bash
# Applies every migration to a throwaway local Postgres (same major version as Supabase: 17)
# with a minimal Supabase shim (roles, auth schema, default privileges), then runs the SQL
# tests in packages/db/tests. No Docker required.
#
#   pnpm db:test                # from the repo root
#   PGBIN=/path/to/bin pnpm db:test
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# Prefer Postgres 17 (Supabase's version), else the newest installed server.
if [[ -z "${PGBIN:-}" ]]; then
  if [[ -x /usr/lib/postgresql/17/bin/initdb ]]; then
    PGBIN=/usr/lib/postgresql/17/bin
  else
    PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"
  fi
fi
PORT="${PGPORT_TEST:-54329}"

if [[ ! -x "$PGBIN/initdb" ]]; then
  echo "Postgres server binaries not found in $PGBIN (set PGBIN)." >&2
  exit 1
fi

TMP="$(mktemp -d)"
cleanup() {
  "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

"$PGBIN/initdb" -D "$TMP/data" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null
"$PGBIN/pg_ctl" -D "$TMP/data" -l "$TMP/postgres.log" -w \
  -o "-p $PORT -k $TMP -c listen_addresses=''" start >/dev/null

PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h "$TMP" -p "$PORT" -U postgres -d postgres)

"${PSQL[@]}" -f "$ROOT/tests/supabase-shim.sql"

for migration in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ migrate $(basename "$migration")"
  "${PSQL[@]}" -f "$migration"
done

for test in "$ROOT"/tests/*.test.sql; do
  echo "→ test    $(basename "$test")"
  "${PSQL[@]}" -f "$test" >/dev/null # failures are reported on stderr
done

echo "✓ All database tests passed."
