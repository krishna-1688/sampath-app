# Investigation plan

## Scope and rules
- Targets: Blinkit, Zepto, Swiggy Instamart. Only public web storefronts, published store listings, public articles and company engineering blogs, and what a normal signed-out (or the user's own signed-in) customer sees.
- No decompiling, no calling private APIs directly, no bypassing auth/bot protection, no volume scraping (a handful of page views per query), no copying of code, names, logos or images.
- Every finding labelled [O] / [S] / [I] / [P] (see README).

## Sample location
Perambalur is outside all three services' coverage, so observation uses a serviceable sample area (Chennai, e.g. T. Nagar 600017) and notes how each site behaves for an unserviceable pincode (621212 Perambalur).

## Steps
1. Location gate: unserviceable vs serviceable behaviour. 
2. Homepage: layout, rails, banners, ETA, cart bar.
3. Category tree and a listing page (dairy/bread, snacks).
4. Search: empty-focus state, typing "mi", "milk", misspelling "choclate", colloquial "cold drink", Hindi "atta", "doodh", Tamil "paal"; result page for maggi, rice, eggs, cooking oil.
5. Product detail page: variants, info, related rails.
6. Add to cart (signed-out where allowed): stepper, cart bar, cart page, fees, thresholds, upsell rails. Stop before checkout/sign-in.
7. Secondary sources: engineering blogs and articles on their search/recs/dark-store systems.
8. Write per-app files, then comparison.

## Status
- [x] REA assessed (00-rea-assessment.md)
- [x] Steps 1–8 (17 Dec 2026): evidence 10–13, comparison 20, design 30–40, plan 50, code impl/, tests 90
- [ ] Not done: Instamart search, product page and cart (login wall); Zepto listing and cart; app-only features (need a phone)
