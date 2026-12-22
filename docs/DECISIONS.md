# DECISIONS

Newest at the bottom. Never delete an entry; if reversed, add a new entry that says so.

Format:
```
## D-NNN · YYYY-MM-DD · Title
What: …
Why: …
Affects: spec sections / ROADMAP tasks / files
```

---

## D-000 · 2026-12-13 · Starting decisions
What:
- App-first launch, no WhatsApp catalogue. Ordering: cart, photo of list, or call the shop (staff enter phone orders).
- Fully standalone: own catalogue, variants (sizes), prices, stock, suppliers and bills. No Bpartner integration for now.
- Products have sizes (variants) and at least 2 photos.
- Suppliers stored per product; "supplier delayed" marks their items sold out in one tap.
- Stack: Expo React Native (customer + rider in one app by role), Vite React admin on Cloudflare Pages, Supabase (free plan, Mumbai), product photos on Cloudflare R2, list photos on Supabase Storage.
- Two slots: order before 1 PM → 4–7 PM same day; after → 10 AM–1 PM next day. List orders cut off at 11 AM.
- Payment at the door (UPI QR or cash) in v1; prepaid later.
- Nightly pg_dump backup via GitHub Actions; also keeps the free project from pausing.
Why: decided with Krishna on 12–13 Dec 2026; see the spec page.
Affects: everything.

## D-001 · 2026-12-20 · Versions pinned
What: Expo SDK 58 (expo 58.1.4, expo-router 58.1.1), React Native 0.88.2, React 19.3.0, TypeScript 6.0.3, Vitest 5.1.2, Jest 30.5.2 (jest-expo 58.0.17), Vite 8.4.4, Tailwind 4.3.5, Turborepo 2.11.17, ESLint 10.17.0, pnpm 10.30.3, Node 24 LTS (.nvmrc; dev machine runs 25.7.0). Supabase CLI 3.7.0 (root devDependency; run with pnpm exec supabase). Docker Desktop 4.103.0.
Note: TypeScript is held at 6.0.x because typescript-eslint 8.76.0 does not support 7.x yet; revisit when it does.
Why: recorded at scaffold time (ROADMAP task M0.9; was M0.5 in the old roadmap).
Affects: package.json files.

## D-002…D-006 · 2026-12-20 · Research decisions accepted
Krishna asked Claude to decide ("do what is best for our position"). Claude accepted the five proposals in `docs/research/60-decisions-proposed.md`, because they were built and tested against this app's own SQL (39 database and 22 TypeScript tests passing, search about 0.1 s at 2,000 products) and add no new service or bill:
- **D-002** Search runs in Postgres (pg_trgm + Tamil/Tanglish synonyms), not OpenSearch or Algolia. Revisit above ~10,000 products or if p95 search passes 300 ms.
- **D-003** Recommendations are owner rules plus co-purchase counts (refreshed nightly), no ML. Revisit after six months of orders.
- **D-004** The server lays out the home screen (`home_feed` with sections, zones and date windows). Banners and kits are `home_sections`; there is no separate `banners` table (answers OQ-19).
- **D-005** The phone never prices a cart. `cart_quote` is the only place prices, offers, fees and the free-delivery gap are worked out, and `place_order` uses the same code. With D-007 these are the estimate; the bill amount is final.
- **D-006** Ports and adapters: screens call `@sampath/api` through an `RpcPort`; Supabase in the app, PGlite in tests, so the real SQL is tested without Docker.
Affects: OQ-04, OQ-19; ROADMAP M0.4, M2.1, M2.6, M5.1, M5.6, M7.1.

