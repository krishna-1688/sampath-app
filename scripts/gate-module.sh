#!/usr/bin/env bash
# Module gate: clean install, fresh database, types must be up to date, then the task gate.
set -euo pipefail
cd "$(dirname "$0")/.."

pnpm i --frozen-lockfile
command -v supabase >/dev/null || { echo "FAIL: Supabase CLI not installed"; exit 1; }
supabase db reset
pnpm gen:types
if [ -n "$(git status --porcelain packages/shared/src/db.types.ts)" ]; then
  echo "FAIL: packages/shared/src/db.types.ts is out of date (run pnpm gen:types and commit)"
  git --no-pager diff --stat packages/shared/src/db.types.ts
  exit 1
fi
FORCE_DB=1 bash scripts/gate-task.sh
echo "GATE MODULE: PASS (now do the manual checks in the ROADMAP gate list)"
