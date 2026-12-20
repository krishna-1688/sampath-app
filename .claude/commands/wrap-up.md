---
description: End of session (or context/usage near 90%): check, record progress, commit and push to GitHub
---
Run this at the end of every session, and immediately when I say "wrap up", when the context warning or auto-compact
notice appears, or when `/context` shows about 90% used. Be quick and do not start new work.

1. Run `pnpm gate:task` (it adds `supabase db reset` + `supabase test db` and `deno test` when those folders changed).
   Report the result honestly with the failing test names if anything fails. Failing tests do not stop the commit
   (work must not be lost), but they decide how the commit is labelled in step 6.
2. Review the diff against the hard rules in CLAUDE.md and list any violations (secrets, RLS, direct writes to
   orders/slots/stock_moves, hard-coded strings or colours, edited applied migrations).
   **If a secret or `.env` file is staged, stop and tell me. Do not commit it.**
3. `docs/ROADMAP.md`: tick only tasks whose task gate fully passed this session; update the status line
   (current module, next task, last gate passed, today's date).
4. Append to `docs/SESSION_LOG.md`:
   ```
   ## YYYY-MM-DD HH:MM IST · <branch>
   Done: <task ids and one line each>
   Tests: gate:task ✅/❌ (<n> passed, <n> failed: names) · supabase test db ✅/❌/not run
   Open issues: <failing tests, blockers, open questions asked and not yet answered>
   Next: <task id + one line, or "finish <task id>: <what is left>">
   ```
5. If this session made a decision or added a library, add a `docs/DECISIONS.md` entry. If I answered an open
   question, mark it in `docs/OPEN_QUESTIONS.md`.
6. Commit and push to the current module branch (never to `main`):
   - all gates green and the task finished → `feat(<scope>): <what> (<task id>)` (or fix/chore/test/docs as fits)
   - unfinished or failing → `wip(<scope>): <what is done so far> (<task id>) [tests failing: <names>]`
   - `git add -A` then check `git status` once more for secrets before `git commit`; then `git push -u origin HEAD`.
   - If the push fails (no network, no remote), say so plainly and leave the commit in place.
7. Reply with: the commit hash, the branch, pushed yes/no, test results, and the next task.
