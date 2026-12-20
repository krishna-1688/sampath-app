# REA capture on Krishna's PC (17 Dec 2026)

**How:** REA (`rea-agents`) ran on a separate portable Node 24 (the installed Node 25 was not touched), against a
throwaway Chrome profile with the debugging port on 9222. Nothing was signed in. Location "T. Nagar, Chennai" was
typed on Blinkit and Zepto; Instamart was left at its default. A few page loads per site. Every stop below was the
site saying no, and we stopped there rather than retry or get around it.

All items here are **[O]** observed in network traffic or page source: endpoint paths and response *field names*
only. REA keeps the shape of responses, never values, headers or cookies. Anything about what the fields *mean*
is marked **[I]**. Evidence files, scanned for tokens and cookies (none found), are on the PC at
`C:\Users\poong\Tools\rea-workspace\evidence\` with the full write-up in `SUMMARY.md` there.

| | Blinkit | Zepto | Instamart |
|---|---|---|---|
| Stopped at | Cart: `/v5/carts` returned 429 after one add | Search results behind a login screen | Signed-out homepage only (as agreed) |
| Front end | React + webpack | Next.js + React, installable web app, AWS bot protection | React, rendered on the server |
| Home feed | `/feed/`, `/v1/layout/tag_collections` (loaded before REA attached, shape not recorded) | `/lms/api/v2/get_page?lat,lng,page type`: one call returns feed + store availability + ETA | Arrives inside the page: `window.___INITIAL_STATE___.homeV2` |
| Search | `POST /v1/actions/auto_suggest`, `POST /v1/layout/search` (offset/limit), `POST /v1/layout/empty_search` | `/search-federator-service/api/v1/search` with `mode=AUTOSUGGEST` or `mode=TYPED` | not captured |
| Listing / product | `POST /v1/layout/listing`, `/listing_widgets`, `POST /v1/layout/product/<id>` | not reached | not captured |
| Delivery / location | `/v1/consumerweb/eta`, `/location/info` | `/maps/place/autocomplete/`, `/maps/place/details/`, `/user/customer/address/location` | default Bangalore store with no location |

## What the shapes say
- **[O] Server-driven screens everywhere.** Blinkit wraps every page in
  `{is_success, response{layout_config, page_config, page_level_components, snippets, pagination…}, postback_params}`.
  Instamart's feed is `cards[]` of typed widgets (`GridWidget` with `header, layout, gridElements, meta,
  frequencyCapping`). Zepto's home is `pageLayout` plus store fields. **This confirms the choice we already made:**
  `home_feed()` returns typed sections and the app only knows how to draw each kind.
- **[O] Location decides the store, the feed and the ETA in one go.** Blinkit changed from "8 MINS" and national
  brands to 14 minutes and Arokya/Hatsun after T. Nagar was set. Zepto returns `storeServiceableInfo` with the feed.
  For Sampath **[P]**: the zone (A/B/C) already drives `home_feed` and `cart_quote`; the header should show the slot
  for the zone, as the demo does.
- **[O] Zepto search fields** include `filters{activeFilters, allFilters, topBrands}, totalProductCount,
  hasReachedEnd, experiments, algoliaQueryID, algoliaTypoTolerance, autoSuggestSuggestionCount`, and `meta` field
  names that mention vector search, a buy-again boost and ads. **[I]** Search is Algolia plus their own retrieval,
  with A/B experiments and sponsored results mixed in. Field names only: the ranking logic itself is not visible.
- **[O] Blinkit search** returns `postback_params{applied_filters, sort, similar_entities, processed_rails,
  monet_assets}`. **[I]** `monet_assets` is probably the sponsored slots (matches the ad-pricing article in 05).
- **[O] Separate suggest and results calls** at both Blinkit and Zepto, as in our `search_suggest` / `search_products`.

## What REA could not do
- It records only from the moment it attaches, so anything delivered with the page (Blinkit's first feed, all of
  Instamart) is missed; the Instamart shape above was read from the page source instead.
- A page reload during capture breaks it (happened once).
- Reading the sites' JavaScript gave frameworks and page addresses but almost no backend paths: they are built at runtime.
- Nothing about private ranking, recommendation models, stock or pricing services. Those stay **[I]**.

## Cleaning up the PC (when you want)
Close any Chrome window that uses the throwaway profile, then in PowerShell:
`Remove-Item -Recurse -Force C:\Users\poong\AppData\Local\npm-cache\_npx\1e6facf98d9aca0a, C:\Users\poong\AppData\Local\npm-cache\_npx\af752b90495482d7`
(portable Node 24 + REA, about 543 MB, and the first try's download, about 369 MB). Optionally also
`Remove-Item -Recurse -Force C:\Users\poong\Tools\rea-workspace` (evidence, 4 small helper scripts, the Chrome profile; about 254 MB).
`C:\Users\poong\supermarket-app` was not touched.