## D-007 · 2026-12-20 · Bills come from the billing software only
What:
- The shop's billing software makes every bill. The app makes no bill numbers and prints no bills.
- The app shows prices (catalogue, cart, `cart_quote`, `place_order`) as an **estimate**. The **final amount is the one the billing software gives**; staff type its bill number and amount on the tablet (`record_bill`), and that amount is what the customer sees and the rider collects.
- List-photo orders: staff bill the list in the software and enter bill number, amount, number of items and a note (`price_list_order`). The app keeps no item lines for lists; the customer approves the total (design A2, 22).
- Picking still happens in the app and still lowers the app's stock (`record_pick`); "Done picking" sets `packed`, then the order waits for the bill.
- Replaces the spec's "the app makes its own delivery bill (SD-0001)", ARCHITECTURE §6 `bill_order`, and the spec edge case "charge the lower of order price and bill price".
Why: Krishna, 20 Dec 2026, answering OQ-01 ("billing will be in software only … final bill amount is what the billing software tells"). Matches the screen designs.
Affects: OQ-01, OQ-02, OQ-09; ROADMAP M4.4, M8.4, M8.6, M9.5 (now `record_bill`), M9.6 (removed), M10.2, M11.4, M11.5, M11.6; ARCHITECTURE §6 and §8 (update the `bill_order` row and the cart-order flow when M9.5 starts).

## D-008 · 2026-12-20 · Browse first, log in at checkout
What:
- After the language screen, customers land on Home signed out and can browse, search, see prices and fill a cart without a phone number.
- Phone + OTP login (designs 2–3) opens only when needed: Place order, Send a list photo, Ask the shop, Notify me, Orders and Account. After login the customer returns to the same screen with the cart unchanged; the address (designs 4–5) is asked next if there is none.
- Riders and staff still log in first.
- Changes the screen order in the designs (1 → 2 → 3 → 4 → 5 → 7 becomes 1 → 7, with 2–5 at checkout). The screens themselves do not change.
Why: Krishna, 20 Dec 2026, answering OQ-03 ("okay proceed" to: browse first like Blinkit and Zepto, so new village customers see products and prices before being asked for anything; phone number and address are still taken before every order). Matches research 50-plan §1.
Affects: OQ-03; ROADMAP M3.5, M5.1, M7.1, M7.2; RLS: catalogue, search, home feed and `cart_quote` must stay readable by `anon` (already so in the research SQL).

## D-009 · 2026-12-20 · Two small billing limits
What:
- **Bill vs estimate:** the tablet flags a billed order when the bill amount differs from the app's estimate by more than ₹50 or 10% of the estimate, whichever is larger. It is only a flag for a second look; the bill amount is still final (D-007). One named constant.
- **List bill under the ₹500 list minimum:** allowed, but staff must tick "send anyway" after a warning. The shop knows its customer; a hard block would only make staff call back. The ₹500 rule the customer sees in the app does not change.
Why: Krishna asked Claude to decide (20 Dec 2026). Chosen for a small shop where a short bill or a few swaps are normal, so only real typing mistakes get flagged.
Affects: ROADMAP M9.5, M11.4.


## D-010 · 2026-12-20 · Docker deferred; M1 and later UI work continue
What: Krishna said to continue with other tasks and do the Docker / Supabase local stack later (virtualization is off in the laptop BIOS). M0.5 and M0.8 stay open. Gate M0 and the "previous gate must pass" rule are suspended by Krishna for tasks that do not touch the database; anything needing `supabase start` waits.
Why: Time to the 3 Jan pilot. Tasks M1 (UI) need no database.
Affects: ROADMAP order; M2 onward cannot be verified until Docker runs.

## D-011 · 2026-12-20 · NativeWind not used for now; mobile UI uses StyleSheet + tokens
What: Mobile components are styled with React Native `StyleSheet` values taken from `packages/shared/src/tokens.ts`. NativeWind is not installed. `apps/mobile/tailwind.config.js` stays (reads the same tokens) so NativeWind can be added later without changing tokens.
Why: NativeWind needs Babel/Metro wiring that cannot be checked without a device; StyleSheet is fully testable in Jest, adds no dependency, and runs fastest on 3 GB phones. M1.2 text says "NativeWind" but its tests and acceptance do not need it.
Affects: M1.2 to M1.6 components. Admin keeps Tailwind.

