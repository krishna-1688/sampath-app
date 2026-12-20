# Search, ranking and recommendation engine (Phase 5) — all [P]

Our own design for Sampath. Formulas are ours and are **not** claimed to be what Blinkit, Zepto or Instamart use. Implemented in `impl/supabase/migrations/0002_discovery.sql`, tested in `impl/supabase/tests/` (39 pgTAP tests; latency in 90-test-report.md).

## 1. Search

### Pipeline
1. **Normalise** `norm_q`: lower case, keep Latin letters, digits and the Tamil Unicode block, single spaces.
2. **Fold** `fold`: makes Tanglish/Hinglish spellings meet — `zh→l, th→t, dh→d, sh→s, ph→f, ee→i, oo→u`, then collapse doubled letters. Applied to both product text and the query, so *paal/pal*, *thuvaram/tuvaram*, *nallennai/nalenai*, *paruppu/parupu* match.
3. **Synonyms** `search_synonyms(term → maps_to)`, owner-editable: `doodh→milk`, `பால்→milk`, `paruppu→dal`, `cold drink→soft drink`, `godhumai→atta`, `pongal→raw rice jaggery moong`.
4. **Word score** per query word (`word_score`), averaged across words:

| Match | Score |
|---|---|
| exact word in English name or brand | 1.00 |
| exact word in aliases (spoken names) | 0.95 |
| synonym target is a word of the name | 0.95 |
| any name/alias word starts with the typed word ("mi" → milk) | 0.85 |
| synonym target in aliases only | 0.80 |
| word (or synonym) matches the category | 0.60 |
| typo: trigram similarity ≥ 0.45 for words of 5+ letters | similarity × 0.9 |
| Tamil-script query: exact Tamil word 1.0, substring 0.85, Tamil category 0.6 | — |

5. **Rank** (`search_rank`), keep text ≥ 0.5:

```
score = 0.65·text + 0.15·popularity + 0.10·bought_before + 0.10·in_stock + owner_boost
popularity = ln(1 + orders_30d) / ln(1 + max orders_30d)
order by in_stock desc, score desc          -- sold-out items stay visible, greyed, at the end
```
6. **Did you mean** `correct_query`: an unknown word is replaced by the closest catalogue word (trigram ≥ 0.4). Results are labelled "Showing results for *chocolate*" (pattern observed on Blinkit, 10-blinkit.md §3).
7. **Zero results** → `can_request = true` → "Ask the shop" (`request_product`) → owner's "Asked for" list. Every search is logged (`search_log`) for the weekly review of failed searches.
8. **Owner control** `search_boosts(q, product, boost −1..+1)`: pin or demote per query, no code change.

### Example ranking output (demo seed, real run)
Query `paal`:

| # | Product | score | text | popularity |
|---|---|---|---|---|
| 1 | Toned Milk (Aavin) | 0.868 | 0.95 (alias "paal") | 1.00 |
| 2 | Chocolate Bar (alias "dairy milk") | 0.745 | 0.80 | 0.83 |
| 3 | Full Cream Milk (Arokya) | 0.718 | 0.95 | 0.00 (no orders yet) |
| 4 | Bread | 0.606 | 0.60 (same category) | 0.78 |

Known weakness, shown honestly: a new product with no orders can sit below a popular partial match (row 2 vs 3). Fixes available: owner boost for "paal", or remove "dairy milk" alias. The pgTAP test `owner boost pins a product to the top` proves the boost path.

Other observed results on the seed: `பால்`, `doodh` → milk first; `thuvaram` → Toor Dal; `nallenai` → Gingelly Oil; `paruppu` → only the four dals; `choclate` → "Showing results for chocolate"; `cold drink` → cold drinks; `xyzqwe` → ask-the-shop. Latency on Postgres 16: search 9–16 ms, suggestions ~10 ms (72 products); see 90-test-report.md for 2,000 products.

### Suggestions while typing (`search_suggest`)
Up to 6 products (name, Tamil name, thumbnail, from-price), 2 categories, 3 popular past queries that start with what was typed and had results. One call per keystroke after a 250 ms debounce; payload ≈ 2–4 KB.

## 2. Recommendations

| Rail | Where | Function | Logic |
|---|---|---|---|
| Similar | Product page | `similar_products` | same leaf category, in stock; same brand first, then closest price (abs log price ratio), then popularity |
| Bought together | Product page | `bought_together` | co-purchase cosine `together / sqrt(orders_a · orders_b)` (pairs seen ≥ 2 times) **plus** cold-start category affinity set by the owner (dal→rice, tea→milk) × popularity |
| You may also need | Cart | `cart_suggestions` | sum of the above over all cart products, excluding cart items |
| Free-delivery fillers | Cart, when below free-delivery | `free_delivery_fillers(gap)` | in-stock sizes priced in [gap, gap+₹60], cart-related first, then popular |
| Buy again | Home | `buy_again` | customer's products ordered by "due": days since last purchase ÷ usual gap between purchases (30 days if bought once) |
| Recently viewed | Home | `recently_viewed` | product_events 'view', latest first |
| Offers | Home | home section `offers_rail` | biggest % off, in stock |
| Category best sellers | Home, listing | `category_listing(sort)` | in stock first, then sort (popular, price, discount, new) |

Stats (`product_stats`, `product_pairs`) are materialised views refreshed nightly at 02:00 IST by pg_cron.

Example: Toor Dal → Ponni Rice (affinity + pair), Small Onion, Curry Leaves, Tamarind, Tomato, Sambar Powder: a sambar basket.

## 3. Three levels

**Basic (built now):** everything above. Works from day one with zero orders because of owner affinities and manual rails; improves automatically as orders arrive.

**Advanced (after ~1,000 orders, v1.2):**
- Time-decayed co-purchase (half-life 30 days) and lift instead of cosine, to stop staples (milk, sugar) pairing with everything.
- Per-village popularity (zone or village column in `demand_lines`), because Perambalur town and Aiyilur buy differently.
- Seasonal boosts from a calendar table (Pongal week, Aadi, Deepavali) multiplying category popularity.
- Search click-through as a ranking feature (`search_log.clicked_product`).
- Monthly-list completion: compare this month's cart to the customer's usual monthly basket and suggest what is missing ("You usually buy toor dal").

**Machine learning (only if order volume justifies it, 20k+ orders):** nightly Python job (GitHub Actions) trains an implicit-feedback model (ALS / LightFM) on order lines → writes top-20 per product and per customer into a `rec_cache` table; Postgres functions read the cache and fall back to the rules above. For search, a learning-to-rank model (LightGBM LambdaMART) on logged features (text score, popularity, price, click) to re-weight the formula. Embedding search (multilingual model) only if synonym upkeep becomes the bottleneck. Nothing here needs a new always-on server.

## 4. Product ranking in listings
`category_listing`: in-stock first → chosen sort → 30-day orders → name. Owner merchandising (manual rails, boosts) sits on top. No paid placement in ranking; brand-funded slots are banners labelled "Supported by <brand>" (cf. Instamart's "Powered by", 12-instamart.md).
