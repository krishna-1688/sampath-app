# Testing and verification report (17 Dec 2026)

**Result:** all automated tests pass (39 database + 22 TypeScript). The browser demo starts and runs in the real
viewer. A scale test at about 2,000 products found search too slow (1.5–2.3 s); two fixes brought it to
about 0.1 s on this test machine. Not yet tested: the Expo screens (no Expo project exists yet) and a real Supabase project.

## 1. Database: pgTAP, 39 tests, PASS
Run on plain Postgres 16 with `supabase/test-support/supabase_stub.sql` standing in for Supabase's roles and `auth`.
Command: `pg_prove -d sampath supabase/tests/*.test.sql` (on Supabase: `supabase test db`).

| File | Tests | Covers |
|---|---|---|
| discovery_search.test.sql | 14 | Tanglish and Tamil queries (paal, பால், paruppu, nallenai, cold drink), typo "choclate" labelled, zero results → request, ranking order, owner boost |
| discovery_recs_cart.test.sql | 15 | similar, bought together, cart suggestions, fillers, buy-again, product_detail, cart_quote (oil 5% capped ₹50, soap buy-3-get-1, free gift above ₹999, zone fee and free-delivery gap) |
| discovery_rls_home.test.sql | 10 | RLS: anon cannot request products or write promotions, customers see only their own events; home_feed hides empty sections and shows the zone C rail only in zone C |

## 2. TypeScript: Vitest, 22 tests, PASS; `tsc --noEmit` clean
- `packages/shared` (9): rupee formatting with Indian grouping and paise maths; IST slot rule at 12:59 / 13:00, the
  11 AM cutoff for photo lists, late-night UTC vs IST date, month rollover; cart add/cap/remove; Tamil/English names.
- `packages/api` (13): runs the **real migrations and seed** in PGlite (Postgres in WebAssembly) and calls them through
  the same typed API the app uses. Checks that every RPC signature matches `pg_proc`, that unknown functions or
  arguments are refused, and the search, recommendation, home-feed and cart-quote flows end to end, plus a latency
  guard (each call under 150 ms).

## 3. Browser demo: runs
- Headless Chrome click-through (home → search "choclate" and "paal" → add → product page → add → cart → Tamil/English
  → 400 px phone width): no page errors. Database ready in about 2 s after download.
- Checked in the real artifact viewer: the page starts, PGlite's WebAssembly loads, the home feed renders with no errors.

## 4. Latency
Plain Postgres 16 in this cloud container (a slow, shared machine; a Supabase instance should be no slower).

| Call | 71 products (seed) | ~2,000 products, before fix | ~2,000 products, after fix |
|---|---|---|---|
| search_products 'paal' | 13 ms | 1,964 ms | 138 ms |
| search_products 'maggi' | 6 ms | 1,710 ms | 94 ms |
| search_products 'choclate' (typo) | 5 ms | 1,481 ms | 104 ms |
| search_products 'cooking oil' | 7 ms | 1,602 ms | 122 ms |
| search_suggest 'ri' | 6 ms | 1,328 ms | 100 ms |
| category_listing (40 items) | 2 ms | 5 ms | 5 ms |
| home_feed | 5 ms | 9 ms | 8 ms |

The 2,000-product catalogue was the seed cloned 28 times under new brand names; it was used for timing only.

**What was wrong and the fixes** (both in `0002_discovery.sql`, results unchanged, all tests still pass):
1. `search_rank` scored every product with the word and Tamil matchers, and Postgres inlined the scoring into several
   places, so each candidate was scored several times. Fix: a cheap prefilter (a product must contain a query word or
   synonym, contain the Tamil text, or be trigram-similar for 5+ letter words) and a `materialized` candidate step.
2. `correct_query` rebuilt the typo vocabulary view for each query word. Fix: build it once per call (390 ms → 7 ms).

Next if needed at 5,000+ products: keep `available` and the word list in `product_stats` (refreshed nightly) instead of
computing them per search, and move `search_vocab` to a materialised view.

## 5. Not tested yet
- The Expo screens in `impl/apps/mobile` have not been compiled or run: the kit's repo is still at M0.
- Nothing has run against a real Supabase project (PostgREST, real JWTs, pg_cron). The stub mimics only what the SQL needs.
- Search quality beyond the seed: real Tamil product names from Bpartner, and real customer queries from `search_log`,
  should be reviewed in the first pilot weeks (owner boosts and synonyms are the levers).
- Competitor observations are point-in-time (17 Dec 2026, Chennai sample location, signed out).
