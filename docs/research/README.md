# Quick-commerce research and shopping experience (Sampath Super Market)

Resume here. Files, in order:
- 00-rea-assessment.md — what REA can and cannot do for this work (updated after the run)
- 01-investigation-plan.md — method, labels, query list, status
- 10-blinkit.md, 11-zepto.md, 12-instamart.md — per-app evidence (Phase 1–2)
- 13-rea-capture.md — REA endpoint and response-shape capture from your PC
- 20-comparison.md — Phase 3
- 30-architecture.md, 32-api.md — Phase 4 (schema: impl/supabase/migrations)
- 40-search-and-recs.md — Phase 5
- 50-village-adaptation-and-growth-plan.md — plan, marketing ideas, portfolio
- 60-decisions-proposed.md — D-002 to D-006 for the kit
- impl/ — Phase 6 code that drops into the sampath monorepo: supabase/ (SQL + pgTAP), packages/shared, packages/api, apps/demo-web, apps/mobile
- 90-test-report.md — test results and latency

Status (17 Dec 2026): all phases done. Demo: https://claude.ai/artifact/G7pUhQrCHGhRVLQgFN1d4e (private until you share it).
Run tests: `cd impl && pnpm i && pnpm test` (TypeScript) and `pg_prove supabase/tests/*.test.sql` (database).

Labels used everywhere:
- **[O] Observed**: seen directly in a browser session by Claude on the date stated.
- **[S] Secondary**: from a public article, store listing, or company blog (linked).
- **[I] Inferred**: a reasoned guess about private behaviour from observations.
- **[P] Proposed**: our own design for Sampath. Not a claim about any competitor.
