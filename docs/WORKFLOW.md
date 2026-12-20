# WORKFLOW: building with Claude Code

The goal: at any moment you can answer **"where are we, what changed, what's next, what is still undecided"** by opening four files,
and nothing is ever lost because every session ends with a commit pushed to GitHub.

| Question | File |
|---|---|
| Where are we? What's next? | `docs/ROADMAP.md` (status line + first unchecked task) |
| What happened recently? | `docs/SESSION_LOG.md` (last entries) |
| Why is it built this way / what changed? | `docs/DECISIONS.md` |
| What is not decided yet? | `docs/OPEN_QUESTIONS.md` |
| How is it built? | `docs/ARCHITECTURE.md` |
| What does it do for users? | Spec page and screen designs (links in CLAUDE.md) |

---

## The three rules
1. **Docs first, ask don't assume.** Claude builds only what the docs say. A gap or a contradiction becomes a question
   to you (and a row in OPEN_QUESTIONS), never a guess.
2. **Tests first.** Each task lists its tests, edge cases included. Claude writes them, shows them failing, then writes
   the code, then shows them passing.
3. **Commit and push often.** After each task gate, at the end of each session, and as soon as context or usage nears 90%.

---

## The session loop (every time you sit down)

1. `git pull`. Be on the module branch (`git switch m7-checkout`, or `git switch -c m7-checkout` for a new module).
2. Open Claude Code in the repo root. Run **`/next-task`**. It reads the roadmap, log and open questions, names the task,
   lists the questions it needs answered, and proposes a tests-first plan.
3. Answer its questions. Read the plan. Push back now, not after 20 files change. Approve.
4. It writes the tests, runs them **red**, implements, runs them **green**.
5. Run **`/gate`** (task gate). For screens, also try it yourself: admin in the browser, mobile on your phone (dev build).
   Claude can't see your phone.
6. Gate green → Claude commits `feat(scope): … (M7.4)` and pushes. Next task, or stop.
7. End of session → **`/wrap-up`**: runs the checks, ticks the roadmap, writes the session log, commits and pushes.

Keep sessions to **one task**. Use `/clear` between tasks so old context doesn't leak in.

### When context or usage gets close to the limit (about 90%)
- Watch the context meter (or type `/context`). Near 90%, or when you see the "context low" / auto-compact notice, or a
  usage-limit warning, type **`/wrap-up`** straight away. It commits unfinished work as `wip(...)` with the failing tests
  named, pushes it, and writes "Next: finish M7.4: …" in the log.
- Safety net: if Claude Code compacts the conversation anyway, the `PreCompact` hook (`.claude/hooks/checkpoint.sh`)
  commits and pushes a `wip: auto checkpoint` first. It never commits on `main` and refuses to commit `.env` or key files.
- Next time: `/clear`, then `/next-task`. It picks up from the log.

---

## Gates: nothing moves on until the tests pass

- **Task gate** (`/gate` or `pnpm gate:task`): typecheck, lint, unit tests, pgTAP and Deno tests when those folders
  changed, then the task's own "Done when" check. Pass → tick and commit. Fail → fix first (with a test that shows the bug).
- **Module gate** (`/gate module` or `pnpm gate:module`): fresh install, `supabase db reset`, types regenerated with no diff,
  every test, the module's edge-case list, and a short manual check on the phone or tablet. Pass → PR to `main`, merge,
  tag `gate-mN`. The next module starts only after this.

## When something changes (requirements, design, a better idea, an answered question)

1. Write it in `docs/DECISIONS.md` (new entry, date, what, why, what it affects). If it answers an open question, mark the
   question `ANSWERED → D-NNN` in `docs/OPEN_QUESTIONS.md`.
2. Update the spec page or ARCHITECTURE.md if it changes them.
3. Add, remove or edit tasks in ROADMAP.md (mark removed ones `~~struck~~`, don't delete), each with its tests first.
4. Only then ask Claude Code to change code, pointing it at the decision: "Implement D-007".

## When something breaks

- Paste the exact error and what you did. Claude reproduces it with a failing test first, then fixes it.
- For data problems, check `order_events` / `stock_moves`: they are the history.
- Hotfix in production: branch `hotfix/short-name` from `main`, failing test + fix, gate, PR, then `eas update --channel production` for JS-only fixes.

## Database changes, safely

- Use `/new-migration`. New migration only; never edit an applied one, never change production by hand in the dashboard.
- Local: `supabase db reset && pnpm gen:types && supabase test db`.
- Staging: `supabase db push --linked` (staging project linked), test on the phone.
- Production: same command against the prod project, **after** the nightly backup exists for that day.

## Releases

| Change | How it reaches users |
|---|---|
| Admin panel | merge to `main` → Cloudflare Pages deploys |
| Mobile JS/UI only | `eas update --channel production` (minutes) |
| Mobile native (new library, permission, SDK) | `eas build -p android --profile production` → upload to Play track |
| Database | `supabase db push` to prod after backup |

Tag every production release in git and add one line in SESSION_LOG.

## Useful prompts

- "/next-task" (start of session)
- "Plan only: which tests would you write for M7.5b? Show them before any code."
- "Write the pgTAP tests for place_order first, run them, show me they fail."
- "/gate" · "/gate module"
- "Review this branch against CLAUDE.md hard rules and list violations."
- "OQ-01 is answered: the app makes its own bills. Record it and update the affected tasks."
- "/wrap-up" (end of session, or context near 90%)
