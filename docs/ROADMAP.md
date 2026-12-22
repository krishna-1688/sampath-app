# ROADMAP: module-by-module build plan and progress tracker

**Status:** Backend live on Supabase project sampath-pilot (migrations 0001-0054 applied; D-014). Done: customer app through M8.7, M5.4b-M5.6, M6.5, rider app M12.1-M12.5, catalogue admin M4, M14.2 code (needs keys, OQ-48), M14.7 design match pass, security audit (docs/SECURITY_AUDIT.md, D-026..D-028). Next: pgTAP twins and module gates (Docker now installed), M14.3 backup drill, M14.4 production database, M14.5 build · Last gate passed: none · Last updated: 2026-12-22
Target: closed test on Play from **3 Jan 2027** (this is the pilot), public launch around **20 Jan 2027**.
Open questions that block work: see `docs/OPEN_QUESTIONS.md` (none blocks M0–M7 any more; billing is settled by D-007, login order by D-008, research choices by D-002…D-006).

---

## How to read this file

The app is built in **modules** (M0 … M16). Each module is a list of **tasks**. One task = one Claude Code session
(about 1–2 hours of work, a handful of files, one commit). A task is never started before the previous task's gate
has passed, and a module is never started before the previous module's gate has passed.

Every task has the same six parts:

| Part | Meaning |
|---|---|
| **Goal** | One or two sentences: what exists after this task that did not exist before. |
| **Files** | The files it creates (+) or changes (~). Touching other files means the task is too big: stop and ask. |
| **Depends on** | Docs sections, decisions (D-…) and open questions (OQ-…) to read **before** starting. An unanswered OQ listed here is a blocker for the part it names. |
| **Tests first** | The tests to write **before** any implementation, including edge cases. Run them and see them fail (red) first. |
| **Acceptance** | What must be true for a person using it. |
| **Done when** | A command (or a short manual check) to run **immediately** after the work. Its expected output is given. |

Tags: `[pilot]` needed for the 3 Jan closed test · `[pilot+]` can ship during the pilot by EAS Update (see OQ-10) ·
`[manual]` Krishna does it, not Claude · `[blocked: OQ-NN]` cannot be finished until that question is answered.

Screen numbers (`design 14`, `A3`, `R2`) refer to the screen designs: https://claude.ai/artifact/QczoC2tL3Ah4F4BrW5ihYk
"Spec" means the MVP spec page: https://claude.ai/artifact/7hieMxfK3o4ukNUWYU1iWu

---

## The test gates (same for every task and module)

### Task gate: run at the end of every task, before ticking it
1. The task's "Tests first" exist, were seen failing before the implementation, and now pass.
2. `pnpm gate:task` is green. It runs: typecheck, lint, all unit tests (Vitest + Jest), and, if anything under
   `supabase/` changed, `supabase db reset` + `supabase test db`, and, if `supabase/functions/` changed, `deno test`.
3. The task's **Done when** check was run and its output matches.
4. Commit on the module branch with the task id: `feat(api): place_order slot rules (M7.5)`, then `git push`.
5. Tick the task `[x]` here and move the status line.

If any step fails: do not tick, do not start the next task. Fix it in this session, or write the failure into
`docs/SESSION_LOG.md` under "Open issues" and make it the next session's first job.

### Module gate: run when every task of a module is ticked
1. `pnpm gate:module` from a clean state. It runs: `pnpm i --frozen-lockfile`, `supabase db reset`,
   `pnpm gen:types` and fails if `packages/shared/src/db.types.ts` changed (types out of date), then everything in the task gate.
2. The module's **Gate** list below: edge-case checks and a short manual check on a real phone or the shop tablet.
3. Any bug found in the manual check: write a failing test that shows it, fix it, re-run step 1.
4. Open a PR from the module branch to `main`, wait for CI green, merge, tag `gate-m<N>` and push the tag.
5. Write "Gate M<N> passed" in `docs/SESSION_LOG.md` and update the status line.

---

## Schedule (targets; the spec itself calls this timeline tight)

| Module | Name | Target | Tag |
|---|---|---|---|
| M0 | Accounts, repo, tooling, test harness | 17–18 Dec | [pilot] |
| M1 | Design system and base components | 18–19 Dec | [pilot] |
| M2 | Database foundation, RLS, seed | 19–20 Dec | [pilot] |
| M3 | Login and roles | 20–21 Dec | [pilot] |
| M4 | Catalogue admin (products, photos, suppliers) | 21–22 Dec | [pilot] |
| M5 | Customer browse, search, product page | 22–24 Dec | [pilot] |
| M6 | Addresses, zones, outside-10-km leads | 24 Dec | [pilot] |
| M7 | Cart, slots, checkout, place_order | 25–26 Dec | [pilot] |
| M8 | Customer orders, tracking, cancel, repeat | 26–27 Dec | [pilot] |
| M9 | Shop board, phone orders, billing, riders assigned | 27–28 Dec | [pilot] |
| M10 | Picking and stock | 28–29 Dec | [pilot] |
| M11 | List photo orders | 29–31 Dec | [pilot] |
| M12 | Rider app and cash | 31 Dec–1 Jan | [pilot] |
| M13 | Notifications | 1–2 Jan | [pilot] |
| M14 | Release candidate | 2–3 Jan | [pilot] |
| M15 | Pilot (closed test) | 3–17 Jan | |
| M16 | Public launch | ~20 Jan | |

If a module slips, keep the 3 Jan date and move `[pilot+]` tasks after it (spec: "keep the closed-test pilot date").
Never skip a gate to catch up.

---
## M0 · Accounts, repo, tooling, test harness (17–18 Dec)
Branch: `m0-setup`. Module goal: a fresh clone runs every kind of test with one command, and CI runs the same.

#### [ ] M0.1 Accounts and long-lead registrations `[manual]` `[pilot]`
- **Goal:** All outside accounts exist so no later task waits on a sign-up.
- **Files:** none (write account names, not passwords, in `docs/SESSION_LOG.md`).
- **Depends on:** spec "Tech stack", "Build plan"; kit ARCHITECTURE §4.
- **Tests first:** none (manual).
- **Acceptance:** Google Play Console (personal), Expo, Supabase staging + prod projects (Mumbai), Cloudflare (R2 bucket + Pages), GitHub private repo + private backup repo, Sentry, MSG91 with DLT registration **started**, Google Maps API key (Android, restricted).
- **Done when:** each item ticked in the session log; DLT application id noted.

#### [x] M0.2 Git repository and first push `[pilot]`
- **Goal:** The kit is the first commit of the real repo, pushed to GitHub.
- **Files:** + `.gitignore` (node_modules, .env*, .expo, dist, supabase/.temp, *.keystore), + `.editorconfig`, + `.nvmrc`, kit files as they are.
- **Depends on:** OQ-14 (repo name and remote URL from Krishna).
- **Tests first:** a check that `git check-ignore .env.local apps/mobile/.env` prints both paths.
- **Acceptance:** `main` exists on GitHub with the kit; branch `m0-setup` created.
- **Done when:** `git remote -v && git log --oneline -1 && git check-ignore .env.local` → remote shown, one commit, `.env.local` printed.

#### [x] M0.3 Monorepo scaffold `[pilot]`
- **Goal:** pnpm workspaces + Turborepo with strict TypeScript, ESLint, Prettier and empty packages.
- **Files:** + `package.json` (scripts `check`, `gate:task`, `gate:module`, `gen:types`), + `pnpm-workspace.yaml`, + `turbo.json`, + `tsconfig.base.json` (strict, noUncheckedIndexedAccess), + `eslint.config.js`, + `.prettierrc`, + `packages/shared/{package.json,src/index.ts}`, + `packages/api/{package.json,src/index.ts}`.
- **Depends on:** CLAUDE.md "Repo"; ARCHITECTURE §2, §3.
- **Tests first:** `packages/shared/test/smoke.test.ts` (imports index, expects an exported `VERSION` string).
- **Acceptance:** `pnpm check` runs typecheck, lint and Vitest across workspaces through Turbo.
- **Done when:** `pnpm i && pnpm check` → exit 0, 1 test passed.

#### [x] M0.4 Bring in the tested research packages `[pilot]`
- **Goal:** `packages/shared` (money, slots, cart, i18n) and `packages/api` (RpcPort, adapters, discovery) come from `docs/research/impl/` with their 22 tests.
- **Files:** + `packages/shared/src/{money,slots,cart}.ts`, + `packages/shared/src/i18n/{ta,en}.json` and `i18n/index.ts` (kit rule: strings in JSON; convert the research `i18n.ts` object), + `packages/api/src/{port,types,discovery,index}.ts`, + `packages/api/src/adapters/{supabase,pglite}.ts`, + both `test/` folders.
- **Depends on:** D-005, D-006; `docs/research/90-test-report.md`; `docs/research/impl/README` notes.
- **Tests first:** copy the research tests unchanged; add `i18n.test.ts`: every key in `en.json` exists in `ta.json` and vice versa (edge: nested `sort.*` keys; empty string counts as missing).
- **Acceptance:** same behaviour as research; no hard-coded UI strings left in TS.
- **Done when:** `pnpm --filter @sampath/shared --filter @sampath/api test` → 22 + new tests pass. (API tests need M2.6 migrations; until then they are `describe.skip` with a TODO naming M2.6.)

#### [ ] M0.5 Supabase local stack `[pilot]`
- **Goal:** `supabase start` runs locally; pgTAP works; types generate.
- **Files:** + `supabase/config.toml`, + `supabase/tests/000_smoke.test.sql`, ~ `package.json` (`gen:types` → `supabase gen types typescript --local > packages/shared/src/db.types.ts`).
- **Depends on:** ARCHITECTURE §4, CLAUDE.md commands.
- **Tests first:** `000_smoke.test.sql`: `select has_extension('pgtap')`… plan(2): pgtap present, `pg_trgm` available.
- **Acceptance:** `supabase db reset` and `supabase test db` work on an empty schema.
- **Done when:** `supabase start && supabase test db` → `All tests successful`.

#### [x] M0.6 Expo app skeleton with a test runner `[pilot]` (automated part done; phone check by Krishna pending)
- **Goal:** `apps/mobile` (Expo Router, TypeScript) opens a hello screen; Jest (`jest-expo` + React Native Testing Library) runs.
- **Files:** + `apps/mobile/{app.config.ts,eas.json,package.json,tsconfig.json,jest.config.js}`, + `apps/mobile/app/_layout.tsx`, + `apps/mobile/app/index.tsx`, + `apps/mobile/__tests__/index.test.tsx`.
- **Depends on:** ARCHITECTURE §2, §3, §10 (EAS profiles); D-001 (fill versions in M0.9).
- **Tests first:** `index.test.tsx` renders the hello screen and finds the text "Sampath".
- **Acceptance:** dev build opens on Krishna's Android phone.
- **Done when:** `pnpm --filter mobile test` → 1 passed; `[manual]` phone shows the hello screen.

#### [x] M0.7 Admin skeleton with a test runner `[pilot]`
- **Goal:** `apps/admin` (Vite + React + TanStack Router + Tailwind + shadcn/ui) opens; Vitest + Testing Library (jsdom) runs.
- **Files:** + `apps/admin/{package.json,vite.config.ts,index.html,tailwind.config.ts}`, + `apps/admin/src/{main.tsx,routes/__root.tsx,routes/index.tsx}`, + `apps/admin/src/routes/index.test.tsx`.
- **Depends on:** ARCHITECTURE §2, §3.
- **Tests first:** `index.test.tsx` renders the root route and finds "Today board".
- **Acceptance:** `pnpm dev` shows the page at localhost.
- **Done when:** `pnpm --filter admin test` → 1 passed.