## D-012 · 2026-12-20 · Sheet uses React Native Modal; no Lottie yet
What: `Sheet` is built on RN `Modal` (back button and backdrop tap close it) instead of `@gorhom/bottom-sheet`; skeleton pulse uses RN `Animated`; `EmptyState` has no Lottie animation. Reanimated and gesture-handler are not used yet; the cart bar slide-in (M1.6) also uses RN Animated and is skipped under reduced motion.
Why: fewer native dependencies on 3 GB phones, fully testable in Jest, same behaviour for M1.5 tests. Can be swapped later behind the same `Sheet` props.
Affects: M1.5, later sheets (size sheet, slot sheet).

## D-013 · 2026-12-20 · Zustand for the cart store
What: added zustand 5.1.0 to apps/mobile for the persisted cart (roadmap M7.1 names it).
Why: 1 KB, works with AsyncStorage persist, tests can reset it; the research cart-store already uses it. Nothing else in the app uses it.

## D-014 · 2026-12-20 · A Supabase cloud project is the dev backend until Docker works
What: Project `sampath-pilot` (ref `xxrhdujfgnvgcamjxhrg`, ap-south-1, free plan) holds the real database. Migrations go there with `supabase db push --remote`, auth settings with `supabase config push` (config.toml is the source of truth). Phone login uses the five test numbers (no SMS provider until DLT, M0.1). The role users are created by signing in once, then `supabase/promote_test_users.sql`; never insert into `auth.users` directly (no `instance_id`, Auth cannot see the row).
Why: Docker is blocked by BIOS virtualization (D-010). Krishna asked Claude to set the backend up (20 Dec 2026).
Affects: M0.5, M0.8, M3.1, M3.5. The project is the future pilot database: before 3 Jan remove the test users and test OTPs, replace seed placeholders (zones, shop pin, phone) and move off the free plan (free projects pause when idle).

## D-015 · 2026-12-20 · @supabase/supabase-js in the apps
What: `@supabase/supabase-js` is added to apps/mobile and apps/admin. Only the project URL and the publishable (anon) key are used, from gitignored `.env.local` files; `packages/api` stays free of the library (structural types) so tests keep using PGlite.
Why: ARCHITECTURE §2 already names it; this wires the screens to the live project (D-014).
Affects: M3.5, M5.5, every screen service.

## D-016 · Phone orders go through `place_order_phone` (M9.3)
`place_order` keeps its signature and is customer-only. Staff place orders for a customer with `place_order_phone(p_user_id, ...)`, allowed for billing and owner. Both call one internal body `_place_order_for(uid, actor, kind, ...)` (migration 0033), so pricing, slots and cutoffs are identical. Phone orders store `kind='phone'`, `source='phone'` and the staff member as the actor on the `placed` event.

## D-017 · List photo paths use a draft folder (M11)
The roadmap path `{user_id}/{order_id}/{n}.jpg` cannot be used because photos are uploaded before the order exists. Photos go to `lists/{user_id}/{draft_id}/{n}.jpg` (the app makes `draft_id`), and `submit_list_order` checks every path starts with the caller's own `{user_id}/`. Bucket rules (0035): private, JPEG only, 1 MB per file, customers read/write/delete only their folder, staff read all. Checked on the live project with `apps/mobile/scripts/check-lists-bucket.mjs` (PGlite has no storage schema). `list_photos.delete_after` is set to 60 days after the order is delivered or cancelled (trigger in 0034).

## D-018 · Libraries for list photos (M11.2)
Added `expo-image-picker` (camera and gallery) and `expo-image-manipulator` (resize to 1280 px wide, JPEG 0.6 before upload, `src/lib/compress.ts`). Both are Expo SDK modules, small, and the only supported way to do this in the managed workflow. Photos are shrunk when the list is sent, so a retry after a failure re-uploads under the same draft folder and idempotency key. They cannot be tried on a real camera here: the views, hook and upload are unit-tested with fakes, and the camera flow needs one pass on a real phone before the pilot.

