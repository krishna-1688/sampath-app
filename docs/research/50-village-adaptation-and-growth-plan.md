# Applying quick-commerce techniques to Sampath Super Market: village adaptation, growth and marketing plan

For: Krishna · 17 Dec 2026 · Builds on the delivery plan (zones A/B/C, two slots, ₹700 average order, 14% margin, ₹20,000/month per rider) and the app MVP spec. Labels: [O] observed on the apps, [S] public source, [I] my inference, [P] proposal. Money figures marked [I] are estimates to check against your own bills.

## 1. Why we can't copy big-city quick commerce, and what we copy instead

| Big-city quick commerce | Siruvachur and its villages | So we… |
|---|---|---|
| Dark store every 2–3 km, 10-minute ETA [O] | One shop, 10 km radius, village roads, one rider | Sell **certainty, not speed**: "order by 1 PM, at your door 4–7 PM" |
| ~800 orders/day per store to break even [S, delivery plan] | 187 orders/month covers one rider | Optimise **basket size and repeat**, not order count |
| Impulse items, ₹500 baskets [S] | Monthly maligai lists, farm-cash peaks, temple days | Lead with **monthly list, kits and buy-again** |
| 30,000–70,000 SKUs | 250–300 fast movers | Every SKU has a Tamil name, aliases, two real photos |
| Ads auctions, sponsored search [S] | Local distributors and FMCG dealers | **Labelled brand-supported banners and schemes**, no paid ranking |
| Surge/rain/handling fees [S] | Price-sensitive, compares with the counter | **Counter price = app price**, only a zone delivery fee |
| Login wall early (Instamart) [O] | Many first-time app shoppers | **Browse without login** (Zepto style [O]); login only at checkout |
| English-first UI with regional synonyms in titles [O] | Tamil-first, elders, voice/list habits | Tamil default, Tanglish search, photo-of-list, call-the-shop |

## 2. Each technique, adapted

| # | Technique seen | Our version | Why it changes | Built in this work? |
|---|---|---|---|---|
| 1 | Location gate + "not serviceable" [O Blinkit] | Ask location only at checkout; outside 10 km save a **lead** with village name | Unserviceable villages are next quarter's expansion list | Spec M3.1 (lead) |
| 2 | Map pin confirm [O Instamart] | Pin + **village list + landmark** + second phone | No house numbers in villages | Spec M3.1 |
| 3 | ETA in header ("8 minutes") [O] | Header shows **next slot**: "இன்று மாலை 4–7" / "நாளை காலை 10–1" with cutoff countdown | Two slots, not minutes; the cutoff drives urgency | App screen (Phase 6) |
| 4 | Server-driven home feed [O Blinkit] | `home_feed` with owner-controlled sections, zone targeting, start/end dates | Pongal, Aadi, temple-day rails go live from the tablet, no app update | ✓ SQL + tests |
| 5 | Live search, typo fix, Hindi/Tamil words [O] | Tanglish folding + Tamil script + synonyms; "Showing results for" | Customers type "paal", "paruppu", "பால்" | ✓ SQL + tests |
| 6 | Request a product on zero results [O Blinkit] | "Ask the shop" → owner's list → stock it → notify | Tells you what to stock next; cheap demand research | ✓ SQL |
| 7 | Similar / People also bought [O Blinkit] | Co-purchase + **owner affinity rules** for cold start (dal→rice, tea→milk) | Few orders at first; your parents know the baskets | ✓ SQL + tests |
| 8 | Cart upsell, "Forgot something?" [O Zepto] | "You may also need" + **free-delivery fillers** priced to close the gap | Raises basket to the zone's free-delivery line | ✓ SQL + tests |
| 9 | Fees: small cart, handling, surge [S] | **Only** zone fee with free-above; minimum order | Trust; counter comparison | ✓ `cart_quote` |
| 10 | Buy-more-save-more, free gifts [S/I] | Buy 3 get 1 on soaps, free curry leaves above ₹999, category % off | Distributor schemes already exist; pass them on | ✓ `cart_quote` |
| 11 | Ratings, expiry, nutrition on PDP [O Zepto] | Two own photos (front/back), **best-before**, pack size chips | Trust in packed and loose goods | Spec + app screen |
| 12 | Add items after payment [S Blinkit] | **Add to order until picking starts** (before 1 PM / before 7 AM) | Elders remember items late; adds basket value | Proposed (place_order change) |
| 13 | Occasion collections (Pongal…) [O Zepto] | **Kits**: Pongal, monthly, puja, Aadi; one tap, editable | Festival = your launch | Spec + home section |
| 14 | Brand banners "Powered by" [O Instamart] | "Supported by Aachi" banners from local distributors | Extra margin without paid ranking | ✓ `sponsor` field |
| 15 | Membership/subscription [S] | **Monthly list subscription**: reminder on the 1st, one tap, free delivery all month above ₹1,500 | Matches salary/₹1,000 scheme timing | v1.1 |
| 16 | Per-item ETAs, 24×7, rider live map | Not used | One rider, two slots | — |

