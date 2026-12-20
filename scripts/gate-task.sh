#!/usr/bin/env bash
# Task gate (ROADMAP "The test gates"). FORCE_DB=1 forces the database steps.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== typecheck + lint + unit tests =="
pnpm check

changed() {
  {
    git diff --name-only main...HEAD 2>/dev/null || true
    git diff --name-only
    git diff --name-only --cached
    git ls-files --others --exclude-standard
  } | sort -u
}
files="$(changed)"

need_db=0; need_fn=0
if [ "${FORCE_DB:-0}" = "1" ] || echo "$files" | grep -q '^supabase/'; then need_db=1; fi
if echo "$files" | grep -q '^supabase/functions/'; then need_fn=1; fi

if [ "$need_db" = "1" ]; then
  command -v supabase >/dev/null || { echo "FAIL: supabase/ changed but the Supabase CLI is not installed"; exit 1; }
  echo "== supabase db reset + test db =="
  supabase db reset
  supabase test db
fi
if [ "$need_fn" = "1" ]; then
  command -v deno >/dev/null || { echo "FAIL: supabase/functions/ changed but deno is not installed"; exit 1; }
  echo "== deno test =="
  deno test supabase/functions
fi
echo "GATE TASK: PASS"