## D-019 · Push notifications (M13)
- Added `expo-notifications` (permission, Expo push token). Pushes go through the Expo push service from the `notify` Edge Function; no other provider.
- Design: triggers on `order_events` (placed, packed, out, returned, delivered, priced) and on `orders.rider_id` (run assigned) write one row to `notify_outbox` (unique per event). `notify_claim` (service role only) claims unsent rows and returns the recipient's language and tokens, so each event is pushed **at most once** (a crash after claiming loses that push rather than sending twice). The function wakes through `pg_net` (`notify_kick`), which needs the Vault secrets from OQ-42.
- The monthly reminder is queued daily at 08:00 IST by `queue_monthly_reminders`, once per list per month.
- Texts live in `packages/shared/src/i18n/{ta,en}.json` under `notify`; `supabase/functions/notify/texts.json` is a copy, and a test fails if they differ.
- A phone with no token (no EAS project id, push refused) just gets no push; login is never blocked by push.

## D-020 · Catalogue admin (M4)
- Product photos: one photo is two `product_images` rows (a 300 px thumb and an 800 px detail, both WebP) that share a `sort` number. "At least 2 photos before it shows in the app" counts distinct `sort` numbers (migration 0045 fixed 0042, which counted addresses).
- Deleting a photo removes its rows only; the files in R2 stay (cheap, and avoids a delete path from the browser). A cleanup job can come later.
- `r2-sign` is hand-written AWS SigV4 (Web Crypto, no new library), checked against AWS's published example. Presigned PUT, only the host header signed, 10 minute expiry, owner only, `image/webp` only.
- The CSV import has no supplier column, so the screen asks for one main supplier for all rows (OQ-45). Imported products start hidden (`in_delivery` false) until photos are added.
- Menu items now navigate to real routes (`auth/paths.ts`); items whose screen is not built yet do nothing.

## D-021 · Offline catalogue cache without TanStack Query (M5.5)
- ARCHITECTURE §9 and the roadmap name TanStack Query persistence. The app has no data-fetching library yet, and adding one means converting every screen. Instead `apps/mobile/src/lib/query.ts` is a small persisted cache over AsyncStorage (already installed): `useCached` shows the saved copy first, then fetches and saves fresh data. A copy older than 24 h is still shown and is refetched. No new library, smaller bundle.
- Wired to home, categories and the product page (and its similar items). Items seen on those screens are remembered (up to 300) so search can match them offline, in Tamil or English, every word must match.
- Rider actions are not cached here; their queue is `lib/offline-queue.ts`.
- If TanStack Query is wanted later, `useCached` is the single place to swap.

## D-022 · Home sections, kits, search words and "asked for" (M5.6)
- All writes go through owner-only functions in migration 0047 (`save_section`, `reorder_sections`, `delete_section`, `save_kit`, `delete_kit`, `save_synonym`, `delete_synonym`, `save_boost`, `delete_boost`, `resolve_requests`). Staff can read; customers cannot.
- The owner picks whole days; the database stores `starts_at` = start day 00:00 IST and `ends_at` = the day after the end day 00:00 IST (exclusive), which `home_feed` already treats as `ends_at > now()`.
- The "asked for" screen shows open "Ask the shop" requests grouped by text (any case), and searches with no results in the last 30 days; each empty search links to a new search word. Marking one request "Added" or "Not stocking" closes every request with the same text.
- Admin routes: `/banners` (sections and kits), `/synonyms`, `/requests`, under the A1 menu item "Banners and kits".

## D-023 · Crash reports and funnel events (M14.2)
- New libraries: `@sentry/react-native` (mobile, version chosen by `expo install`) and `@sentry/react` (admin). Both are named in ARCHITECTURE §2 for errors. They start only when a DSN is set (`EXPO_PUBLIC_SENTRY_DSN`, `VITE_SENTRY_DSN`) and never in tests. `sendDefaultPii` is off; `beforeSend` drops the user and the request and turns phone numbers into `[phone]`.
- Analytics: PostHog through its public HTTP capture endpoint, with no SDK (smaller bundle, nothing native). Choosing PostHog over Firebase is OQ-48. Keys: `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST`.
- The rules live in `packages/shared/src/telemetry.ts`: the four events `view_product`, `add_to_cart`, `place_order`, `submit_list`, each with an allow-list of fields (ids, counts, totals). Any value that looks like a phone number is dropped. The distinct id is an anonymous install id, never the user id or phone.
- Sent from: product page (view), cart store when a quantity goes up (add), `usePlaceOrder` on success (place), `useSendList` on success (submit list).

