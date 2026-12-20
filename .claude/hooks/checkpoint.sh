#!/usr/bin/env bash
# PreCompact hook: commit and push a wip checkpoint before Claude Code compacts the conversation,
# so work is never lost when the context fills up. Never commits on main, never commits secrets, never blocks.
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
branch=$(git branch --show-current)
[ -z "$branch" ] && exit 0
if [ "$branch" = "main" ] || [ "$branch" = "master" ]; then
  echo "checkpoint: on $branch, not committing. Switch to the module branch." >&2; exit 0
fi
git add -A
if git diff --cached --name-only | grep -Eiq '(^|/)\.env|secret|\.keystore$|\.pem$|service[-_]role'; then
  git reset -q
  echo "checkpoint: a secret-looking file was staged; nothing committed. Check .gitignore." >&2; exit 0
fi
if git diff --cached --quiet; then exit 0; fi
git commit -q --no-verify -m "wip: auto checkpoint before context compaction ($(date '+%Y-%m-%d %H:%M'))" || exit 0
git push -q -u origin HEAD 2>/dev/null || echo "checkpoint: committed locally, push failed (no network or no remote)." >&2
exit 0