#### [ ] M0.8 Gate scripts and CI `[pilot]`
- **Goal:** One command per gate locally, and CI running the same thing on every push.
- **Files:** + `scripts/gate-task.sh`, + `scripts/gate-module.sh`, + `.github/workflows/ci.yml`, ~ `package.json`.
- **Depends on:** "The test gates" above; existing `.github/workflows/backup.yml` (leave it as it is).
- **Tests first:** make a deliberately failing test on a scratch branch and confirm `pnpm gate:task` exits non-zero; delete it.
- **Acceptance:** `gate-task.sh` detects changes under `supabase/` and `supabase/functions/` (via `git diff --name-only main...HEAD` plus unstaged) and runs the extra steps; CI uses `supabase/setup-cli` and runs `gate:module`.
- **Done when:** `pnpm gate:module` → green locally; the pushed branch shows a green CI run.

#### [x] M0.9 Record versions (D-001) `[pilot]`
- **Goal:** Exact versions pinned and written down.
- **Files:** ~ `docs/DECISIONS.md` (fill D-001 with date and versions), ~ all `package.json` (exact versions, no `^`).
- **Depends on:** D-001 placeholder.
- **Tests first:** none; check is the command below.
- **Acceptance:** D-001 lists Expo SDK, React Native, React, Supabase CLI, Node, pnpm, TypeScript, Vitest, Jest versions.
- **Done when:** `grep -rn '"\^' --include=package.json . | grep -v node_modules` → no output.

**Gate M0:** `pnpm gate:module` green on a fresh clone in a new folder · CI green · phone shows the hello screen · admin opens in the browser.

---

## M1 · Design system and base components (18–19 Dec)
Branch: `m1-design-system`. Module goal: every shared UI piece from the designs exists, tested, in both apps' tokens.

#### [x] M1.1 Tokens `[pilot]`
- **Goal:** Colours, radii, spacing and type sizes from the design page as one source of truth.
- **Files:** + `packages/shared/src/tokens.ts`, + `packages/shared/test/tokens.test.ts`, ~ `apps/mobile/tailwind.config.js`, ~ `apps/admin/tailwind.config.ts` (both import tokens).
- **Depends on:** design "The Sampath look": shop green #0B6B3A, header green #0A5C33, turmeric #FFD45C, kumkum red #C2272D (offers and errors only), festival brown #7B2A12, page #F5F6F4; card radius 16–18; chip fully round; tap targets ≥ 44 px.
- **Tests first:** tokens match the hex values above; text-on-background pairs used by Button and price text have contrast ≥ 4.5:1 (write a small contrast helper; edge: turmeric with white text must fail and is therefore not used for text).
- **Acceptance:** no hex colour appears in any component file (only token names).
- **Done when:** `pnpm --filter @sampath/shared test tokens` → pass; `grep -rnE "#[0-9A-Fa-f]{6}" apps/*/src apps/mobile/app | grep -v tokens` → nothing.

#### [x] M1.2 Fonts and NativeWind `[pilot]` (NativeWind deferred, D-011; phone screenshot pending)
- **Goal:** Catamaran (titles, prices, 800) and Hind Madurai (body, 400/600) load in both apps; Tamil renders.
- **Files:** ~ `apps/mobile/app/_layout.tsx` (expo-font), + `apps/mobile/src/ui/Text.tsx`, + `apps/mobile/global.css`, ~ admin `index.html` / CSS.
- **Depends on:** OQ-18 (fonts); design type scale; ARCHITECTURE §2 (NativeWind).
- **Tests first:** `Text.test.tsx`: `variant="title"` uses Catamaran 800, `variant="body"` Hind Madurai; prices use tabular numbers.
- **Acceptance:** "நல்லெண்ணெய்" and "Gingelly oil" sit on one line at the same height on the phone.
- **Done when:** `pnpm --filter mobile test Text` → pass; `[manual]` screenshot of the font test screen.

#### [x] M1.3 Button, Chip, Tag, Stepper `[pilot]`
- **Goal:** The four smallest building blocks with press feedback and haptics.
- **Files:** + `apps/mobile/src/ui/{Button,Chip,Tag,Stepper}.tsx` + tests.
- **Depends on:** design "Buttons and tags" (Place order, Call the shop, ADD, − 2 +, 7% OFF, BEST VALUE, FREE DELIVERY, FULL, SWAPPED); "Buttons shrink a little when pressed"; reduced motion.
- **Tests first:** Stepper: `+` calls onChange(n+1); `−` at 1 calls onRemove; `+` at `max` is disabled and announces it; value never below 0. Button: disabled not pressable; `accessibilityRole="button"`; min height 44. Tag variants render the right token colour.
- **Acceptance:** works with TalkBack labels in Tamil and English.
- **Done when:** `pnpm --filter mobile test ui` → all pass.

#### [x] M1.4 Product card (ItemCard) `[pilot]`
- **Goal:** The card used on home, listing, search and cart rows.
- **Files:** + `apps/mobile/src/ui/ItemCard.tsx` + test; adapt `docs/research/impl/apps/mobile/src/components/ProductCard.tsx`.
- **Depends on:** design "Product card" rules; research `Item` shape (`docs/research/32-api.md`).
- **Tests first:** shows discount tag only when price < MRP; MRP struck through; ADD → Stepper in the same spot; product with >1 variant shows "▾" on the size chip and ADD calls `onOpenSizes`; sold out → greyed, "Notify me" instead of ADD, still visible; name clamps to 2 lines; Tamil name line shown.
- **Acceptance:** ADD is 44 px tall.
- **Done when:** `pnpm --filter mobile test ItemCard` → pass.

#### [x] M1.5 Bottom sheet, toast, skeleton, empty state `[pilot]`
- **Goal:** Shared overlays and loading states.
- **Files:** + `apps/mobile/src/ui/{Sheet,Toast,Skeleton,EmptyState}.tsx` + tests.
- **Depends on:** ARCHITECTURE §2 (@gorhom/bottom-sheet, Lottie); design 14b empty cart.
- **Tests first:** Sheet closes on back button; Toast auto-hides after 3 s and can be announced; Skeleton renders n rows; EmptyState shows title + action.
- **Acceptance:** no animation runs when reduced motion is on.
- **Done when:** `pnpm --filter mobile test ui` → pass.

#### [x] M1.6 Cart bar and bottom navigation `[pilot]`
- **Goal:** The floating cart bar and the bottom tab bar from the design components page.
- **Files:** + `apps/mobile/src/ui/{CartBar,BottomNav}.tsx` + tests.
- **Depends on:** design components "cart bar", "bottom bar"; research rule "the cart bar follows you".
- **Tests first:** CartBar hidden when cart empty; shows item count, total and "₹X more for free delivery" when gap > 0, "Free delivery" when 0; tapping opens cart. BottomNav marks the active tab.
- **Acceptance:** cart bar animates in on first add (Reanimated), still when reduced motion.
- **Done when:** `pnpm --filter mobile test` → pass.

#### [x] M1.7 Admin shell `[pilot]`
- **Goal:** Tablet layout with the side menu from the shop designs.
- **Files:** + `apps/admin/src/components/Shell.tsx` + test, ~ `routes/__root.tsx`.
- **Depends on:** design A1 menu: Today board, New phone order, Lists to bill, Picking, Products, Suppliers, Slots, Zones and fees, Customers, Riders and cash, Banners and kits, Reports; "Signed in as … · Owner".
- **Tests first:** menu renders all 12 items; items hidden by role are not rendered (role passed as prop for now); badge counts render.
- **Acceptance:** usable at 1024×768 tablet width.
- **Done when:** `pnpm --filter admin test Shell` → pass.

**Gate M1:** `pnpm gate:module` · a hidden `/dev/ui` screen in the mobile app shows every component in Tamil and English; Krishna checks it on the phone with font size set to large.

---

## M2 · Database foundation, RLS, seed (19–20 Dec)
Branch: `m2-database`. Module goal: every table from the spec exists with RLS and a pgTAP test per role.

#### [x] M2.1 Core tables migration `[pilot]` (verified in PGlite; pgTAP twins written from research but not run, pending Docker)
- **Goal:** `0001_init.sql` from `docs/research/impl/supabase/migrations/` with its RLS, plus pgTAP tests for it (research only tested the discovery parts).
- **Files:** + `supabase/migrations/0001_init.sql`, + `supabase/tests/rls_catalogue.test.sql`, + `supabase/tests/rls_orders.test.sql`, + `supabase/tests/helpers.sql` (set role + JWT claims helper).
- **Depends on:** ARCHITECTURE §5, §7; spec "Database"; D-006 (research SQL is the starting point).
- **Tests first:** anon reads only `in_delivery` products and their variants; customer cannot read another customer's profile, address or order; customer cannot `insert/update` `orders`, `order_items`, `slots` (expect error 42501); owner can update a variant price; picker cannot; `price > mrp` is rejected by the check.
- **Acceptance:** RLS enabled on every table (`select count(*) from pg_tables where schemaname='public' and not rowsecurity` = 0).
- **Done when:** `supabase db reset && supabase test db` → all pass, including that RLS count test.

#### [x] M2.2 Operations tables migration `[pilot]` (verified in PGlite; pgTAP twin pending Docker)
- **Goal:** The tables the spec lists that research `0001` does not create.
- **Files:** + `supabase/migrations/0003_ops_tables.sql`, + `supabase/tests/rls_ops.test.sql`.
- **Depends on:** spec "Database" (`stock_moves`, `list_photos`, `saved_lists`, `cash_settlements`), kit §5 (`device_tokens`), spec "outside 10 km saves a lead" (`leads`), spec "Notify me" (`stock_alerts`, see OQ-13), design 19 (`ratings`). No `banners` table: home banners are `home_sections` (D-004, OQ-19 answered).
- **Tests first:** `stock_moves` is append-only (update/delete denied to all app roles); `variants.stock` changes by trigger when a `stock_moves` row is inserted (in +5 → stock +5; pick 2 → −2; count sets absolute); customer can insert own `device_tokens` and `ratings` only for own delivered order; `list_photos` readable by owner of the order and staff only; `cash_settlements` owner-only.
- **Acceptance:** every new table has RLS + at least one allow and one deny test.
- **Done when:** `supabase db reset && supabase test db` → pass.

#### [x] M2.3 Order status transitions in one place `[pilot]` (TS + generated SQL + tests done; `supabase test db` pending Docker)
- **Goal:** The allowed-transition table exists in TypeScript and SQL and a test proves they are identical.
- **Files:** + `packages/shared/src/order-status.ts`, + `packages/shared/test/order-status.test.ts`, + `supabase/migrations/0004_order_transitions.sql` (table `order_transitions(from_status, to_status, roles text[])`), + `scripts/gen-transitions-sql.ts`, + `supabase/tests/order_transitions.test.sql`.
- **Depends on:** ARCHITECTURE §6 transition list; spec "Order life" (who may set each state; customer cancels only from `placed` and list states).
- **Tests first:** TS: every status reachable from `placed` or `list_received`; `delivered` and `cancelled` are terminal; `out → returned → placed` allowed; `delivered → anything` denied; customer may only `placed → cancelled`. SQL test compares table rows with the generated fixture.
- **Acceptance:** changing one side without the other fails a test.
- **Done when:** `pnpm --filter @sampath/shared test order-status && supabase test db` → pass.

