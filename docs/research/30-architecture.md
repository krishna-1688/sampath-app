# Proposed architecture for Sampath's shopping experience (Phase 4) — all [P]

This is **our design**, not a description of any competitor. Where a choice copies an observed pattern, the evidence file is named. It **extends** the app kit (docs/ARCHITECTURE.md): Expo app, Vite admin, Supabase Postgres with business rules in RPC functions. No new servers.

## Why not the big-app architecture
Blinkit/Zepto/Instamart serve millions of SKU×store combinations with 10-minute ETAs, so they run separate search clusters (Swiggy: OpenSearch + learning-to-rank, see 05-secondary-sources.md), feature stores and ad auctions. Sampath has **one store, ~300 → 2,000 SKUs, two slots a day, a few hundred customers**. Everything below fits in the one Supabase Postgres: `pg_trgm` for fuzzy text, a synonyms table for Tamil/Tanglish/Hindi words, plain SQL aggregates for recommendations, refreshed nightly by `pg_cron`. It can be swapped for a dedicated search engine later behind the same RPC names.

## Services → Postgres modules
The "services" in the brief map to schemas of SQL functions, called from `packages/api`:

| Service (brief) | Where it lives | Key RPCs (security definer unless noted) |
|---|---|---|
| Product catalogue, category | existing `products`, `variants`, `categories`, `product_images` + view `catalog_items` | `category_listing(category_id, sort, cursor)` |
| Search | `search_synonyms`, `search_log`, `product_search` (generated doc), `search_misses`, `product_requests` | `search_suggest(q)`, `search_products(q, sort, cursor)`, `request_product(text)` |
| Recommendation | `product_pairs` (materialised), `product_stats` (materialised) | `similar_products(product_id)`, `bought_together(product_id)`, `cart_suggestions(variant_ids[])`, `buy_again()`, `free_delivery_fillers(gap)` |
| Inventory | existing `variants.stock/available`, `stock_moves` | `available` filters inside every RPC |
| Pricing | existing `variants.price/mrp` | price always read server-side; `place_order` reprices |
| Promotion | `promotions` | `active_promotions()`; applied inside `place_order` / `cart_quote` |
| Cart | Zustand store on phone (kit decision) + `cart_quote(address_id, items)` | quote = subtotal, fee, free-delivery gap, promos, unavailable lines |
| Checkout / order | existing `place_order` (M3.4) | unchanged; calls the same promo + price logic as `cart_quote` |
| Customer profile | existing `profiles` + `product_events` (views/adds) | `recently_viewed()`, `log_event(kind, product_id)` |
| Location / delivery | existing `addresses`, `zones`, `slots` | unchanged (M3.1/M3.3) |
| Merchandising | `home_sections`, `home_section_items` | `home_feed()` returns typed sections (server-driven, like Blinkit's widget feed – 10-blinkit.md §2) |

## Frontend screens (apps/mobile, customer role)
Home (server-driven sections) · Search (suggest → results, live as you type) · Category listing · Product detail · Cart (bottom sheet + full screen) · Checkout · Orders/tracking (M3.6) · Account. Admin gets: Home sections editor, Synonyms editor, "Asked for" requests list, Promotions.

## Data flow, one search keystroke
phone (debounce 250 ms, min 1 char) → `search_suggest('paal')` → normalise (lowercase, strip punctuation, Tamil script kept) → expand synonyms (`paal`→`milk`, `பால்`) → candidate products by trigram/prefix on `product_search.doc` → score (text match + popularity + availability + personal buy-again) → top 6 products + 2 categories + 3 popular queries → phone renders; after 600 ms idle or Enter, `search_products` fills the grid. Each search writes one `search_log` row (query, normalised, results count, user) for analytics and zero-result review.

## Customer journey (cart order)
```
Open app ─► Home (browse, no login needed)
   │            ├─ Search ─► Results ─► Product ─┐
   │            └─ Category ─► Listing ──────────┤
   │                                             ▼
   │                                   ADD → stepper, cart bar "3 items ₹412 · ₹88 more for free delivery"
   ▼                                             │
Cart ◄───────────────────────────────────────────┘
  ├─ "You may also need" (cart_suggestions)   ├─ fillers to cross free-delivery line
  ├─ unavailable lines flagged (cart_quote)   └─ Login (phone OTP) only now
  ▼
Address (map pin + landmark, zone) ─► Slot (auto, 1 PM cutoff) ─► Missing-item rule ─► Pay mode
  ▼
place_order ─► Order placed screen ─► status timeline (realtime) ─► Delivered ─► Rate / Repeat order
```
Zero results branch: Search → "Not in the app yet – ask the shop" → `request_product` → owner sees it in admin → can add product → customer notified.

## Non-functional
- Slow 4G / 3 GB RAM: suggestions payload ≤ 4 KB, results page 20 items, images 300 px thumbs from R2 with disk cache, FlashList.
- Offline: last home feed and catalogue cached by TanStack Query persistence (kit §9). Search falls back to a client-side match on cached catalogue when offline (300 items is small enough).
- Tamil-first: every name field has `_ta` and `_en`; UI strings via i18n keys.
- Privacy: `search_log` and `product_events` are readable only by owner role; customers read only their own recent views.
