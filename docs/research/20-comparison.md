# Blinkit vs Zepto vs Instamart — comparison (Phase 3)

Basis: our own signed-out web sessions on 17 Dec 2026 ([O]) plus public sources ([S]). Instamart's web store is login-walled after location, so most Instamart cells are **unknown**, not "worse". No winner is declared where evidence is thin.

| Area | Blinkit | Zepto | Instamart |
|---|---|---|---|
| First visit | [O] Hard location gate modal | [O] No gate; shows catalogue + "Select Location" | [O] No gate; default store catalogue + "Add your location" |
| Unserviceable (Perambalur) | [O] "Oops! not available at this location" | [O] "Sit Tight! We're Coming Soon!" | [O] Login wall before serviceability shown |
| Address entry | [O] Place search / detect | [O] Place search / enable location | [O] Place search → **map pin confirm** |
| ETA in header | [O] "8 → 15 → 20 minutes", recomputed | [O] "8 minutes" + ward name | [O] not seen signed-out |
| Homepage | [O] Hero banner, tile banners, ~30-tile category grid, lazy rails; [O] server-driven feed (`/feed/?template_version=9`, `WidgetisedLayout`) | [O] Vertical tabs (Cafe/Home/Toys/Electronics…), category grid, category best-seller rails, occasion SEO links (Pongal…) | [O] "Powered by <brand>" banner carousel, Fresh Store and Farm to Door rails |
| Search empty state | [O] blank (web, signed out) | [O] brand grid (McCain) — looks paid | not observed |
| Search typing | [O] live results grid + ~5–8 text suggestions as you type | [O] dropdown of ~10 suggestions with icons + inline promo card; results on Enter | not observed |
| Typos | [O] "choclate" → "Showing results for chocolate" | [O] suggestions corrected, results fuzzy, label keeps typo | not observed |
| Local language | [O] "doodh", "paal" → milk; suggestions "Aavin paal"; Tamil names in titles ("Godhumai Maavu", "Vaazhapazham") | [O] "paal" → milk (Arokya, Hatsun first) | [O] Kannada names in titles for Bengaluru store |
| Regional ranking | [O] TN brands lead milk (Arokya, Aavin suggestion) | [O] TN brands lead milk; Ponni rice rail | [O] Karnataka brands (Nandini) in Bengaluru |
| Zero results | [O] "Nothing here yet" + **Request a product** | [O] "Could not find any products" | not observed |
| Product card | [O] % OFF badge, per-item ETA, pack size, price, MRP, ADD | [O] **₹ OFF** absolute, descriptor tags, ADD on image, "select" ribbon | [O] "+" on image, % OFF, pack, price, MRP |
| Variants | [O] separate cards per pack size | [O] separate cards per pack (same slug, different `pvid`) | not observed |
| PDP | [O] gallery, breadcrumb, attributes, Similar products, **People also bought** | [O] **rating 4.7 (164.9k)**, highlights table, nutrition, **expiry date**, "No return or replacement", seller/manufacturer, "More from <brand>", "Best selling in <category>" | not observed |
| Add to cart | [O] button → stepper in place, header "1 item ₹132" | [O] same + badge tooltip | not observed |
| Cart (signed out) | [O] errored (429) | [O] coupons locked, "Forgot something? Add More Items", item total, "Login to Proceed" | not observed |
| Fees | [S] ₹20 small-cart fee < ₹99 (Mar 2026); delivery cuts in some markets | [S] free delivery ≥ ₹99→₹149, ₹30 below, no handling/surge | [S] handling fee back on all orders (Feb 2026), surge waiver via subscription |
| Retention | [S] add-to-order after payment; [O] Request a product | [O] occasion collections; [O] Cafe cross-sell in search | [O] brand stores; [S] subscription |
| Ads | [S] sponsored products, display, brand (CPI) | [I] brand grid in empty search | [O] "Powered by" brand banners |

## Common to all three
Location decides catalogue, price and stock; category grid + horizontal product rails; card with pack size, price, struck MRP and discount; ADD that becomes a −/+ stepper in place; persistent cart button with count and value; regional synonyms and regional brand ranking; brand-funded placements.

## Distinctive
- **Blinkit**: live results while typing; Request-a-product on zero results; "People also bought" on PDP; server-driven widget feed.
- **Zepto**: no location gate (browse first); rich PDP (ratings, expiry, nutrition, return policy); absolute ₹-off badges; promo cards inside suggestions; occasion landing pages.
- **Instamart**: map-pin confirmation; clearly labelled "Powered by" brand banners; regional names in titles.

## Strongest, with the evidence we have
- Discovery for a first-time visitor: **Zepto** (browse before location) — observed.
- Search we could test: **Blinkit** (live grid, typo fix, Hindi/Tamil, request-a-product) — observed on 8 queries. Zepto close behind. Instamart untested.
- Recommendations: **insufficient evidence** to rank; Blinkit showed the clearest PDP co-purchase rail.

## Patterns worth taking for Sampath [P]
1. Browse before login; ask location only at checkout (Zepto), but confirm with a **map pin + landmark** (Instamart) because village addresses are vague.
2. Tamil + English synonyms on every product ("பால் / paal / milk") and search that accepts Tamil script, Tanglish and English (all three).
3. Live results while typing, typo correction, zero-result "Ask the shop for this" that creates a lead for the owner (Blinkit).
4. ADD → stepper in place, sticky cart bar with item count and total, "add ₹X more for free delivery" (all).
5. PDP: pack-size chips, expiry/best-before, "No return" policy where relevant, "Similar" and "People also bought" (Blinkit + Zepto).
6. Server-driven home sections controlled from admin (Blinkit feed), so Pongal kits or a "today's fresh vegetables" rail can go live without an app update.
7. Regional names in titles (all) — matches the spec's aliases.
Not suitable for Sampath: 10-minute ETAs (we have two daily slots), per-item ETAs, paid ad auctions, surge fees.
