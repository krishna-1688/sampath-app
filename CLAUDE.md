# CLAUDE.md: Sampath Super Market delivery app

Grocery delivery app for a family supermarket near Perambalur, Tamil Nadu: customer app, rider app (same Expo app, by role)
and a shop admin on the tablet. Two delivery slots a day, 10 km radius, Tamil-first users on low-cost Android phones.
Pilot (Play closed test) starts **3 Jan 2027**.

## The three working rules (read these first, follow them always)

1. **Work from the docs. Decide, record, keep going.** (Krishna, 21 Dec 2026: never stop to ask; keep working through the roadmap until told otherwise.)
   - Build only what `docs/ROADMAP.md`, the spec, the designs, `docs/ARCHITECTURE.md` and `docs/DECISIONS.md` say.
   - If something is missing, unclear, or two sources disagree: **do not stop.** Pick the safest default, build it, and write the
     question, the options and the default you chose in `docs/OPEN_QUESTIONS.md` so Krishna can change it later. Never pick quietly.
   - A task marked `[blocked: OQ-NN]` may be built only up to the part that the question does not touch.
   - Never invent business numbers (prices, fees, caps, limits, timers, distances, phone numbers, UPI ids). Use a named
     constant (null/empty until given) and record the question.
2. **Tests first.**
   - For every task: write the tests in its "Tests first" list (edge cases included), run them, and show that they fail.
     Only then write the code. Then run them green.
   - A bug is fixed by first writing a test that fails because of it.
   - Never delete, skip or weaken a test to get green. If a test seems wrong, ask.
3. **Save work to GitHub often.**
   - After each task gate passes: commit (Conventional Commit with the task id) and `git push`.
   - At the end of every session, **or as soon as the context or usage is near 90%** (Krishna will say so, or the
     context warning / auto-compact notice appears, or `/context` shows ≥ 90%), run `/wrap-up` at once: it updates
     `docs/SESSION_LOG.md`, ticks the roadmap, commits and pushes. Unfinished work is committed as `wip:` on the branch,
     never left only on disk.
   - A `PreCompact` hook (`.claude/hooks/checkpoint.sh`) also commits and pushes a `wip:` checkpoint automatically just
     before Claude Code compacts the conversation.

## Read first, every session (`/next-task` does this)
1. `docs/ROADMAP.md`: status line, the current module, the first unchecked task and the gate rules.
2. Last 3 entries of `docs/SESSION_LOG.md`.
3. `docs/OPEN_QUESTIONS.md`: anything the task depends on.
4. The `Depends on` list of the task: ARCHITECTURE sections, DECISIONS entries, spec and design screens.
Say "Task <id>: <title>" and its Done-when before writing any code.

## Sources
- Product spec: https://claude.ai/artifact/7hieMxfK3o4ukNUWYU1iWu
- Screen designs (customer 1–25, rider R1–R4, shop A1–A5): https://claude.ai/artifact/QczoC2tL3Ah4F4BrW5ihYk
- How it is built: `docs/ARCHITECTURE.md`. What changed and why: `docs/DECISIONS.md`. Undecided: `docs/OPEN_QUESTIONS.md`.
- Research and tested starting code: `docs/research/` (SQL, TypeScript and their tests in `docs/research/impl/`).
  Copy from it only when a roadmap task says so.

## Repo
- pnpm + Turborepo monorepo. `apps/mobile` (Expo: customer + rider by role), `apps/admin` (Vite React), `packages/shared` (types, zod, status rules, i18n, tokens), `packages/api` (typed wrappers over supabase-js via an `RpcPort`), `supabase/` (migrations, functions, tests).
- Commands:
  - `pnpm i` · `pnpm dev` (admin) · `pnpm --filter mobile start`
  - `supabase start` · `supabase db reset` (re-applies migrations + seed) · `supabase test db` (pgTAP)
  - `deno test supabase/functions/<name>` (Edge Functions)
  - `pnpm gen:types` (regenerates `packages/shared/src/db.types.ts` from local DB)
  - `pnpm check` = typecheck + lint + unit tests (Vitest in packages and admin, Jest in mobile)
  - `pnpm gate:task` = the task gate · `pnpm gate:module` = the module gate (see ROADMAP "The test gates")

## Hard rules
- **Business rules live in Postgres RPC functions**, not in the apps. Apps never insert/update `orders`, `order_items`, `stock_moves` or `slots` directly.
- **Never edit an applied migration.** Make a new file: `supabase/migrations/NNNN_short_name.sql`. After any migration: `supabase db reset`, `pnpm gen:types`, `supabase test db`.
- Every new table gets RLS enabled in the same migration **and** a pgTAP test in `supabase/tests/` (one allow and one deny per role that matters).
- Order status changes only through `set_order_status` and the transition table in `packages/shared/src/order-status.ts` (the SQL copy is generated and tested to be identical).
- Times: store `timestamptz`; any slot/cutoff logic uses `Asia/Kolkata`. Money: `numeric(10,2)` rupees, format with `packages/shared/src/money.ts`.
- All user-facing text goes through i18n keys in `packages/shared/src/i18n/{ta,en}.json`. Tamil is the default. No hard-coded strings in components.
- Colours, radii and type only from `packages/shared/src/tokens.ts` (values from the designs). No hex codes in components.
- Images: product photos go to Cloudflare R2 via `r2-sign`; list photos go to Supabase Storage bucket `lists`. Always compress before upload.
- Secrets: never commit. Only the anon key may appear in app code. Never print secrets in logs or commit messages.
- Target devices: Android 10+, 3 GB RAM, slow 4G. Keep lists virtualised (FlashList), images cached, bundles small. Tap targets ≥ 44 px.

## How to work
- One task per session. Use plan mode for anything touching more than 3 files or the database; state the plan (files, tests, migrations) in one short message and continue without waiting.
- One branch per module: `m7-checkout`. One or more commits per task, each naming the task id. Merge to `main` only through a PR after the module gate.
- Stay inside the task's **Files** list. Needing other files: add them, say so in SESSION_LOG, and continue.
- A task is done only when its task gate passes (ROADMAP "The test gates"). Report test results honestly, with the failing output if any.
- When a decision is made, add it to `docs/DECISIONS.md` first, then change code. When an open question is answered, mark it in `docs/OPEN_QUESTIONS.md`.

## Don't
- Don't add new libraries without saying why; record it in DECISIONS.
- Don't build features marked "Later", `[blocked]` parts, or tasks from a module whose earlier gate has not passed.
- Don't disable RLS, skip or weaken tests, or use the service role key in apps to "make it work".
- Don't push to `main` directly, force-push, or rewrite pushed history.
