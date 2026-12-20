# Blinkit — evidence log

Session: 17 Dec 2026, ~15:45–15:55 UTC, Claude's built-in browser on Krishna's PC, signed out, desktop web (blinkit.com). Sample location T. Nagar, Chennai. Labels: [O] observed, [S] secondary source, [I] inferred, [P] proposed.

## 1. Location gate
- [O] First visit shows a modal "Please provide your delivery location to see products at nearby store" with "Detect my location" and a place-search box (Google-Places-like suggestions via `GET /location/autoSuggest?query=…&lat&lng`, then `GET /location/info?place_id=…`).
- [O] Before a location is set, header says "Delivery in 8 minutes" (a default). After choosing T. Nagar it became "Delivery in 15 minutes", later "20 minutes" on other pages: **ETA is recomputed per location and over time** (`GET /v1/consumerweb/eta` called again after the location change).
- [O] Perambalur (New Bus Stand) → "Oops! Blinkit is not available at this location at the moment. Please select a different location." No waitlist/lead capture offered on web.
- [I] Serviceability = point-in-polygon of the lat/lng against dark-store delivery polygons; the store chosen determines catalogue, price and stock.

## 2. Homepage
- [O] Header: logo, ETA + address (dropdown), search with **rotating placeholder** ("Search "milk"", "bread", "sugar", "butter", "paneer", "chocolate", "curd", "rice", "egg", "chips"), Login, cart button (shows "N items ₹X" once non-empty).
- [O] Body: hero banner ("Stock up on daily essentials"), tile banners (print store, pharmacy, pet care), category grid of ~30 tiles (Paan Corner, Dairy Bread & Eggs, Fruits & Vegetables, Cold Drinks & Juices, Snacks & Munchies, …), then product rails (lazy loaded on scroll).
- [O] Network: homepage content comes from `GET /feed/?template_version=9`, plus `POST /v1/layout/tag_collections`; JS chunk names include `WidgetisedLayout`, `ProductsWrapper`, `pdp`, `assistCart`, `recipe`. `GET /v2/services/secondary-data?filter=new_offer,…,is_new_user,cart_ab_test_variant,city_id,sku_auto_add,cart_banner_image,…,product_sku_limit` and `GET /api/feature-flags/receive`.
- [I] **Server-driven UI**: the page is a list of typed widgets (banner, category grid, product rail…) returned by a feed API with a template version, so merchandising changes need no app release. A/B variants (`cart_ab_test_variant`) and feature flags are resolved per user/city. `sku_auto_add` suggests automatic add of a free/promo SKU; `product_sku_limit` suggests per-SKU max quantity.
- Footer category links are server-rendered (SEO).

## 3. Search
- [O] `/s/` empty state on web (signed out): blank (no trending/recent shown). App behaviour not observed.
- [O] Search runs **as you type** (no Enter needed); URL updates to `/s/?q=…`; up to ~8 text suggestions above a live result grid.
- [O] Partial "mi" → suggestions *Microfiber cloth, Micellar water, Mi tv remote, Microwave, Micro usb cable…* (not "milk"); results = micellar water + microfiber cloths. → prefix match on product/term tokens, ranked by some popularity, not restricted to grocery.
- [O] "milk" → suggestions *Milk, Full cream milk, Aavin fresh milk, Milk powder, Milk bikis biscuit*; results led by **Arokya** (Tamil Nadu brand), Amul, Akshayakalpa, Thirumala, Heritage. → **regional ranking**.
- [O] Misspelling "choclate" → silently corrected: "Showing results for "chocolate"". 
- [O] Colloquial/Hindi "doodh" → milk results; suggestions "Amul doodh, Doodh peda, Sudha doodh".
- [O] Tamil transliteration "paal" → milk results; suggestions "Paal packet, Palada, Paal powder, Aavin paal". 
- [O] **Regional synonyms are written into product titles**: "Aashirvaad … Chakki Atta (Godhumai Maavu)", "Yellaki Banana (Vaazhapazham)". 
- [O] "cold drink" → soft drinks; first result Campa Zero Sugar Cola (no "Ad"/"Sponsored" label visible on web).
- [O] "maggi" → mostly Maggi; also Too Yumm Korean Ramen and protein momos within top 8 (substitutes / possibly paid).
- [O] Nonsense "xyzqwe" → "Nothing here yet" + **"Request a product"** (demand capture).
- [I] Pipeline: normalise → spell-correct against a vocabulary of product terms → synonym/transliteration expansion (doodh/paal→milk) → retrieve from store-filtered index → rank by text relevance × popularity × local availability, with brand boosts. Query-log mining likely produces suggestions such as "Aavin paal".

## 4. Product card (listing/search)
- [O] Card: discount badge "24% OFF" (only when MRP > price), **per-item ETA badge "15 MINS"/"20 MINS"** (differs between items in the same result list), image, name, pack size ("500 ml", "2 x 200 ml"), selling price, struck MRP, green **ADD** button.
- [I] Different ETAs per item → items can come from different fulfilment points or have different prep/pick times.

## 5. Product detail page
- [O] URL `/prn/<slug>/prid/<id>`. Image carousel with thumbnails, breadcrumb (Home / Eggs / product), name, pack, price, "MRP ₹175", "24% OFF", "(Inclusive of all taxes)", **Add to cart** → turns into a − 1 + stepper in place; header cart updates to "1 item ₹132".
- [O] Attribute block ("Hen Environment: Caged", "View more details").
- [O] Rails: **"Similar products"** (same category, same brand first: Hen Fruit 30 pcs, Hen Fruit 10 pcs, then Eggoz, Licious…) and **"People also bought"** (cross-category: whole-wheat bread, Arokya milk, banana, Greek yogurt, cheese slices, chicken breast).
- [I] Similar = same leaf category ranked by brand match then popularity; People also bought = co-purchase (item-to-item) from order baskets.

## 6. Cart
- [O] Signed-out cart drawer: "Oops! something went wrong / Try Again" — `POST /v5/carts` returned **429** (rate limited) during this session. Cart page details not observed; not retried.
- [S] Fees, thresholds and checkout from public sources: see 20-comparison.md.

## Unknowns
Signed-in home rails (buy again, recommendations), recent searches, coupons, checkout, order tracking. Sponsored labelling in app.
