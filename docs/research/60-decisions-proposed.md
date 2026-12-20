# Proposed entries for the kit's DECISIONS file

These are proposals [P] for you to accept or change; they follow the kit's D-001 format.

**D-002 Search runs in Postgres, not OpenSearch or Algolia.** The big apps use dedicated engines (Swiggy: OpenSearch
with learning-to-rank [S]; Zepto field names mention Algolia [O, 13-rea-capture]). At 1,000–3,000 products one
Postgres function with pg_trgm answers in about 0.1 s and needs no extra service or bill. Revisit above ~10,000
products or if p95 search latency passes 300 ms.

**D-003 Recommendations are rules plus co-purchase counts before any ML.** Bought-together uses cosine similarity of
co-purchase from past orders (refreshed nightly), topped up with owner-set category pairs for new items. ML needs
thousands of orders a month to beat this; reconsider after six months of order data.

**D-004 The server lays out the home screen.** `home_feed()` returns typed sections with zones and date windows, as all
three big apps do (server-driven layouts observed at Blinkit, Instamart and Zepto). Festival rails and offers change
without an app release.

**D-005 The phone never prices a cart.** `cart_quote()` is the only place prices, promotions, fees and the
free-delivery gap are computed; `place_order` (M3.4) must call it.

**D-006 Ports and adapters for data access.** Screens call `@sampath/api`, which talks to an `RpcPort`. Supabase in the
app; PGlite in tests and the demo, so the real SQL is tested without Docker.