## D-024 · Design match pass before the pilot (M14.7)
- 21 Dec: screenshots of the app on the emulator next to the rendered design screens showed many missing parts (bottom bar, Tamil second lines, grouped categories, icons, cart sections, safe area). Krishna asked for every screen to match the design.
- Rule: the design artifact's `.dc.html` source is the reference for sizes, colours, words and order of blocks. Where the design shows a value that is a business number (a fee, a cut-off time, a free-delivery limit), the app keeps reading it from the database or a named constant, never the number drawn in the design.
- Where the design shows data the database does not have yet (category photos, group headings), the app shows the design's placeholder look (tinted tile) and the gap is written in OPEN_QUESTIONS.

## D-025 · expo-location for the delivery pin (M14.7j)
- 22 Dec: the pin screen (design 4) had no way to get coordinates without a map, so no address could be saved and no order placed from a phone. `expo-location` (~58.0.24, the version `expo install` picks for SDK 58) is already named in ARCHITECTURE §2 and runs in Expo Go.
- Used only for "Use my location" (foreground permission, one reading, balanced accuracy) and for the street/village line under the pin (`reverseGeocodeAsync`). No background location.
- The map itself (react-native-maps) still waits for the Google Maps key (OQ-32); until then the screen shows the design's map placeholder with the pin.

## D-026 · Security audit: page sizes and search length (22 Dec 2026)
- The catalogue RPCs that anyone with the public anon key can call (search_products, search_suggest, category_listing, similar, bought together, fillers) took any page size and any text length. Measured in PGlite: one 10 000-character search took about 16 s of database time, and p_limit 100000 ranked the whole shop.
- Now pages are 1–50 rows and offsets are never negative (migration 0053), and search text is cut to 100 characters before it is ranked or written to search_log. 50 and 100 are technical limits, not shop numbers: the app asks for 20 per page and search box text is short.
- `verify_jwt = true` is written out for every Edge Function in config.toml: r2-sign reads the role claim and relies on the gateway having checked the signature.

## D-027 · Security audit: cart size cap and closed helpers (22 Dec 2026)
- cart_quote works before login (anon) and a 1500-line cart took about 2.8 s of database time in PGlite. cart_quote, place_order and place_order_phone now refuse more than 200 lines with `too_many_lines` (migration 0054). 200 is a technical ceiling, not a shop rule: a family's monthly order is well under 100 lines.
- Internal helpers (correct_query, expand_query, query_words, tamil_match, bought_together_ids, item_json) are no longer callable with the app keys; the definer functions that use them are unchanged.

## D-028 · Android backup off (22 Dec 2026)
- The Supabase session (refresh token) is kept in AsyncStorage on the phone. `android.allowBackup: false` stops Android from copying app storage into device or cloud backups. Moving the session to expo-secure-store is OQ-57.