## 3. Growth plan: turnover and profit, ordered by impact ÷ cost

Baseline (delivery plan): ₹700 average order, 14% margin → ₹98 gross, about ₹107 contribution per order after packing and with the average fee, ₹20,000 fixed per rider. At 15 orders/day ≈ 450 orders/month.

| Rank | Move | Cost | Expected effect [I] | Monthly profit effect at 450 orders [I] |
|---|---|---|---|---|
| 1 | **Free-delivery nudge + fillers + cart suggestions** (built) | ₹0 | Average order +₹80–120 | +₹5,000–7,500 |
| 2 | **Buy again + monthly list reminder on the 1st and 15th** | ₹0 (push) | Repeat 40% → 55% by March; +1 order/customer/month for half the base | +₹8,000–12,000 once 150 active customers |
| 3 | **Own-pack loose staples** (rice, dal, sugar, oil in 500 g/1 kg/5 kg with your labels) ranked first in search for generic queries | Labels, packing time | Margin on those lines 14% → 18–20% (check with bills) | +₹2,500–4,000 |
| 4 | **Kits** (Pongal, monthly, puja) with small kit discount | Packing time | ₹1,500–3,000 baskets, pre-orders smooth picking | Pongal week alone: 50 kits × ₹1,800 × 14% ≈ ₹12,600 gross |
| 5 | **Ask-the-shop list → stock top 10 asked items monthly** | Working capital | Fewer lost baskets; new categories | Hard to size; track asks → orders |
| 6 | **Brand-supported banners and schemes** from distributors (Aachi, Idhayam, Aavin dealer, Hamam) | Your time to ask | ₹1,000–3,000/month per slot or extra scheme margin | +₹2,000–6,000 |
| 7 | **Slot caps + "add to order before picking"** | ₹0 | Protects margin from extra trips; +₹30–50 per amended order | +₹1,000–2,000 |
| 8 | **Prepaid UPI for large and first Zone C orders** (v1.1) | Gateway fee ~1–2% [check] | Fewer failed COD trips | Saves trips |
| 9 | **Second rider** only above 25 orders/day | ₹20,000 | Capacity, not profit, until volume | — |

Important guardrail from the delivery plan: orders from customers who already walk in add cost without adding sales. Track **new households and new villages** separately (`orders.source`, first-order flag) and judge growth on them.

## 4. Marketing ideas to grow app users (village-first)

Ordered by cost per new active user [I].

1. **Install at the counter** (₹0): staff install the app for willing walk-in customers, place the first order together, ₹30 off the first app order. Counter card with QR in Tamil.
2. **Monthly list service** pitch on every counter bill: "மாதச் சாமான் பட்டியலை போட்டோ எடுத்து அனுப்புங்கள்". Photo-of-list is the easiest first order for elders.
3. **Village helpers** (₹10 per first order): recharge shop, SHG member, milk society secretary in each village. Give each a referral code so you can count them.
4. **Refer a family** (₹30 + ₹30 above ₹500): built into the app later (v1.1 referral codes).
5. **Temple days (Monday, Friday) table** at the Mathura Kaliamman temple route: puja kit pre-orders, install help.
6. **Timing pushes to cash days**: 1st–7th (salaries, pensions) and around the 15th (₹1,000 women's entitlement), harvest months Jan–Mar.
7. **WhatsApp status and village broadcast lists**: one offer + one fresh-stock photo daily, link to the app's kit or category (deep links).
8. **Google Business Profile**: "Delivery available", photos, ask every delivery customer for a review (you have 29 vs Aadhirai's 417).
9. **School gates and SHG meetings**: young parents are the app's best first users.
10. **Pongal kit launch** (12–13 Jan) as the headline: pamphlet inserts in Tamil dailies the week before.

Measure weekly: installs (Play console), first orders, repeat within 30 days, orders per village, ask-the-shop count, search zero-result rate, average order, share from new households.

## 5. Making this a strong portfolio project (3rd-year CSE)

What makes it stand out is that it is **real** (a running shop, real users) and **reasoned** (decisions with evidence). Keep these artefacts in the repo:
- `docs/research/` — this investigation: evidence logs with [O]/[S]/[I]/[P] labels, comparison table, REA assessment. Shows research method and ethics (no scraping, no decompiling).
- `docs/ARCHITECTURE.md` + a diagram, and **ADRs** in `docs/DECISIONS.md` (e.g., "D-002 Postgres search instead of OpenSearch", "D-003 Rules + co-purchase before ML").
- **Tests as evidence**: pgTAP for RLS and ranking, Vitest for shared logic, Maestro flows; CI badge.
- **Measured numbers**: search p95 latency, bundle size, cold-start time on a ₹7,000 phone, orders/day, repeat rate, zero-result rate before/after synonyms.
- A **case-study page** (problem → research → design → build → results) and a 2-minute demo video. Keep secrets and customer data out of the public repo (seed data only).
- Interview talking points: server-side pricing and RLS (security), ranking formula and its trade-offs, cold-start recommendations, offline-first on low-end Android, Tamil text search.