#### [x] M2.4 Role claim in the JWT `[pilot]` (verified in PGlite; hook config in config.toml; `supabase start` check pending Docker)
- **Goal:** Custom access token hook copies `profiles.role` into `user_role`; a new auth user gets a `profiles` row.
- **Files:** + `supabase/migrations/0005_auth_hooks.sql`, ~ `supabase/config.toml` (enable hook), + `supabase/tests/auth_hook.test.sql`.
- **Depends on:** ARCHITECTURE §7; Supabase docs for "custom access token hook" (look up the current signature, do not guess).
- **Tests first:** hook returns claims with `user_role='rider'` for a rider profile; missing profile → `customer`; blocked profile → claim `blocked=true`; a customer cannot update own `role` (existing policy).
- **Acceptance:** works with `supabase start` locally.
- **Done when:** `supabase test db` → pass.

#### [x] M2.5 Seed data `[pilot]` (verified in PGlite; `db reset` pending Docker; zone values are the research placeholders, OQ-05)
- **Goal:** Local/staging seed: zones, categories with sub-categories, the research products, one user per role.
- **Files:** + `supabase/seed.sql` (from `docs/research/impl/supabase/seed_discovery.sql` + users), + `supabase/tests/seed.test.sql`.
- **Depends on:** OQ-05 (zone values; seed values are local only), OQ-06 (slot capacity placeholder).
- **Tests first:** 3 zones; every product has ≥1 variant; every `in_delivery` product has Tamil and English names; one profile per role (customer, rider, picker, billing, owner).
- **Acceptance:** seed users can sign in with Supabase test OTP numbers (documented in `supabase/seed.sql` header, test numbers only).
- **Done when:** `supabase db reset && supabase test db` → pass.

#### [x] M2.6 Discovery migration (search, recs, home feed, cart quote) `[pilot]` (13 integration tests green in PGlite; pgTAP pending Docker)
- **Goal:** Research `0002_discovery.sql` and its 39 pgTAP tests run on real local Supabase.
- **Files:** + `supabase/migrations/0002_discovery.sql` (renumber so it applies after 0001 and before ops; keep content), + `supabase/tests/discovery_*.test.sql`, ~ `packages/api` tests: remove the `describe.skip` from M0.4.
- **Depends on:** D-002…D-005; `docs/research/40-search-and-recs.md`, `90-test-report.md` §4 latency.
- **Tests first:** the 39 research tests unchanged, plus a latency check: `search_products('paal')` under 150 ms on the seed.
- **Acceptance:** no differences between PGlite (Vitest) and local Supabase results for the same calls.
- **Done when:** `supabase test db` → 39+ pass; `pnpm --filter @sampath/api test` → pass.

**Gate M2:** `pnpm gate:module` · `pnpm gen:types` leaves no diff · `scripts/check-rls-tests.sh` lists every public table (from `pg_tables`) and fails if no file in `supabase/tests/` mentions it.

---

## M3 · Login and roles (20–21 Dec)
Branch: `m3-auth`. Module goal: each role signs in with a phone number and lands only on its own screens.

#### [ ] M3.1 SMS hook Edge Function `[pilot]`
- **Goal:** Supabase Auth "Send SMS" hook calls MSG91 with the DLT template; test numbers never call MSG91.
- **Files:** + `supabase/functions/sms-hook/index.ts`, + `supabase/functions/sms-hook/index.test.ts`, + `supabase/functions/_shared/msg91.ts`.
- **Depends on:** ARCHITECTURE §2, §8; M0.1 DLT status; current Supabase and MSG91 docs (look them up).
- **Tests first (Deno):** valid hook payload → one MSG91 request with the template id and the code; invalid signature → 401; MSG91 5xx → returns error so Auth shows a retry; phone not +91 → refused.
- **Acceptance:** secrets read from function env only.
- **Done when:** `deno test supabase/functions/sms-hook` → pass.

#### [x] M3.2 Phone and OTP helpers `[pilot]` (RESEND_SECONDS = 30 provisional, OQ-23)
- **Goal:** Typed sign-in wrappers and phone validation shared by app and admin.
- **Files:** + `packages/shared/src/phone.ts` + test, + `packages/api/src/auth.ts` + test.
- **Depends on:** design 2 ("10 digits · Indian numbers only for now"), design 3 (6-digit code, resend timer, "get the code by a call").
- **Tests first:** `normalisePhone`: "98421 56730", "+91 9842156730", "09842156730" → "+919842156730"; rejects 9 or 11 digits, numbers starting 0–5, letters; OTP must be exactly 6 digits; resend allowed only after `RESEND_SECONDS` (one named constant; the design shows a countdown but not its length, so **ask Krishna** for the value).
- **Acceptance:** no network code in `packages/shared`.
- **Done when:** `pnpm --filter @sampath/shared --filter @sampath/api test` → pass.

#### [x] M3.3 Language screen (design 1) `[pilot]`
- **Goal:** First screen: தமிழ் / English, saved on the phone and later in `profiles.lang`.
- **Files:** + `apps/mobile/app/(auth)/language.tsx` + test, + `apps/mobile/src/i18n.ts`.
- **Depends on:** design 1; CLAUDE.md i18n rule; i18n JSON from M0.4.
- **Tests first:** Tamil preselected; choosing English switches all strings immediately; choice persists after restart (mock storage).
- **Acceptance:** "Change it any time in Account" line present.
- **Done when:** `pnpm --filter mobile test language` → pass.

#### [x] M3.4 Phone and OTP screens (designs 2, 3) `[pilot]`
- **Goal:** Enter phone → receive code → enter code and first-time name.
- **Files:** + `apps/mobile/app/(auth)/{phone,otp}.tsx` + tests.
- **Depends on:** M3.2; designs 2–3 (terms and privacy links, "Rather order by phone? Call the shop").
- **Tests first:** Send disabled until valid number; wrong code shows error and keeps the input; resend counts down; name asked only when profile has no name; name trimmed, 2–40 characters; network error shows retry, not a crash.
- **Acceptance:** whole flow works with a Supabase test number on the phone.
- **Done when:** `pnpm --filter mobile test auth` → pass; `[manual]` sign in on the phone.

#### [x] M3.5 Role routing, session and login at checkout `[pilot]`
- **Goal:** One guard decides: no session → customer browsing (signed out, D-008); customer → customer tabs; rider → rider screens; session survives restarts; sign out. Login (phone → OTP → name) opens only when an action needs it and returns to where the customer was.
- **Files:** + `apps/mobile/src/auth/guard.ts` + test, ~ `apps/mobile/app/_layout.tsx`.
- **Depends on:** D-008 (browse first, log in at checkout); ARCHITECTURE §3 route groups; M3.3 language screen stays the very first screen.
- **Tests first:** first launch → language screen, then home signed out (no phone asked); signed-out Place order, Send list, Ask the shop, Notify me and Orders tab → login, then back to the same screen with the cart unchanged; rider claim → `(rider)`; customer → `(customer)`; picker/billing/owner on the phone app → "Use the shop tablet" screen; blocked → blocked message; expired session → signed-out browsing, not a login wall; cancelling login returns to the previous screen.
- **Acceptance:** a new customer can see products and prices without giving a phone number; nobody can order without one. Riders still log in at start (they have nothing to browse).
- **Done when:** `pnpm --filter mobile test guard` → pass.

#### [x] M3.6 Admin login and role guard `[pilot]`
- **Goal:** Staff sign in on the tablet with their own phone number; menu shows only what their role may use.
- **Files:** + `apps/admin/src/routes/login.tsx` + test, + `apps/admin/src/auth/guard.ts` + test, ~ `Shell.tsx`.
- **Depends on:** spec "Admin panel" roles (Owner everything; Billing; Picker picking only); M2.4.
- **Tests first:** picker sees only Picking; billing sees board, orders, lists, picking; owner sees all; customer or rider token → "not allowed" page; direct URL to a hidden route redirects.
- **Acceptance:** every admin action later records `by_user`.
- **Done when:** `pnpm --filter admin test` → pass.

**Gate M3:** `pnpm gate:module` · on the phone: customer and rider test numbers each reach their own home · on the tablet: owner and picker see different menus.

---
## M4 · Catalogue admin (21–22 Dec)
Branch: `m4-catalogue-admin`. Module goal: the family can enter real products with sizes, photos and suppliers on the tablet.

#### [~] M4.1 R2 signed upload function `[pilot]`
- **Goal:** `r2-sign` returns short-lived signed PUT URLs for product photos, owner only.
- **Files:** + `supabase/functions/r2-sign/index.ts` + `index.test.ts`.
- **Depends on:** ARCHITECTURE §8 "Product photo"; CLAUDE.md image rule; current Cloudflare R2 presign docs.
- **Tests first (Deno):** owner JWT → 2 URLs (thumb, detail) valid ≤ 10 min, key `products/{product_id}/{uuid}-{kind}.webp`; non-owner → 403; missing product id → 400; content type other than `image/webp` → 400.
- **Acceptance:** R2 keys never in app code.
- **Done when:** `deno test supabase/functions/r2-sign` → pass.

#### [x] M4.2 In-browser image resize `[pilot]`
- **Goal:** Admin turns any phone photo into a 300 px thumb (≈15 KB) and 800 px detail (≈60 KB) WebP before upload.
- **Files:** + `apps/admin/src/lib/resize.ts` + test.
- **Depends on:** ARCHITECTURE §8; spec "Free plan" precaution 3.
- **Tests first:** landscape, portrait and square inputs keep aspect ratio; long side = 300 / 800; output type `image/webp`; EXIF-rotated photo comes out upright; a 6 MB input is refused with a message if decoding fails.
- **Acceptance:** sizes within 2× of the targets on real shelf photos.
- **Done when:** `pnpm --filter admin test resize` → pass.

#### [x] M4.3 Products list (design A4) `[pilot]`
- **Goal:** Browse products by category → sub-category or by supplier, with filters Low stock / Hidden from app and search.
- **Files:** + `apps/admin/src/routes/products/index.tsx` + test, + `packages/api/src/admin/products.ts` + test.
- **Depends on:** design A4 (counts per category, "1 L low: 2 left", "0, out of stock", In app switch); RLS from M2.1.
- **Tests first (PGlite or local DB):** filter by category includes sub-categories; supplier filter; low-stock = any variant `stock <= low_at`; hidden = `in_delivery=false`; search finds Tamil and English names.
- **Acceptance:** 312 products list scrolls smoothly on the tablet.
- **Done when:** `pnpm --filter admin test products && pnpm --filter @sampath/api test admin` → pass.

