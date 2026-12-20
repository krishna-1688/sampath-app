---
description: Add a database migration the safe way, tests first
---
Change requested: $ARGUMENTS

1. Check the change is in the current roadmap task or a DECISIONS entry. If not, or if a number or rule is not given
   in the docs, stop and ask (see `docs/OPEN_QUESTIONS.md`).
2. Write the pgTAP tests first in `supabase/tests/` for every new table, policy and function: one allow and one deny
   per role that matters, plus the task's edge cases (IST boundaries, limits, concurrency, duplicates, wrong owner).
   Run `supabase test db` and show them failing.
3. Never edit existing files in `supabase/migrations/` that have been applied anywhere. Create the next numbered file
   `NNNN_<short_name>.sql`.
4. Include: the change, indexes, `enable row level security` and policies for any new table, grants. Business writes go
   through RPC functions (`security definer`, fixed `search_path`, check role via `user_role()`, write `order_events`
   where relevant).
5. Run `supabase db reset`, `pnpm gen:types`, `supabase test db`, `pnpm check`. All green.
6. Update `packages/shared` (zod schemas, order-status transitions) and `packages/api` wrappers and their tests if the
   shape changed.
7. Summarise what changed and what must be run on staging/production (`supabase db push`, after that day's backup).
