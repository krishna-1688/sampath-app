# API specification (Phase 4) — Supabase RPCs

Called from `packages/api` with supabase-js: `supabase.rpc('<name>', args)`. All are Postgres functions (security definer, fixed search_path); prices, stock and promotions are always computed server-side. `anon` = signed-out browsing allowed. Item shape `Item` is produced by `item_json`:

```json
{ "id": "uuid", "name_ta": "துவரம் பருப்பு", "name_en": "Toor Dal", "brand": "Sampath", "category_id": 14,
  "image": "https://img…/thumb.webp", "available": true,
  "variants": [ { "id": "uuid", "size": "500 g", "price": 86, "mrp": 92, "off_pct": 7, "available": true, "max_qty": 10 } ] }
```

| RPC | Who | Args | Returns | Business logic |
|---|---|---|---|---|
| `home_feed` | anon | `p_zone text?` | `[{id, kind, title_ta, title_en, items[]}]` | active, in date window, zone-targeted sections in admin order; personal sections (buy_again, recently_viewed) only when signed in; empty sections dropped |
| `category_listing` | anon | `p_category int, p_sort 'popular'\|'price_low'\|'price_high'\|'discount'\|'new', p_limit=20, p_offset=0` | `Item[]` | includes sub-categories; in stock first; offset pagination (infinite scroll) |
| `search_suggest` | anon | `q text` | `{query, products[≤6], categories[≤2], queries[≤3]}` | see 40-search-and-recs.md |
| `search_products` | anon | `q, p_limit=20, p_offset=0` | `{query, showing_for, corrected, count, items: Item&{score}[], can_request}` | rank + typo fallback + logging (first page only) |
| `request_product` | customer | `p_text` | `id` | "ask the shop" on zero results |
| `log_event` | customer | `p_kind 'view'\|'add'\|'search_click', p_product` | void | feeds recently viewed / popularity |
| `similar_products` | anon | `p_product, p_limit=8` | `Item[]` | product page |
| `bought_together` | anon | `p_product, p_limit=8` | `Item[]` | product page |
| `cart_suggestions` | anon | `p_variants uuid[], p_limit=10` | `Item[]` | cart |
| `free_delivery_fillers` | anon | `p_gap numeric, p_variants uuid[], p_limit=8` | `Item&{suggested_variant_id}[]` | cart, when below free delivery |
| `buy_again` | customer | `p_limit=12` | `Item&{times}[]` | home |
| `recently_viewed` | customer | `p_limit=10` | `Item[]` | home |
| `cart_quote` | anon | `p_items [{variant_id, qty}], p_zone?` | see below | reprices, flags unavailable/max_qty, applies promotions, fee, free-delivery gap, minimum order, gifts, nudges |
| `place_order` | customer/staff | (kit M3.4) | order | **must call the same pricing as `cart_quote`** |

`cart_quote` response:
```json
{ "zone": "B", "lines": [{ "variant_id": "…", "name_en": "Sunflower Oil", "size": "5 L", "qty": 4, "asked_qty": 4,
    "price": 745, "mrp": 790, "available": true, "line_total": 2980, "issue": null }],
  "subtotal": 3124, "mrp_total": 3312, "savings_vs_mrp": 188,
  "promotions": [{ "id": 1, "title_en": "5% off all oils (max ₹50)", "amount": 50 }], "promo_discount": 86,
  "gifts": [{ "promo_id": 3, "variant_id": "…", "title_en": "Free curry leaves above ₹999" }],
  "nudges": [{ "kind": "add_qty", "qty": 1, "title_en": "Bath soap: buy 3 get 1 free" }],
  "delivery_fee": 0, "free_delivery_gap": 0, "min_order": 400, "below_min": false, "total": 3038 }
```

Inventory checks = `available` on every variant in every response plus `cart_quote` at cart open and before `place_order`. Pricing = `variants.price` only; MRP for display. Admin writes (sections, synonyms, boosts, promotions, affinity) are plain table writes allowed by owner-only RLS.