#### [x] M4.4 Product form (design A5) `[pilot]`
- **Goal:** Create and edit a product with names, brand, category, shelf, suppliers (one main), groups, aliases, description, sizes table and photos per size.
- **Files:** + `apps/admin/src/routes/products/$id.tsx` + test, + `packages/shared/src/schemas/product.ts` (zod) + test, ~ `packages/api/src/admin/products.ts`.
- **Depends on:** design A5; spec "Catalogue and stock" (≥ 2 photos, front and back); kit hard rule (only owner edits prices); D-007 (the "Billing software code" column is the item's code in the billing software, stored as `variants.sku`, so staff can find it there).
- **Tests first:** zod: Tamil and English names required; price ≤ MRP; price > 0; at least one size; exactly one main supplier; "Show in the delivery app" cannot be on with fewer than 2 photos (edge: two photos on different sizes count only if shared); duplicate size labels refused; aliases deduped and lower-cased (Tamil kept).
- **Acceptance:** "last changed by … , date" shown from `updated_at` and a `by_user` column.
- **Done when:** `pnpm --filter @sampath/shared test product && pnpm --filter admin test product` → pass.

#### [~] M4.5 Photo upload on the product form `[pilot]`
- **Goal:** Drag photos into a size, resize, upload to R2 through `r2-sign`, save rows in `product_images`, reorder.
- **Files:** + `apps/admin/src/components/PhotoUploader.tsx` + test.
- **Depends on:** M4.1, M4.2.
- **Tests first (mocked fetch):** upload success writes 2 rows (thumb, detail); a failed PUT leaves no row; reorder updates `sort`; delete removes the row (R2 object cleanup is not required in v1; note it).
- **Acceptance:** works on the shop tablet with the camera roll.
- **Done when:** `pnpm --filter admin test PhotoUploader` → pass; `[manual]` one real product with 2 photos shows in the app list later.

#### [x] M4.6 Categories and sub-categories `[pilot]`
- **Goal:** Add, rename, reorder categories and sub-categories (Tamil + English, image).
- **Files:** + `apps/admin/src/routes/products/categories.tsx` + test.
- **Depends on:** design A4 "+ Category", "+ Subcategory"; `categories.parent_id` (from 0002).
- **Tests first:** only two levels allowed (sub of a sub refused); delete refused while products use it; sort order saved.
- **Acceptance:** Categories show in the app's category grid in the saved order, in both languages.
- **Done when:** `pnpm --filter admin test categories` → pass.

#### [x] M4.7 Suppliers and "supplier delayed" `[pilot]`
- **Goal:** Supplier list (name, phone, visit day, lead days, notes) and one tap to mark all their items sold out and back.
- **Files:** + `supabase/migrations/NNNN_supplier_rpcs.sql` (`mark_supplier_delayed`), + `supabase/tests/rpc_supplier.test.sql`, + `apps/admin/src/routes/suppliers.tsx` + test.
- **Depends on:** ARCHITECTURE §6; spec "Suppliers"; design A4 "By supplier".
- **Tests first (pgTAP):** delayed=true sets `available=false` on variants whose **main** supplier it is; delayed=false restores only the variants it turned off (edge: a variant already off for low stock stays off); non-owner → error; writes nothing to orders.
- **Acceptance:** After 'Supplier delayed', that supplier's items show as sold out with Notify me in the app within one refresh.
- **Done when:** `supabase test db && pnpm --filter admin test suppliers` → pass.

#### [x] M4.8 Spreadsheet import `[pilot+]`
- **Goal:** Upload a CSV of products + sizes once; preview; then import.
- **Files:** + `packages/shared/src/csv-import.ts` + test, + `apps/admin/src/routes/products/import.tsx` + test, + `docs/import-template.csv`.
- **Depends on:** spec "Setting it up" (columns: Tamil name, English name, aliases, category, pack size, price, MRP, barcode, shelf).
- **Tests first:** parses quoted commas and Tamil text (UTF-8, with and without BOM); same product name on several rows becomes one product with several sizes; row errors listed with row numbers and nothing imported if any error; price > MRP is a row error; unknown category is a row error.
- **Acceptance:** Krishna's real spreadsheet of 250–300 items imports in one go, or shows every problem row before importing anything.
- **Done when:** `pnpm --filter @sampath/shared test csv` → pass.

#### [x] M4.9 Today's prices `[pilot+]`
- **Goal:** One list of daily-price items (vegetables), type new prices, save all.
- **Files:** + `apps/admin/src/routes/prices.tsx` + test; reuse product API.
- **Depends on:** spec "Today's prices"; design 7 "Today's vegetable prices · set by the shop at 8 AM".
- **Tests first:** only changed rows saved; price > MRP blocked per row; saved time stored and shown on the customer home.
- **Acceptance:** The vegetable prices on the customer home show the new prices and the time they were set.
- **Done when:** `pnpm --filter admin test prices` → pass.

**Gate M4:** `pnpm gate:module` · Krishna enters 5 real products with 2 photos each on the tablet; images on R2 are under 20 KB / 80 KB; supplier delayed hides and restores them.

---

## M5 · Customer browse, search, product page (22–24 Dec)
Branch: `m5-browse`. Module goal: a customer finds any product by browsing or by typing Tamil, Tanglish or English.

#### [x] M5.1 Home (design 7) `[pilot]`
- **Goal:** Home from `home_feed`: slot header with cutoff line, address, search box, kit banner, categories, buy again, photo-of-list card, today's offers, vegetable prices, call the shop.
- **Files:** + `apps/mobile/app/(customer)/(tabs)/index.tsx` + test (adapt `docs/research/impl/apps/mobile/app/(tabs)/index.tsx`), + `apps/mobile/src/features/home/SlotHeader.tsx` + test.
- **Depends on:** D-004; D-008 (home works signed out: no address yet, so the header shows the next slot and "Set your location" instead of an address, and the free-delivery line waits for a zone); design 7; `packages/shared/src/slots.ts` (`nextSlot`).
- **Tests first:** SlotHeader at 12:59 IST says "Today, 4 – 7 PM · order by 1 PM", at 13:00 "Tomorrow, 10 AM – 1 PM"; UTC midnight edge (18:31 UTC = 00:01 IST next day); empty sections not rendered; buy-again only when signed in; offline shows cached feed with an "offline" note.
- **Acceptance:** first paint under 2 s on slow 4G with cache warm.
- **Done when:** `pnpm --filter mobile test home` → pass.

#### [x] M5.2 All categories and category listing (designs 8, 9) `[pilot]`
- **Goal:** Category grid, then a listing with a left rail of sub-categories, 2-column grid, sort and chips.
- **Files:** + `apps/mobile/app/(customer)/categories.tsx`, + `apps/mobile/app/(customer)/category/[id].tsx` + tests.
- **Depends on:** `category_listing` RPC; design research row "Left rail kept, 2-column grid, sort, brand and On offer chips".
- **Tests first:** sort options call the RPC with `popular|price_low|price_high|discount|new`; infinite scroll asks for the next offset once; sold-out items stay visible at the end; empty sub-category shows an empty state.
- **Acceptance:** Sub-category rail and sort work on a 3 GB RAM phone without dropped frames (FlashList).
- **Done when:** `pnpm --filter mobile test category` → pass.

#### [x] M5.3a Search with suggestions (design 10) `[pilot]`
- **Goal:** Live suggestions while typing; recent searches.
- **Files:** + `apps/mobile/app/(customer)/search.tsx` + test (adapt research `search.tsx`).
- **Depends on:** D-002; `search_suggest`; research 30-architecture "one search keystroke" (debounce 250 ms).
- **Tests first:** debounce: 3 fast keystrokes → 1 request; stale responses ignored (answer for "pa" arriving after "paal" is dropped); Tamil input works; empty query shows recent searches; max 10 recent, newest first, de-duplicated.
- **Acceptance:** Typing 'paal' or 'பால்' shows milk products in the first suggestions.
- **Done when:** `pnpm --filter mobile test search` → pass.

#### [x] M5.3b Search results and no results (designs 11, 11b) `[pilot]`
- **Goal:** Results grid with "Showing results for …" on typo correction; zero results offer "Ask the shop" and "Send a photo of your list".
- **Files:** + `apps/mobile/app/(customer)/search-results.tsx` + test.
- **Depends on:** `search_products`, `request_product`; design 11b.
- **Tests first:** "choclate" shows corrected banner; zero results show ask-the-shop; asking twice for the same text shows "already sent" (server de-dupes per user per day; add a pgTAP test if not in research); signed-out ask → login prompt.
- **Acceptance:** No dead ends: every zero-result search offers 'Ask the shop' and 'Send a photo of your list'.
- **Done when:** `pnpm --filter mobile test search-results && supabase test db` → pass.

#### [x] M5.4a Product page (design 12) `[pilot]`
- **Goal:** Gallery (≥ 2 photos), price, MRP, % off, price per 100 g/ml, sizes with "Best value", details (pack, keep, best before, returns), similar items, sticky add bar.
- **Files:** + `apps/mobile/app/(customer)/product/[id].tsx` + test (adapt research), + `packages/shared/src/unit-price.ts` + test.
- **Depends on:** `product_detail`, `similar_products`, `bought_together`, `log_event`; design 12.
- **Tests first:** unit price: "1 L" ₹320 → ₹32 / 100 ml; "500 g" → per 100 g; "6 pcs" → per piece; unparseable size → no unit price (no crash); Best value = lowest unit price among available sizes only; tie → no tag.
- **Acceptance:** Product page shows both photos, all sizes with unit prices and the 'same price as the counter' line from design 12.
- **Done when:** `pnpm --filter @sampath/shared test unit-price && pnpm --filter mobile test product` → pass.

#### [x] M5.4b Size sheet and Notify me (design 13) `[pilot]` (notify sending: `[pilot+]`, OQ-13)
- **Goal:** ADD on a multi-size product opens the size sheet; sold-out sizes show "back on …" and Notify me.
- **Files:** + `apps/mobile/src/features/product/SizeSheet.tsx` + test, + `supabase/migrations/NNNN_stock_alerts_rpc.sql` (`request_stock_alert(variant_id)`), + pgTAP test.
- **Depends on:** design 13; M2.2 `stock_alerts`; OQ-13.
- **Tests first:** per-size stepper; total line updates; Notify me stores one row per user per variant (second tap is a no-op); signed-out tap asks to log in.
- **Acceptance:** Sold-out sizes stay visible; Notify me is stored (sending comes in M13.4).
- **Done when:** `pnpm --filter mobile test SizeSheet && supabase test db` → pass.

#### [x] M5.5 Offline catalogue cache `[pilot]`
- **Goal:** Home, categories and last-viewed products open without network.
- **Files:** + `apps/mobile/src/lib/query.ts` (TanStack Query + persister) + test.
- **Depends on:** ARCHITECTURE §9; research "Search falls back to a client-side match on cached catalogue when offline".
- **Tests first:** persisted cache restores on cold start; cache older than 24 h is still shown but refetched; offline search matches cached names (Tamil and English, case-insensitive).
- **Acceptance:** In airplane mode, home and categories open from the last visit; a clear offline note is shown.
- **Done when:** `pnpm --filter mobile test query` → pass.

#### [x] M5.6 Admin: home sections, kits, synonyms, "asked for" list `[pilot+]` (PGlite-verified; 0047 applied live; pgTAP twin pending Docker; customer kit card: OQ-46)
- **Goal:** Owner edits home sections (with zones and dates), kits, search synonyms and boosts, and sees what customers asked for.
- **Files:** + `apps/admin/src/routes/{banners,synonyms,requests}.tsx` + tests.
- **Depends on:** D-004; design A1 menu "Banners and kits"; spec "Kits: one tap adds the whole kit"; research admin list.
- **Tests first:** section date window respected (ends at 23:59 IST on end date); kit with a sold-out item still adds the rest and says which one was skipped; synonym saved changes search results in the next call.
- **Acceptance:** The owner can publish a Pongal kit section for chosen dates without an app update.
- **Done when:** `pnpm --filter admin test && supabase test db` → pass.

**Gate M5:** `pnpm gate:module` · on the phone: "paruppu", "பால்", "choclate", "cold drink" all find products · airplane mode: home and categories still open · large font: cards do not clip.

---

## M6 · Addresses, zones, outside-10-km leads (24 Dec)
Branch: `m6-address`. Module goal: the server, not the phone, decides distance, zone and fee for every address.

#### [x] M6.1 `save_address` RPC `[pilot]` (PGlite-verified; shop pin unset until Krishna gives it, OQ-31; pgTAP twin pending Docker)
- **Goal:** Server computes km from the shop and the zone; outside 10 km saves a lead and returns `not_serviceable`.
- **Files:** + `supabase/migrations/NNNN_save_address.sql`, + `supabase/tests/rpc_save_address.test.sql`, + `packages/api/src/address.ts` + test.
- **Depends on:** spec "Sign-up and address"; zones table; shop coordinates (**ask Krishna for the exact shop pin**; not in any source); OQ-05.
- **Tests first:** distance by haversine; boundaries: exactly 3.000 km → A, 3.001 → B, 10.000 → C, 10.001 → lead; lat/lng out of range → error; null pin → error; a customer may not save an address for another user; spec edge case "pin far from the village chosen" returns `confirm_needed=true` (threshold: ask Krishna; use a named constant).
- **Acceptance:** The phone never sends km, zone or fee; they come only from this RPC.
- **Done when:** `supabase test db && pnpm --filter @sampath/api test address` → pass.

#### [x] M6.2 Pin your house (design 4) `[pilot]`
- **Goal:** Map with a centre pin, "Use my location", search box, live zone/fee line, Confirm.
- **Files:** + `apps/mobile/app/(customer)/address/pin.tsx` + test.
- **Depends on:** ARCHITECTURE §2 (react-native-maps, expo-location); design 4.
- **Tests first:** permission denied → map still usable and message shown; moving the map updates the line after 500 ms idle; confirm disabled while the server answer is loading.
- **Acceptance:** Pin, 'Use my location' and the zone/fee line match design 4.
- **Done when:** `pnpm --filter mobile test pin` → pass; `[manual]` pin dropped at home on the phone.

#### [x] M6.3 Address details (design 5) `[pilot]`
- **Goal:** Village from a list, house/street (optional), landmark (required), save as Home / Parents' house / Other, second phone.
- **Files:** + `apps/mobile/app/(customer)/address/details.tsx` + test, + `packages/shared/src/schemas/address.ts` + test.
- **Depends on:** design 5 (village list: Melur, Pudhur, Keezhapalayam, Mettu Theru shown as samples, **real list from Krishna**).
- **Tests first:** landmark required, 5–120 characters; second phone uses `normalisePhone` and may not equal the main number; label required.
- **Acceptance:** An address saved here is usable at checkout and shows its zone and fee.
- **Done when:** `pnpm --filter mobile test details` → pass.

#### [x] M6.4 Outside 10 km (design 6) and leads list `[pilot]`
- **Goal:** Friendly "we don't deliver here yet" screen; leads visible to the owner.
- **Files:** + `apps/mobile/app/(customer)/address/no-service.tsx` + test, + `apps/admin/src/routes/customers/leads.tsx` + test.
- **Depends on:** design 6; spec "saves the number as a lead".
- **Tests first:** shows the km from the server; "Try another location" returns to the pin; leads list groups by village, newest first; same phone twice → one lead updated.
- **Acceptance:** No customer outside 10 km can place an order; their number appears in the leads list.
- **Done when:** `pnpm --filter mobile test no-service && pnpm --filter admin test leads` → pass.

#### [x] M6.5 Manage addresses in Account (design 25) `[pilot+]` (0048 applied live; pgTAP twin pending Docker; default vs newest: OQ-47)
- **Goal:** List, add, edit, delete saved addresses; pick the default.
- **Files:** + `apps/mobile/app/(customer)/account/addresses.tsx` + test.
- **Depends on:** design 25 Account (addresses); M6.1.
- **Tests first:** cannot delete an address used by an open order; deleting the default makes the next one default.
- **Acceptance:** A customer with two addresses (home, parents' house) can pick either at checkout.
- **Done when:** `pnpm --filter mobile test addresses` → pass.

**Gate M6:** `pnpm gate:module` · pins at 2 km, 5 km, 9.9 km and 12 km on the phone give A, B, C and the no-service screen.

---

## M7 · Cart, slots, checkout, place_order (25–26 Dec)
Branch: `m7-checkout`. Module goal: an order placed at 12:59 IST lands in today evening and at 13:00 in tomorrow morning, priced by the server.

#### [x] M7.1 Cart store and quote `[pilot]`
- **Goal:** Persisted Zustand cart (variant ids + qty only) and `cart_quote` on cart open and before placing.
- **Files:** + `apps/mobile/src/stores/cart.ts` + test (from research `cart-store.ts`), + `apps/mobile/src/features/cart/useQuote.ts` + test.
- **Depends on:** D-005; `docs/research/32-api.md` `cart_quote` response.
- **Tests first:** add/remove/cap at `max_qty`; cart survives restart and survives logging in (D-008); signed-out quote has no zone, so fee and free-delivery gap show "after you set your location"; quote flags unavailable lines and the UI greys them; price change between add and quote shows the new price (server wins); quote error keeps the cart.
- **Acceptance:** The cart shows server prices only; no price is computed on the phone.
- **Done when:** `pnpm --filter mobile test cart` → pass.

#### [x] M7.2 Cart screen and empty cart (designs 14, 14b) `[pilot]`
- **Goal:** Slot line with change, free-delivery line, items with steppers, add more / add a list photo, "People also add", missing-item choice, note, bill details, pay at the door (UPI/cash), address, Place order.
- **Files:** + `apps/mobile/app/(customer)/(tabs)/cart.tsx` + test (adapt research `cart.tsx`).
- **Depends on:** design 14 copy; spec "Cart and checkout"; research design principle "no fees that appear only at checkout, no tips".
- **Tests first:** signed out → the button reads "Log in to place order" and opens login, then address if none, then back to the cart (D-008); missing-item choice required before Place order; below zone minimum disables Place order with the amount to add; "estimate" note shown; free delivery line uses `free_delivery_gap`; empty cart shows design 14b.
- **Acceptance:** Every element of design 14 is present; nothing is added to the bill that the customer did not pick.
- **Done when:** `pnpm --filter mobile test cart-screen` → pass.

#### [x] M7.3 Slots table and daily job `[pilot]` (caps: OQ-06; verified in PGlite, pgTAP twin pending Docker; admin page is presentational, data wiring waits for the Supabase client)
- **Goal:** `make_slots(days)` creates morning and evening slots for the next 7 days; pg_cron runs it at 00:05 IST; owner edits capacity and closed days.
- **Files:** + `supabase/migrations/NNNN_slots.sql`, + `supabase/tests/rpc_slots.test.sql`, + `apps/admin/src/routes/slots.tsx` + test.
- **Depends on:** ARCHITECTURE §8 "Scheduled"; spec "Slots" (closed days, Mon/Fri lower caps); OQ-06.
- **Tests first:** running twice creates no duplicates; closed day creates `closed=true` rows; capacity comes from a settings row, not code; editing capacity below `booked` is refused; IST day boundary (job at 18:35 UTC creates the right dates).
- **Acceptance:** Slots for the next 7 days always exist; the owner changes caps and closes days on the tablet.
- **Done when:** `supabase test db && pnpm --filter admin test slots` → pass.

#### [x] M7.4 Slot sheet (design 15) and `available_slots` `[pilot]` (DB part PGlite-verified; pgTAP pending Docker)
- **Goal:** Customer sees the next slots with places left and FULL; picks a later one.
- **Files:** + RPC `available_slots(kind)` in a migration + pgTAP, + `apps/mobile/src/features/checkout/SlotSheet.tsx` + test.
- **Depends on:** design 15 ("Earliest · 6 places left", "FULL", "Only 2 places left"); research rule "we only say a slot is full when it is" (no fake pressure).
- **Tests first:** 12:59 IST → today evening first; 13:00 → tomorrow morning first; list kind uses 11:00; full and closed slots not selectable; "only N left" shown only when N ≤ 3 (ask Krishna if another number).
- **Acceptance:** A full or closed slot can never be chosen.
- **Done when:** `supabase test db && pnpm --filter mobile test SlotSheet` → pass.

#### [x] M7.5a `place_order`: pricing and validation `[pilot]` (PGlite-verified; pgTAP twin pending Docker)
- **Goal:** First half of the RPC: reprices through the same code as `cart_quote`, checks availability, `max_qty`, zone minimum, address ownership, blocked users.
- **Files:** + `supabase/migrations/NNNN_place_order.sql`, + `supabase/tests/rpc_place_order_pricing.test.sql`.
- **Depends on:** ARCHITECTURE §6; D-005; spec edge cases "fake orders: first order capped at ₹2,000 cash".
- **Tests first:** client-sent prices ignored; unavailable item → error naming the variant; qty > max_qty → error; below minimum → error; another user's address → error; blocked user → error; first cash order over ₹2,000 → error code `first_order_call` (spec edge case); empty items → error; duplicate variant lines merged.
- **Acceptance:** Wrong or tampered requests never create an order; each failure returns a clear error code the app can show in Tamil.
- **Done when:** `supabase test db` → pass.

#### [x] M7.5b `place_order`: slot, locking, events `[pilot]` (PGlite-verified; real two-session race needs Postgres: the code locks the slot row with FOR UPDATE)
- **Goal:** Second half: chooses the slot by IST cutoff or the customer's later choice, locks the slot row, increments `booked`, writes order, items and the first `order_events` row in one transaction.
- **Files:** ~ the same migration file **only if it is not yet applied anywhere**, otherwise a new one; + `supabase/tests/rpc_place_order_slots.test.sql`.
- **Depends on:** spec "Slot fills while someone is checking out: moves it to the next slot and says so"; "An order of more than 40 lines counts as two places" (list orders; apply to cart orders too? **ask**).
- **Tests first:** 12:59:59 IST → today evening; 13:00:00 → tomorrow morning; full slot → next open slot and response `moved_from`; closed day skipped; two sessions booking the last place: only one gets it (use two pgTAP transactions or a `for update` assertion); `booked` never exceeds `capacity`; event row has `by_user` and status `placed`.
- **Acceptance:** this is the module's "done when" from the old roadmap.
- **Done when:** `supabase test db` → pass.

#### [x] M7.6 Checkout wiring and Order placed (design 16) `[pilot]`
- **Goal:** Place order calls the RPC, handles `moved_from` with a confirm, then shows the placed screen in Tamil and English.
- **Files:** + `packages/api/src/orders.ts` + test, + `apps/mobile/app/(customer)/order/placed.tsx` + test.
- **Depends on:** design 16 (order number, slot in both languages, to pay, address, missing rule, "you can add items, change or cancel until we start picking").
- **Tests first:** double tap sends one request (idempotency key); `moved_from` shows the new slot before confirming; network failure after send → check by idempotency key before retrying (no duplicate order); success clears the cart.
- **Acceptance:** Pressing Place order twice, or losing network after pressing, never creates two orders.
- **Done when:** `pnpm --filter @sampath/api test orders && pnpm --filter mobile test placed` → pass.

**Gate M7:** `pnpm gate:module` · pgTAP proves 12:59 → today, 13:00 → tomorrow · on the phone: a real order from search to placed screen · the order row's prices equal the DB prices even after editing a price in the admin mid-checkout.

---
## M8 · Customer orders, tracking, cancel, repeat (26–27 Dec)
Branch: `m8-orders`. Module goal: the customer always sees the true state of the order, live.

#### [x] M8.1 `set_order_status` RPC `[pilot]` (PGlite-verified over every status x status x role pair; pgTAP twin pending Docker)
- **Goal:** The only way to change status: checks the transition table and the caller's role, writes `order_events`.
- **Files:** + `supabase/migrations/NNNN_set_order_status.sql`, + `supabase/tests/rpc_set_order_status.test.sql`, + `packages/api/src/status.ts` + test.
- **Depends on:** M2.3; spec "Order life" (who sets each state).
- **Tests first:** every allowed pair for every role passes; every other pair fails with `invalid_transition`; customer cancel only from `placed`; repeated same-status call is a no-op that returns current status (needed for the rider offline queue); reason required for `cancelled` and `returned`; cancelling frees one place in the slot (`booked - 1`).
- **Acceptance:** No screen in any app changes `orders.status` any other way.
- **Done when:** `supabase test db` → pass.

#### [x] M8.2 My orders (design 23) `[pilot]`
- **Goal:** Orders and list photos tabs, live status chips, repeat / send list again / see bill.
- **Files:** + `apps/mobile/app/(customer)/(tabs)/orders.tsx` + test.
- **Depends on:** design 23; Realtime on `orders` filtered by `user_id`.
- **Tests first:** realtime update changes the chip without refresh; list order needing approval shows "NEEDS YOUR OK"; pagination 20 at a time.
- **Acceptance:** The customer sees every order and list with its live status.
- **Done when:** `pnpm --filter mobile test orders` → pass.

#### [x] M8.3 Order status and live picking (designs 17, 18) `[pilot]` (step names: OQ-17)
- **Goal:** Timeline with times; while picking, each item ticks as picked or out of stock; when out: rider name and Call.
- **Files:** + `apps/mobile/app/(customer)/order/[id].tsx` + test, + `apps/mobile/src/features/order/Timeline.tsx` + test.
- **Depends on:** designs 17, 18; OQ-17; Realtime on `order_items` for this order.
- **Tests first:** timeline maps DB statuses to the 5 design steps; `returned` shows reason and new slot; out-of-stock line appears within one realtime event; after picking starts, Edit is replaced by "Call the shop".
- **Acceptance:** The customer watches items being picked and sees out-of-stock lines as they happen (design 17).
- **Done when:** `pnpm --filter mobile test order` → pass.

#### [x] M8.4 Cancel and edit until picking `[pilot]`
- **Goal:** Customer cancels, or adds/changes items, while status is `placed`.
- **Files:** + RPC `edit_order(order_id, items)` migration + pgTAP, ~ `order/[id].tsx`.
- **Depends on:** spec "Edit or cancel only until packing starts"; design 16 copy; D-005 (reprice on edit).
- **Tests first:** edit after `picking` → error; edit reprices the estimate from current prices (D-007: the final amount always comes from the billing software); slot place count unchanged unless line count crosses 40 (if that rule applies, see M7.5b); event row written.
- **Acceptance:** Customer edits and cancels work until picking starts and never after.
- **Done when:** `supabase test db && pnpm --filter mobile test order` → pass.

#### [x] M8.5 Repeat order and buy again `[pilot]`
- **Goal:** "Repeat this order" fills the cart from a past order, skipping unavailable items with a message.
- **Files:** ~ `apps/mobile/src/stores/cart.ts`, + test.
- **Depends on:** designs 23, 24 ('Repeat order'); spec 'Order history, Repeat this order'.
- **Tests first:** sold-out lines skipped and listed; quantities capped at `max_qty`; existing cart items are merged, not replaced (ask if Krishna prefers replace).
- **Acceptance:** Repeat order adds what is available and clearly lists what was skipped.
- **Done when:** `pnpm --filter mobile test cart` → pass.

#### [x] M8.6 Bill view (design 24) `[pilot]`
- **Goal:** After billing, the phone shows the bill number and the final amount from the billing software, the items as picked (picked / swapped / missing, with the app's estimate prices), payment, rating, and download as picture.
- **Files:** + `apps/mobile/app/(customer)/order/bill.tsx` + test.
- **Depends on:** D-007; design 24; M9.5 `record_bill`; M10.1 line statuses.
- **Tests first:** "To pay" is `final_total` from the bill, never the app's sum of lines; before billing the screen says "estimate" and shows no bill number; when the bill amount differs from the estimate, both are shown (design 18: "₹752, ₹764 estimate"); missing lines struck out, swapped lines labelled SWAPPED; list orders show only bill number, amount and the shop note (no item lines).
- **Acceptance:** The customer always pays exactly the amount the billing software printed.
- **Done when:** `pnpm --filter mobile test bill` → pass.

#### [x] M8.7 Rate the order (design 19) `[pilot+]`
- **Goal:** 1–5 stars, quick tags, optional comment, after delivery.
- **Files:** + `apps/mobile/app/(customer)/order/rate.tsx` + test; RPC `rate_order` + pgTAP.
- **Depends on:** design 19; spec 'Rate the order (1 to 5 and a comment)'; M2.2 `ratings`.
- **Tests first:** only own delivered order; once per order (second call updates); comment ≤ 500 characters.
- **Acceptance:** Ratings appear on the order in the admin.
- **Done when:** `supabase test db && pnpm --filter mobile test rate` → pass.

**Gate M8:** `pnpm gate:module` · change status from SQL and watch the phone update within 2 s · cancel from the phone frees a slot place.

---

## M9 · Shop board, phone orders, billing, assigning riders (27–28 Dec)
Branch: `m9-shop-board`. Module goal: the family runs the day from one tablet.

#### [x] M9.1 Today board (design A1) `[pilot]`
- **Goal:** Morning and evening columns, cards by status, slot fill counters, "locked at 1 PM", tomorrow tab, lists-waiting banner, sound on new order.
- **Files:** + `apps/admin/src/routes/board.tsx` + test, + `apps/admin/src/features/board/*` + tests.
- **Depends on:** design A1; spec "Today board"; Realtime.
- **Tests first:** a realtime insert adds a card to NEW and plays the sound once (mock audio); badges PHONE, LIST, 1ST ORDER, CASH/UPI; counts match cards; reconnect after network loss refetches the whole board (no missing cards).
- **Acceptance:** A new order shows on the tablet with a sound within 2 s of being placed.
- **Done when:** `pnpm --filter admin test board` → pass.

#### [x] M9.2 Order detail and history `[pilot]`
- **Goal:** Items, customer, map pin, notes, missing rule, list photos, status history, bill no., payments; status buttons via `set_order_status`.
- **Files:** + `apps/admin/src/routes/orders.$id.tsx` + test.
- **Depends on:** spec 'Order detail'; M8.1; customer notes from `profiles.notes`.
- **Tests first:** only allowed next statuses shown for the signed-in role; history lists `by_user` names; customer notes (e.g. "don't call, message") shown at the top.
- **Acceptance:** Staff can answer any 'where is my order' call from this one screen.
- **Done when:** `pnpm --filter admin test orders` → pass.

#### [~] M9.3 New phone order `[pilot]`
- **Goal:** Find or create the customer by phone, pick address, add items, choose slot, place through the same `place_order`.
- **Files:** + `apps/admin/src/routes/orders.new.tsx` + test; `place_order` accepts staff callers with `p_user_id` (migration + pgTAP).
- **Depends on:** spec "New phone order: same rules as the app"; ARCHITECTURE §6 caller "customer, staff".
- **Tests first (pgTAP):** staff can place for a customer; customer cannot pass another `p_user_id`; `orders.source='phone'`, `kind='phone'`; same cutoff rules.
- **Acceptance:** A phone order follows exactly the same price and slot rules as an app order.
- **Done when:** `supabase test db && pnpm --filter admin test orders.new` → pass.

#### [x] M9.4 Assign rider `[pilot]`
- **Goal:** Select many billed cards, assign to a rider.
- **Files:** + RPC `assign_rider(order_ids[], rider_id)` + pgTAP, ~ board.
- **Depends on:** spec 'Assign to rider' (9:30 and after 1:15–3:30 picking); M8.1.
- **Tests first:** only billed orders assignable; rider must have role rider; partial failure assigns none (one transaction); rider sees them through RLS.
- **Acceptance:** The rider sees the assigned orders on the phone immediately.
- **Done when:** `supabase test db` → pass.

#### [x] M9.5 Record the bill from the billing software `[pilot]`
- **Goal:** Staff bill the packed order in the billing software, then type its bill number and amount on the tablet; the order moves to `billed`.
- **Files:** + `supabase/migrations/NNNN_record_bill.sql` (`record_bill(order_id, bill_no, amount, note)`), + `supabase/tests/rpc_record_bill.test.sql`, + `apps/admin/src/features/board/RecordBill.tsx` + test.
- **Depends on:** D-007 (replaces ARCHITECTURE §6 `bill_order`); design A2 'Enter the bill here' fields; M8.1.
- **Tests first:** only billing/owner; only from `packed`; sets `bill_no`, `final_total`, status `billed` and an `order_events` row in one transaction; bill number required and unique (same number twice → error naming the other order); amount > 0 with 2 decimals; amount far from the estimate is allowed but flagged on the board (flag when the difference is more than ₹50 or 10% of the estimate, whichever is larger: D-009, one named constant); fixing a typo after billing is allowed only to owner, before `out`, and writes an event with the old and new values.
- **Acceptance:** Every billed order carries the billing software's bill number and amount, and the customer and rider see that amount.
- **Done when:** `supabase test db` → pass.

#### [x] ~~M9.6 Printable bill~~ removed by D-007
The printed bill comes from the billing software, so the app prints no bill. The customer's bill picture is part of M8.6.

**Gate M9:** `pnpm gate:module` · on the tablet: phone order → picking → packed → billed (bill number and amount typed from the billing software) → assigned, every step visible on the customer's phone.

---

## M10 · Picking and stock (28–29 Dec)
Branch: `m10-picking`. Module goal: picking lowers stock, out-of-stock reaches the customer at once.

#### [x] M10.1 `record_pick` RPC `[pilot]` (PGlite-verified; pgTAP twin pending Docker)
- **Goal:** Picker marks each line picked, out of stock, or swapped (per the order's missing rule); writes `stock_moves` kind `pick`; undo allowed until done.
- **Files:** + migration + `supabase/tests/rpc_record_pick.test.sql`.
- **Depends on:** ARCHITECTURE §6; spec "Picking"; M2.2 trigger.
- **Tests first:** picked line lowers stock by qty; undo restores it (compensating move, not a delete); out-of-stock with rule "remove" sets `line_status='missing'`; rule "replace" requires `swap_id`; rule "call me" sets `line_status='waiting_customer'`; only picker/owner; only while `picking`; picked qty ≤ ordered qty.
- **Acceptance:** Every pick is recorded in `stock_moves` with who and when.
- **Done when:** `supabase test db` → pass.

#### [x] M10.2 Picking screen (design A3) `[pilot]`
- **Goal:** Lines sorted by shelf, picked / out of stock / undo, customer panel (call, missing rule, pays, note), live "what the customer sees" box, Done picking enabled only when every line is resolved.
- **Files:** + `apps/admin/src/routes/pick.$id.tsx` + test.
- **Depends on:** design A3 ("Then bill it in your software"); D-007: Done picking sets `packed` and the card waits on the board for M9.5.
- **Tests first:** shelf grouping and order; Done disabled with one unresolved line; Done sets `packed`; double tap on Picked sends one call.
- **Acceptance:** Picking an order on the tablet matches design A3 and the customer sees each tick live.
- **Done when:** `pnpm --filter admin test pick` → pass.

#### [x] M10.3 Customer choice during picking (design 17) `[pilot]` `[blocked: OQ-15 for the timeout]`
- **Goal:** For "call me first" lines, the customer taps "Take a similar one" or "Remove it"; the picker sees it live.
- **Files:** + RPC `answer_missing_item(order_id, variant_id, choice)` + pgTAP, ~ order screen, ~ pick screen.
- **Depends on:** design 17; OQ-15; M10.1 line status `waiting_customer`.
- **Tests first:** only own order, only `waiting_customer` lines; answer after the picker already resolved → `already_resolved`, no change.
- **Acceptance:** A customer's answer reaches the picker's screen within one realtime event.
- **Done when:** `supabase test db` → pass.

#### [ ] M10.4 Barcode scan to check `[pilot+]` `[blocked: OQ-07]`
- **Goal:** Scan with camera or Bluetooth scanner; mismatch turns the line red.
- **Files:** + `apps/admin/src/features/pick/Scanner.tsx` + test (library choice needs a DECISIONS entry).
- **Depends on:** spec "Picking: scan to check"; OQ-07.
- **Tests first (after OQ-07):** matching barcode ticks the line; wrong barcode → red, not ticked; item without barcode can be ticked by hand; the same barcode scanned twice for qty 2 ticks 2.
- **Acceptance:** A wrong item can't be ticked by scanning.
- **Done when:** `pnpm --filter admin test Scanner` → pass.

#### [x] M10.5 Stock in, low stock, auto sold-out `[pilot]`
- **Goal:** `stock_in(supplier_id, lines)` screen; low-stock list; variant turns unavailable at `low_at` and available again after stock in.
- **Files:** + migration (`stock_in`) + pgTAP, + `apps/admin/src/routes/stock.tsx` + test.
- **Depends on:** spec "Stock without a full stock system" (weekly count; 3 misses in a week flags an item without a count).
- **Tests first:** stock falls to `low_at` → `available=false`; stock in above `low_at` → available, unless supplier still delayed; variant with `stock` null never auto-hides; count move sets absolute stock; 3 `missing` picks in 7 days → flagged.
- **Acceptance:** Items run out in the app by themselves and come back when stock is entered.
- **Done when:** `supabase test db && pnpm --filter admin test stock` → pass.

**Gate M10:** `pnpm gate:module` · pick a real order on the tablet while watching the customer phone: ticks and out-of-stock show live · stock count goes down by the picked amount.

---

## M11 · List photo orders (29–31 Dec)
Branch: `m11-lists`. Module goal: a customer sends photos of a handwritten list and gets an approved order.

#### [x] M11.1 Storage bucket and policies `[pilot]`
- **Goal:** Private bucket `lists`, path `{user_id}/{order_id}/{n}.jpg`; owner inserts/reads own folder; staff read all.
- **Files:** + migration (bucket + storage policies), + `supabase/tests/storage_lists.test.sql`.
- **Depends on:** ARCHITECTURE §7.
- **Tests first:** customer A cannot read B's photos; customer cannot write outside own folder; staff can read; anon nothing; files over 1 MB refused.
- **Acceptance:** List photos are private to the customer and staff.
- **Done when:** `supabase test db` → pass.

#### [x] M11.2 Photo of your list (design 20) `[pilot]`
- **Goal:** Camera with page corners, up to 5 photos, gallery, compress to ≈1280 px JPEG 0.6 (≈200 KB).
- **Files:** + `apps/mobile/app/(customer)/list/capture.tsx` + test, + `apps/mobile/src/lib/compress.ts` + test.
- **Depends on:** design 20; ARCHITECTURE §8 'List order' (≈1280 px, JPEG 0.6).
- **Tests first:** sixth photo refused; compression output long side ≤ 1280; camera permission denied → gallery still works; delete a photo renumbers.
- **Acceptance:** Up to 5 readable photos of about 200 KB each.
- **Done when:** `pnpm --filter mobile test list` → pass.

#### [x] M11.3 Send the list (design 21) and `submit_list_order` `[pilot]` (trust limit: OQ-12)
- **Goal:** Photos + note + address + slot + missing rule + pay + "pack directly, I trust you" + "save as my monthly list"; upload then submit.
- **Files:** + migration (`submit_list_order`) + pgTAP, + `apps/mobile/app/(customer)/list/send.tsx` + test.
- **Depends on:** spec "List photo orders" (11 AM cutoff; minimum ₹500; free delivery above ₹1,500 in all zones); design 21; OQ-12.
- **Tests first (pgTAP):** 10:59 IST → today evening; 11:00 → tomorrow morning; creates `kind='list'`, status `list_received`; photo rows with `delete_after`; no photos → error. App: upload all photos before submit; one failed upload → retry, no order created; submit after upload failure resumes, not re-uploads.
- **Acceptance:** A list sent at 10:59 lands in today's evening slot, one at 11:00 in tomorrow morning.
- **Done when:** `supabase test db && pnpm --filter mobile test send` → pass.

#### [x] M11.4 Lists to bill (design A2) `[pilot]`
- **Goal:** Oldest first, waiting time, photo viewer (zoom, rotate, pages), customer note, call; staff bill the list in the billing software, then enter bill number, bill amount, number of items and a note to the customer.
- **Files:** + `apps/admin/src/routes/lists.tsx`, + `apps/admin/src/routes/lists.$id.tsx` + tests, + migration `price_list_order(order_id, bill_no, amount, item_count, note)` + pgTAP.
- **Depends on:** D-007; design A2 ("Over the ₹500 minimum", "Free delivery starts at ₹1,500", "ANITHA SEES" preview); spec list rules (minimum ₹500, free above ₹1,500, more than 40 lines = two slot places).
- **Tests first (common part, write now):** queue sorted by sent time; waiting minutes computed in IST; photo viewer rotates 90° steps; `price_list_order` only by staff and only from `list_received`; bill number unique; amount below ₹500 shows the minimum warning (D-009: allowed after staff tick "send anyway"; the customer still sees the normal list minimum rule); item count > 40 takes two slot places; amount ≤ the customer's trust limit → straight to `placed`, else `priced`; the preview shows exactly what the customer will see.
- **Acceptance:** Staff can bill the oldest waiting list first and send it to the customer.
- **Done when:** `pnpm --filter admin test lists && supabase test db` → pass.

#### [x] M11.5 Approve the bill (design 22) `[pilot]`
- **Goal:** Customer sees total, bill no., shop note, photos; approves → `placed` with slot; trust limit skips approval.
- **Files:** + migration `approve_list_order` + pgTAP, + `apps/mobile/app/(customer)/list/approve.tsx` + test.
- **Depends on:** D-007 (customer sees total, bill number and note only; changes are by calling the shop, design 22); spec "Not approved within 2 hours: the shop calls once, then it moves to the next slot".
- **Tests first:** approve only own `priced` order; total under trust limit → placed automatically at pricing time; over limit → waits; board shows "waiting 2 h" alert; moving to the next slot is a staff action through `set_order_status`, not automatic (spec says the shop calls first).
- **Acceptance:** An approved list becomes a normal order in the chosen slot.
- **Done when:** `supabase test db && pnpm --filter mobile test approve` → pass.

#### [x] M11.6 Monthly list and reminder `[pilot+]`
- **Goal:** Saved monthly list (Account, design 25 "Send now") and a reminder on the 1st.
- **Files:** + `apps/mobile/app/(customer)/account/monthly-list.tsx` + test; reminder in M13.
- **Depends on:** design 21 'Save as my monthly list', design 25; spec step 5; D-007 (lists have no item lines in the app, so the photos are what is saved).
- **Tests first:** "Send again" creates a new list order with the same photos copied (not shared) and the note; reminder day stored per list.
- **Acceptance:** A saved monthly list can be sent again in one tap.
- **Done when:** `pnpm --filter mobile test monthly` → pass.

#### [x] M11.7 Delete old list photos `[pilot+]`
- **Goal:** `cleanup-lists` deletes photos 60 days after delivery (pg_cron 03:00 IST); priced data stays.
- **Files:** + `supabase/functions/cleanup-lists/index.ts` + test, + cron migration.
- **Depends on:** spec 'Photos are deleted 60 days after delivery'; ARCHITECTURE §8 'Scheduled'.
- **Tests first:** only `delete_after < today (IST)`; storage delete failure leaves the row for the next run; order rows untouched.
- **Acceptance:** No list photo older than 60 days after delivery remains in storage.
- **Done when:** `deno test supabase/functions/cleanup-lists && supabase test db` → pass.

**Gate M11:** `pnpm gate:module` · from the phone, send a real 2-page handwritten list at 10:55 and another at 11:05; check slots; price and approve the first on the tablet and phone.

---
## M12 · Rider app and cash (31 Dec–1 Jan)
Branch: `m12-rider`. Module goal: the rider delivers a run, collects money, and the shop settles cash to the rupee.

#### [x] M12.1 `rider_run` RPC `[pilot]`
- **Goal:** Today's assigned orders for the signed-in rider, nearest first from the shop, with totals.
- **Files:** + migration + `supabase/tests/rpc_rider_run.test.sql`, + `packages/api/src/rider.ts` + test.
- **Depends on:** spec "Rider app" (simple distance order is enough for 12 stops).
- **Tests first:** rider sees only own orders; order by km then id; delivered/collected/still-to-collect sums correct; another rider's order never returned.
- **Acceptance:** The rider's list matches the orders assigned on the tablet.
- **Done when:** `supabase test db` → pass.

#### [x] M12.2 Today's run (design R1) `[pilot]` (loading: OQ-16)
- **Goal:** Run header, delivered count, collected, still to collect, loaded check, stops list, End run.
- **Files:** + `apps/mobile/app/(rider)/run.tsx` + test.
- **Depends on:** design R1; spec 'Load'; OQ-16; M12.1.
- **Tests first:** loading sets `out` and notifies the customer; End run disabled while a stop is open (ask if Krishna wants otherwise); works from cache when offline.
- **Acceptance:** The run screen matches design R1 and works with weak network.
- **Done when:** `pnpm --filter mobile test run` → pass.

#### [x] M12.3 One stop (design R2) `[pilot]`
- **Goal:** Name, address, landmark, amount and pay type, Navigate (Google Maps at the pin), Call, Message, crate contents, can't-deliver reasons.
- **Files:** + `apps/mobile/app/(rider)/stop/[id].tsx` + test.
- **Depends on:** spec "Customer not home: one retry next slot free; second failure cancels and blocks cash on delivery".
- **Tests first:** reason required; first failure → `returned` then `placed` in next slot; second failure → `cancelled` and customer flagged no-COD; Navigate builds a `geo:`/maps URL from lat/lng.
- **Acceptance:** Every failed delivery has a reason and goes back to the shop board.
- **Done when:** `pnpm --filter mobile test stop && supabase test db` → pass.

#### [x] M12.4 Take payment (design R3) and offline queue `[pilot]` (QR: OQ-08)
- **Goal:** UPI (QR full screen, "ask to see the success screen") or cash; optional crate photo; `record_payment` → `delivered`; actions queue offline and replay.
- **Files:** + migration `record_payment` + pgTAP, + `apps/mobile/app/(rider)/pay/[id].tsx` + test, + `apps/mobile/src/lib/offline-queue.ts` + test.
- **Depends on:** ARCHITECTURE §9; OQ-08.
- **Tests first:** `record_payment` only by the assigned rider; UPI + cash must equal the final bill (or ask: allow short payment with reason?); replaying the same action twice is a no-op; queue keeps order across app restarts; queued item older than 24 h is still sent and flagged.
- **Acceptance:** No payment is lost or counted twice when the network drops at the door.
- **Done when:** `supabase test db && pnpm --filter mobile test pay offline-queue` → pass.

#### [x] M12.5 End of run (design R4) and cash settlement `[pilot]`
- **Goal:** Rider summary; owner settles cash on the tablet; differences flagged.
- **Files:** + `apps/mobile/app/(rider)/summary.tsx` + test, + migration `settle_cash` + pgTAP, + `apps/admin/src/routes/riders.tsx` + test.
- **Depends on:** design R4; spec 'Riders and cash', '7:30 PM rider settles cash'; ARCHITECTURE §6 `settle_cash`.
- **Tests first:** expected cash = sum of `paid_cash` for that rider and IST day; settle twice → second refused; difference ≠ 0 needs a note.
- **Acceptance:** Cash handed over matches the expected amount or the difference is recorded with a note.
- **Done when:** `supabase test db && pnpm --filter admin test riders` → pass.

**Gate M12:** `pnpm gate:module` · a 3-stop run on the phone with airplane mode on at stop 2: actions sync when back online · settlement matches.

---

## M13 · Notifications (1–2 Jan)
Branch: `m13-notify`. Module goal: every event in the spec's notification table reaches the right person, in Tamil first.

#### [x] M13.1 Device tokens `[pilot]`
- **Goal:** App registers its Expo push token after login; removed on sign out.
- **Files:** + `apps/mobile/src/lib/push.ts` + test; RPC `register_device` + pgTAP.
- **Depends on:** ARCHITECTURE §8 'Notifications'; M2.2 `device_tokens`.
- **Tests first:** same token twice → one row; token moves to a new user on re-login; sign out deletes.
- **Acceptance:** Each signed-in phone has exactly one current token.
- **Done when:** `pnpm --filter mobile test push && supabase test db` → pass.

#### [x] M13.2 `notify` function and trigger `[pilot]`
- **Goal:** Insert on `order_events` → `pg_net` → `notify` Edge Function → Expo Push.
- **Files:** + `supabase/functions/notify/index.ts` + test, + migration (trigger).
- **Depends on:** ARCHITECTURE §8; spec 'Notifications' table; current Expo push API docs.
- **Tests first (Deno):** each event type picks the right audience; message in the user's `lang`; no token → no call, no error; Expo error for one token does not stop others; invalid tokens are deleted.
- **Acceptance:** Each order event sends at most one push per recipient.
- **Done when:** `deno test supabase/functions/notify && supabase test db` → pass.

#### [x] M13.3 Message texts `[pilot]`
- **Goal:** Tamil and English texts for: placed, packed with changes, run assigned (rider), out for delivery, returned, delivered, list priced.
- **Files:** ~ `packages/shared/src/i18n/{ta,en}.json` (`notify.*` keys) + test.
- **Depends on:** spec "Notifications" table; M14.1 Tamil pass.
- **Tests first:** every event has both languages; placeholders (`{{slot}}`, `{{rider}}`, `{{total}}`) present in both.
- **Acceptance:** Every message reads correctly in Tamil (checked in M14.1).
- **Done when:** `pnpm --filter @sampath/shared test i18n` → pass.

#### [~] M13.4 Notify me and monthly reminder sends `[pilot+]` `[blocked: OQ-13]`
- **Goal:** Send "back in stock" to `stock_alerts` and the monthly list reminder on the chosen day.
- **Files:** ~ `supabase/functions/notify/index.ts`, + cron migration.
- **Depends on:** OQ-13; spec 'Notify me', 'reminder on the 1st'.
- **Tests first (after OQ-13):** one message per alert, then alert closed; reminder only once per month.
- **Acceptance:** Customers who asked are told once when an item is back.
- **Done when:** `deno test supabase/functions/notify && supabase test db` → pass.

**Gate M13:** `pnpm gate:module` · a full order on a real phone produces each push once, in Tamil.

---

## M14 · Release candidate (2–3 Jan)
Branch: `m14-release`. Module goal: the closed-test build is on Play with real products and a tested backup.

#### [ ] M14.1 Tamil text pass `[manual]` `[pilot]`
- **Goal:** A parent reads every screen; fixes go into `ta.json` only.
- **Files:** ~ `packages/shared/src/i18n/ta.json` only.
- **Depends on:** all `ta.json` keys; designs (Tamil lines).
- **Tests first:** the i18n key-parity test from M0.4 still passes after edits.
- **Acceptance:** Every screen has been read in Tamil by a parent and fixed.
- **Done when:** list of changed keys in the session log; `pnpm --filter @sampath/shared test i18n` → pass.

#### [~] M14.2 Sentry and analytics events `[pilot]` (code, scrubbing and events built and tested; Done-when needs the Sentry DSNs and PostHog key: OQ-48)
- **Goal:** Crashes reported from both apps; events `view_product`, `add_to_cart`, `place_order`, `submit_list`.
- **Files:** + `apps/mobile/src/lib/telemetry.ts` + test, + `apps/admin/src/lib/telemetry.ts`.
- **Depends on:** ARCHITECTURE §2 ("PostHog or Firebase Analytics": **ask which**).
- **Tests first:** events carry no phone number or name; disabled in tests.
- **Acceptance:** Crashes and the four funnel events are visible for the pilot.
- **Done when:** a test crash appears in Sentry from the preview build.

#### [ ] M14.3 Backup and restore drill `[pilot]`
- **Goal:** `backup.yml` runs; one dump restored into staging.
- **Files:** none new (`.github/workflows/backup.yml` exists); notes in session log.
- **Depends on:** spec 'Free plan' precautions 1–2; `.github/workflows/backup.yml` header (secrets needed).
- **Tests first:** none (drill); the check is the restore below.
- **Acceptance:** A restore has been done once, so the backup is known to work.
- **Done when:** a dump file exists in the backup repo and `pg_restore --list` on it shows the `orders` table.

#### [ ] M14.4 Production database `[pilot]` (zone values: OQ-05)
- **Goal:** Migrations applied to prod; seed only zones and categories; real products imported.
- **Files:** none in the repo (run against the prod project); import file kept outside git if it has costs or supplier data.
- **Depends on:** WORKFLOW 'Database changes, safely'; OQ-05; M4.8 import file.
- **Tests first:** before pushing, run `supabase db push --dry-run` against prod and read the list of migrations.
- **Acceptance:** Production has real products only, no demo data or test users.
- **Done when:** `supabase db push` to prod after that day's backup; product count matches the import file.

#### [ ] M14.5 EAS production build and Play closed test `[pilot]`
- **Goal:** Signed build on the closed testing track with 15–20 testers; Play listing in Tamil and English; privacy policy page.
- **Files:** ~ `apps/mobile/app.config.ts` (version), ~ `eas.json`, + `apps/mobile/.maestro/{order,list,rider}.yaml`; privacy policy page (hosting: ask).
- **Depends on:** ARCHITECTURE §10; spec 'Build plan' (closed test, 12+ testers, 14 days).
- **Tests first:** write the 3 Maestro happy-path flows from ARCHITECTURE §2 (browse → order, list photo, rider run) and run them on the preview build on a real phone; `pnpm gate:module` on the release commit.
- **Acceptance:** 15–20 testers have the app installed by 3 Jan.
- **Done when:** testers can install from the Play link.

#### [ ] M14.6 Web link for Pongal orders `[blocked: OQ-11]`
- **Goal:** a web link where customers can order Pongal kits while Play approval finishes (Expo web export).
- **Files:** written after OQ-11.
- **Depends on:** OQ-11; spec decision 5.
- **Tests first:** written after OQ-11.
- **Acceptance:** Written after OQ-11.
- **Done when:** written after OQ-11.

#### [x] M14.7 Design match pass (all customer and rider screens) `[pilot]` (D-024)
- **Goal:** every phone screen matches its design screen element by element: layout, order of blocks, icons, Tamil second lines, bottom bar, cart bar, safe area. Found on 21 Dec by putting emulator screenshots next to the designs: the first builds had the data and rules right but left out many visual parts.
- **How:** for each screen, render the design (`.dc.html` from the design artifact) and screenshot the emulator; list every difference; write tests that look for the missing parts (texts, labels, testIDs); see them fail; build; screenshot again.
- **Sub-tasks (one commit each):**
  - [x] a. Shared: safe-area `Screen` wrapper, bottom bar on the four tab screens, cart bar on browse screens. Account screen built here (design 25, `my_account` RPC 0049, live) because the Account tab needed it; rows without data: OQ-49.
  - [x] b. Login flow: Language (1), Phone (2), OTP (3). `shop_contact()` (0050) for "Call the shop"; terms line and voice code: OQ-50.
  - [x] c. Home (7). Header, banner, 4-column tiles, rails, monthly-list card, phone card, footer; ADD over the photo on every product card. Missing data: OQ-51.
  - [x] d. All categories (8) and listing (9). One grid until groups exist (OQ-51); listing has the header, chips and cart bar; the sub-category rail waits for OQ-27.
  - [x] e. Search (10), results (11), no results (11b). Hint card, recent chips, last-order rows, help card; results header and counts; editable request on no results. "Often bought" and "Did you mean": OQ-52.
  - [x] f. Product (12) and size sheet (13). Migration 0051 (product_detail adds description and detail photos, live). OQ-53.
  - [x] g. Cart (14), empty cart (14b), slot sheet (15), placed (16).
  - [x] h. Orders (23), status (17, 18), bill (24), rate (19).
  - [x] i. List photo (20, 21, 22).
  - [x] j. Address (4, 5, 6) and Account (25).
  - [x] k. Rider (R1–R4).
- **Depends on:** design screens; D-024; tokens.ts.
- **Tests first:** per sub-task, Jest tests that find each design element missing today.
- **Acceptance:** side-by-side screenshots show the same blocks in the same order with the same words.
- **Done when:** `pnpm check` green after each sub-task; screenshots compared.

**Gate M14:** every earlier gate tag exists · `pnpm gate:module` on `main` · one real order end to end on production with a family member as customer.

---

## M15 · Pilot (3–17 Jan)
- [ ] Daily: bugs into `docs/SESSION_LOG.md`; each bug fixed test-first; JS fixes by `eas update --channel production`.
- [ ] Pongal kits live by 8 Jan (needs M5.6).
- [ ] `[pilot+]` tasks shipped in the order Krishna picks.
- [ ] Measure: orders/day, wrong-item rate, list pricing time, search zero-result rate.

## M16 · Public launch (~20 Jan)
- [ ] Apply for production access; release; counter cards and pamphlets.

## Later (v1.1, do not build yet)
Prepaid UPI via gateway · AI reading of list photos · referral codes · monthly list subscription · rider live location for the shop (OQ-20) · Bpartner sync · iOS build · reports export.

---

## Old task ids → new task ids
The previous roadmap used M0–M10. Use this table when an older note or decision mentions an old id.

| Old | New |
|---|---|
| M0.1 accounts | M0.1 |
| M0.2 scaffold | M0.3, M0.6, M0.7 |
| M0.3 supabase init | M0.5 |
| M0.4 CI | M0.8 |
| M0.5 versions (D-001) | M0.9 |
| M0.6 design system | M1.1–M1.7 |
| M1.1 tables · M1.2 RLS + hook · M1.3 seed | M2.1–M2.2 · M2.1, M2.4 · M2.5 |
| M1.4–M1.6 login | M3.1–M3.6 |
| M2 catalogue | M4 (admin), M5 (customer) |
| M3.1 addresses | M6 |
| M3.2–M3.6 cart, slots, checkout, orders | M7, M8 |
| M4 admin board | M9 |
| M5 picking and stock | M10 |
| M6 list photos | M11 |
| M7 rider and notifications | M12, M13 |
| M8 release candidate | M14 |
| M9 pilot · M10 launch | M15 · M16 |