## D-029 · Fixes from the full code audit (22 Dec 2026)
- Defects were reproduced by a failing test first (except a few one-line ones, listed in SESSION_LOG): `packages/api/test/audit-fixes.test.ts`, `apps/mobile/__tests__/audit-hooks.test.tsx`, `audit-screens.test.tsx`. Database fixes are in migration 0055.
- `demand_lines` (all customers' purchases) was readable through the API by any app key. It now runs with the caller's rights and no app role may select it.
- `place_order` got a last optional argument `p_note`, because the note typed in the cart was thrown away. The old signature is dropped, so there is still one function. **0055 must be applied before an app build that sends the note.**
- `save_my_name(text)` keeps the name from the login screen, first time only, 2 to 40 letters as the screen already asks (answers the "where is it saved" part of OQ-24).
- A saved rider action that the server refuses after the rider left the screen is kept on the phone and shown on the run page until dismissed. A refusal caused only by a missing or expired login is retried instead.
- The home feed is cached per signed-in number, because it contains "buy again".

## D-030 · A page for the picker to land on (22 Dec 2026)
- A picker may open only Picking (OQ-25), but that menu item had no page, so after login they saw an empty screen. `/pick` now shows the day's board with "Pick" links only: no order pages, lists, bills or rider actions.
- Admin forms close or clear only after the server accepted the save (`apps/admin/src/lib/whenSaved.ts`).
- The order page no longer offers "Priced" as a bare step; a list is priced on the Lists page, where the amount is entered.

## D-031 · Premium redesign of the mobile app (22 Dec 2026)
- Krishna tried the app on a phone and asked for a complete visual redesign with Blinkit, Instamart and Zepto as references: a back header everywhere, one font in every field, a proper language switch, a real add-to-cart control and cart bar with animation, and screens that fit the phone.
- This replaces the "match the design artifact" rule of D-024 **for looks only** (spacing, surfaces, controls, motion). Words, the order of steps, the data shown and the business rules stay as they were. The palette and the two fonts stay.
- One set of parts in `apps/mobile/src/ui`, used by every screen: `Header` (back, title, actions; adds the status-bar space itself), `Field` (one type style for every typed value), `LanguageSwitch` (sliding thumb), `Stepper` and `AddButton` (same size, so ADD turns into the counter without a jump), `CartBar` (floats over the list), `SheetModal`, `Skeleton`, `EmptyState`, `Picture`.
- A screen that shows nothing while it loads is a defect: it shows its header and a skeleton.
- The gate pages (blocked, use the tablet) and the rider's run page have no back button, because there is nowhere to go back to. The first language choice has none either.
- Motion uses React Native `Animated` with the native driver and is skipped when the phone asks for reduced motion. **No new library** (D-011 stays).
- A category or product without a photo shows a tinted tile with an emoji picked from its English name (`src/ui/picture-emoji.ts`), so the shop does not look empty before the photos arrive.
- `fontWeight` is not used on our fonts: Android then drops the font file and shows a system font. Strong text uses `FONT.bodyStrong`.

## D-032 · Google Maps on the pin page, and the shop's position (22 Dec 2026)
- **New library: `react-native-maps` 1.29.11** (the version Expo SDK 58 lists). Reason: "Pin your house" needs a real map, and this is the one Expo documents for Google Maps on Android. It works in Expo Go without setup.
- The pin stays in the middle and the customer moves the map under it. When the map stops, the middle is the house: the fee is asked after the usual 500 ms and the street and village name is looked up on the phone. Only a move by hand sets the pin; "Use my location" brings the map to the phone.
- Location refused: the map opens on the shop, but **the shop is never taken as the house**. Confirm stays off until the customer has moved the map.
- An app build without the native map shows the drawn map of the design instead of crashing. The rider's stop page still opens Google Maps by link.
- **The key** is read from `GOOGLE_MAPS_ANDROID_API_KEY` in `app.config.ts` and goes only into `android.config.googleMaps`. Expo's docs show it in the `plugins` list; we do not do that, because `plugins` stays in the public config that the dev server and the app show, while `android.config` is stripped there. Checked with a fake key: it is in the generated Android manifest and not in the public config.
- Without the variable the config only warns, and the manifest gets the text `not-set`: the map is then empty, whereas no entry at all crashes Google's map.
- An EAS build does not see `.env.local`: the variable must be set in EAS too. Any key inside an Android app can be read out of it, so the key must be restricted in Google Cloud to Maps SDK for Android and to the package `in.sampath.app` with the SHA-1 of the signing certificate (the EAS one, and later also the Play one).
- **Shop position (OQ-31):** Sampath Supermarket, Siruvachur 621113, at 11.1885845, 78.869925, read from its public Google Maps listing on 22 Dec 2026 after Krishna named it. Migration 0056 sets it only while both halves are still empty. The app keeps a copy (`SHOP_PIN`) only to open the map; distances and fees use the server's.
- "Use my location" waits at most 10 s for the phone (a technical limit, not a shop rule), then takes its last known position; without one the customer moves the map.
- Applied to `sampath-pilot` on 22 Dec 2026 with Krishna's yes (0055, then 0056), after Krishna confirmed that the spot is the shop.
- Distances are shown with one decimal (`kmText`); the server keeps three.

## D-033 · Minimum order and free delivery in the cart bars (22 Dec 2026)
- Krishna: when the cart is under the minimum order, the floating cart bar and the bar on the cart page must say how much to add to order, and how much more for free delivery.
- Below the minimum the floating bar turns cream and says "Add ₹14 more to place your order", with "Minimum order ₹300 · ₹214 more for free delivery" under it; its strip fills towards the minimum. From the minimum on it is the green free-delivery bar again. The cart page's bottom bar says the same.
- The amount is counted after offers, because the server checks the minimum after offers. Before, the cart page ignored offers and could ask for too little.
- The floating bar shows the total of the items **without** the delivery fee, so that total + missing amount = minimum. The cart page shows the full amount to pay.
- Signed out, the bars name no minimum and no free-delivery amount, because the zone is not known (OQ-28, D-008).

## D-034 · Signing out ends this device's session only (22 Dec 2026)
- `authApi.signOut` now passes `scope: 'local'`. The library's default ends every session of the account, so signing out on one phone also signed out the shop tablet or another phone on the same number.
- Checked on `sampath-pilot`: the test customer's open sessions went from 11 to 10. To shut out a lost phone, block the account (`profiles.blocked`).

## D-035 · The shop app opens in English (22 Dec 2026)
- Krishna: "in admin app make the default language as english". This changes "Tamil is the default" for `apps/admin` only; the customer and rider app stays Tamil first.
- A switch in the side menu (English / தமிழ்) keeps the choice on that tablet, so staff who read Tamil lose nothing. `apps/admin/src/lang.ts` holds it; pages take the language from there unless they are given one.
- The side menu also has "Sign out", which only the blocked and not-allowed pages had.
- Menu items without a page (Slots, Zones and fees, Customers, Reports) are switched off and say "Soon". "Riders and cash" is now connected (`/riders`).

## D-036 · A real map and turn-by-turn for the rider (22 Dec 2026)
- Krishna: "test the riders app mainly with the location navigating like Rapido". The stop page had a drawn picture in place of a map, and Navigate opened a car route that the rider still had to start.
- The stop page now shows Google Maps with the house as a pin and the rider as the blue dot, how far the house is in a straight line, and a button that shows both again.
- Navigate starts guiding at once in the Google Maps app, in two-wheeler mode (`google.navigation:q=<lat>,<lng>&mode=l`). Without that app it opens the web link. Voice, rerouting and traffic come from Google Maps, free of charge and without using our key.
- The rider's position is read only while a stop page is open, and stays on the phone. Nothing is sent to the shop or the customer (OQ-20, OQ-61).
- A customer without a name is shown by phone number.

## D-037 · Live rider tracking (22 Dec 2026)
- Krishna: "Live rider tracking ... do this", and "make it like open map so the location will set as destination on Google Maps from the rider's location". This answers OQ-20 and option (c) of OQ-61. The Navigate button is now called "Open map"; it starts guiding from the rider's place to the house (D-036).
- **Who sees what:** a customer sees the rider of their own order, only while it is out for delivery (map on the order page). Billing and the owner see every rider who has an order out (Today board and Riders and cash: distance from the shop, age, Open map, Call). Nobody else, and the table itself is closed to everybody (0057).
- **What is kept:** one row per rider with the newest place. No history. The last delivery, or taking the order from the rider, removes it.
- **When the phone sends:** about every 15 seconds while an order is out. The server ends it. The rider is told on the run page, and Android shows a notice the whole time.
- **Behind Google Maps:** Android's location service with a notice (`expo-task-manager`, a new library: the only way in Expo to go on while another app is in front). It needs no "all the time" location permission, so that one stays off. Tried in Expo Go on the emulator with another app in front: it works.
- **Not covered:** if the rider swipes the app away, sharing stops until the app is opened again. The customer then sees the last place with its age.
- The shop page links to Google Maps instead of drawing a map: a map in the browser would need a second Google key and a web library.
- **Before the Play release:** the Play Console asks for a declaration and a short video for the location service, and the privacy policy (M14.5) must say that a rider's place is shared during a run.

