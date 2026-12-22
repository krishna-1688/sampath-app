# OPEN QUESTIONS

Things the sources do not settle, or where they disagree. **Claude Code must not guess an answer to any of these.**
When a task depends on an open question, stop at that point, quote the question, and ask Krishna.
When Krishna answers: add a `docs/DECISIONS.md` entry, mark the question `ANSWERED → D-NNN` here (never delete it), then go on.

Sources compared (17 Dec 2026):
- **Spec**: MVP spec page, https://claude.ai/artifact/7hieMxfK3o4ukNUWYU1iWu
- **Designs**: screen designs, https://claude.ai/artifact/QczoC2tL3Ah4F4BrW5ihYk (25 customer, 4 rider, 5 shop tablet screens)
- **Kit**: `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`
- **Research**: `docs/research/` (quick-commerce study, proposed D-002…D-006, tested SQL and TypeScript in `docs/research/impl/`)

"Blocks" lists the roadmap tasks that cannot finish until the question is answered. Where a "Safe default" is given,
it is only what Claude may build **behind the question** (for example a placeholder value in seed data); it is not a decision.

| ID | Question | Why it is open | Blocks | Safe default until answered |
|---|---|---|---|---|
| OQ-01 | ~~ANSWERED → D-007~~ **Billing: does the app make its own bills, or are bills made in the shop's billing software?** | Spec: the app makes its own bill (series like SD-0001) from picked quantities, prints it, lowers stock. Designs ("Before these go to a developer" note, Picking A3, Bill a list A2, product form "Billing software code"): "Bills come from your billing software"; for a list photo the app keeps only bill number, total and staff note. | M9.5, M9.6, M10.2 (Done picking), M11.4, M11.5, M8.6 | Build picking and statuses; stop before any bill number or bill total logic. |
| OQ-02 | ~~ANSWERED → D-007~~ **List orders: item lines or total only?** Follows from OQ-01. Spec: staff search and add each product line, customer can edit lines before approving. Designs: staff type bill no., amount, number of items, note; customer sees only the total. | Two different `price_list_order` / `approve_list_order` shapes. | M11.4, M11.5 | None. |
| OQ-03 | ~~ANSWERED → D-008~~ **Login first, or browse first and log in at checkout?** | Designs number Language → Phone → OTP → Pin → Address before Home (login first). Research (50-plan §1, 30-architecture) proposes browse without login, login only at checkout. | M3.5, M5.1 | Build screens so the order can change; route guard in one file. |
| OQ-04 | ~~ANSWERED → D-002…D-006~~ **Accept research decisions D-002…D-006?** (Postgres search; rules + co-purchase recs; server-driven home feed; `cart_quote` is the only pricing; ports and adapters with PGlite in tests) | Written as proposals in `docs/research/60-decisions-proposed.md`; not yet in DECISIONS. Most module plans below assume yes. | M0.4, M2.6, M5.1, M5.3a, M5.6, M7.1, M7.5a | Plan as if accepted, but do not copy research code into the repo until answered. |
| OQ-05 | **Zone values.** Seed has A ≤3 km min ₹300 fee ₹10 free ≥₹500 (matches the designs); B ≤6 km ₹400/₹25/₹800; C ≤10 km ₹500/₹40/₹1,200. | Only zone A appears in the designs. B and C come from research seed data. | M2.5 (prod seed), M14.4 | Use the seed values in local/staging only. |
| OQ-06 | **Slot capacities and closed days.** Designs show morning 25, evening 30. Spec mentions lower caps on Monday and Friday and closed/holiday days, with no numbers. | No numbers for Mon/Fri caps or which days are closed. | M7.3 | 25/30 every day, nothing closed, in local seed only. |
| OQ-07 | **Scan-to-check picking in the pilot?** | Spec: scan barcode, red on mismatch; also says "if it slips, drop scan-to-check to v1.1". Designs (A3) show tick / out of stock only, no scanning. Kit M5.1 has scanning. | M10.4 | Build tick-only (designs) first; scanning task stays unchecked. |
| OQ-08 | **UPI at the door: one static shop QR image, or a QR with the amount filled in?** And the shop's UPI ID (VPA). | Designs R3 show a QR with "₹752 … Order #1042". Needs a VPA and payee name; not in any source. | M12.4 | Placeholder QR from a test VPA string in dev only. |
| OQ-09 | ~~ANSWERED → D-007~~ **Is the shop GST-registered? What goes on the bill header?** | Spec: put GSTIN and tax lines if registered, check with the auditor. Design bill shows "GSTIN ———". | M9.6 | Leave GSTIN line empty. |
| OQ-10 | **Pilot scope for 3 Jan.** | Spec build plan lists what must be ready by 3 Jan (browse, search, cart, pin, place_order, list upload, admin board, products, lists to price, phone orders, picking, billing, rider run and cash, Tamil pass). Rate, notify-me, monthly-list reminder, CSV import, reports, kits are MVP features but not in that list. Roadmap tags these `[pilot+]` (can follow by EAS Update during the pilot). Confirm. | Order of modules M8–M13 | Follow the `[pilot]` / `[pilot+]` tags. |
| OQ-11 | **Web link for Pongal orders** (spec decision 5: "same code also runs as a web link"). | Not in the kit roadmap. Needs Expo web export and hosting. | M14.6 | Not built. |
| OQ-12 | **List orders "trust limit".** Design shows "Skip my approval if the total is under ₹3,000". Is ₹3,000 a fixed rule, a default the customer can change, or one of several choices? | Spec says "under their limit" with no number. | M11.3 | ₹3,000 as a placeholder constant in one place. |
| OQ-13 | **Notify me (sold-out items): push only, or SMS too? Who triggers it?** | Spec and designs show "Notify me"; no table or channel is defined. | M5.4b, M13.4 | Store the request; send nothing. |
| OQ-14 | ~~ANSWERED 2026-12-20: github.com/krishna-1688/sampath-app~~ **GitHub repository** name, owner, and whether CI may open pull requests (`gh` installed and logged in on Krishna's machine?). | Needed for "commit and push every session". | M0.2 | Commit locally; push once the remote exists. |
| OQ-15 | **Customer can choose a swap during picking** (design 17: "Take a similar one / Remove it" buttons while the picker waits). Does the picker wait for the tap, or follow the order's missing-item rule after N minutes? | Designs show the buttons; no timeout is given. | M10.3 | Picker follows the order's rule; customer tap overrides if it arrives first. |
| OQ-16 | **Rider "loaded" tick and status `out`**: per crate (spec) or one "All crates loaded" button (design R1)? | Both appear. | M12.2 | Per-order tick plus an "all loaded" shortcut. |
| OQ-17 | **Customer-facing status names.** Spec: Placed, Packing, Packed, Billed, Out, Delivered. Designs: Order placed, Picking, Packed and billed (one step), Out for delivery, Delivered. | Changes the timeline and i18n keys. | M8.3 | Show the design's 5 steps; DB keeps all statuses. |
| OQ-18 | **Fonts.** Kit says "e.g. Noto Sans Tamil + Inter"; designs and spec use Catamaran (titles, prices) + Hind Madurai (body). | Kit gave an example only. Confirm the design fonts. | M1.2 | Use the design fonts. |
| OQ-19 | ~~ANSWERED → D-004~~ **Banners**: separate `banners` table (spec, kit §5) or `home_sections` (research D-004)? | Depends on OQ-04. | M2.2, M5.6 | Do not create `banners` until answered. |
| OQ-20 | ~~ANSWERED → D-037 (22 Dec 2026)~~ **Rider location for the shop during a run.** Built, and also for the customer of the order. | - | - | Built (0057). |

## Answered
(Rows stay in the table above, marked ANSWERED. One line each here: `OQ-NN → D-NNN · date · one line`.)
- OQ-01 → D-007 · 2026-12-20 · Bills are made only in the billing software; the app shows prices as an estimate and the final amount is the billing software's.
- OQ-02 → D-007 · 2026-12-20 · Follows from OQ-01: list orders are billed in the software; the app keeps bill number, amount, item count and note (as the designs show). Krishna can overrule.
- OQ-04 → D-002…D-006 · 2026-12-20 · Krishna asked Claude to decide; all five research proposals accepted.
- OQ-19 → D-004 · 2026-12-20 · Home banners and kits live in `home_sections`; no separate `banners` table.
- OQ-03 → D-008 · 2026-12-20 · Browse first; log in with phone OTP at checkout (or when ordering a list, asking the shop, or opening Orders).
- OQ-09 → D-007 · 2026-12-20 · No longer needed: the app prints no bill, so GSTIN is the billing software's job.
- OQ-31 (shop position only) → D-032 · 2026-12-22 · Sampath Supermarket, Siruvachur 621113, 11.1885845, 78.869925; village centres and the `confirm_needed` distance stay open.
- OQ-32 (map and key only) → D-032 · 2026-12-22 · Google Maps is wired into the pin page; the real village list stays open.

## Added 2026-12-20
| OQ-21 | **Which admin menu items may picker and billing staff see?** | Docs only say the owner alone changes prices, zones, roles, suppliers and settles cash. The 12-item menu has no role list. | M1.7, M3, M9 | Provisional in `Shell.tsx`: owner-only = Suppliers, Zones and fees, Riders and cash, Banners and kits, Reports. Tamil menu labels are also unchecked by a Tamil reader. |
| OQ-22 | **Who may make each status move?** (spec "Order life" is not in the repo) | `order-status.ts` roles per move are my reading of ARCHITECTURE §6/§7. Customer may cancel from placed, list_received, priced. | M2.3, M9.1, M10 | Provisional table in `packages/shared/src/order-status.ts`; change it and regenerate SQL (`node scripts/gen-transitions-sql.ts`). |
| OQ-23 | **OTP resend wait (`RESEND_SECONDS`)** | Design 3 shows a countdown, not its length. | M3.2, M3.4 | 30 seconds in one named constant. |
| OQ-24 | **Design 2/3 extras not in the roadmap:** "Rather order by phone? Call the shop" (needs the shop number) and "Get the code by a call instead" (voice OTP). Also: where the first-time name is saved. | No shop number was given; voice OTP depends on the SMS provider; the name needs a profile RPC (M3.5). | M3.4, M3.5 | Not built. The name (2-40 chars) is required here and held in state only; "asked only when the profile has no name" waits for M3.5; the screen has a TODO(M3.5). |
| OQ-25 | **Admin menu per role (resolves part of OQ-21):** roadmap M3.6 says picker sees Picking only; billing sees board, orders, lists, picking. There is no separate "orders" menu item. | Menu has 12 items, none called Orders. | M3.6, M9 | `apps/admin/src/auth/guard.ts`: billing = board, phoneOrder, lists, picking. Owner-only list is now "everything else". |
| OQ-26 | **Product page details and gallery:** design 12 shows 2 photos and a details list (pack, keep, best before, returns). The `Item` type has one `image` and no detail fields. | The research `product_detail` RPC returns neither; no field list in ARCHITECTURE. | M5.4a, M4.4 | Page shows one photo and no details block yet. Needs a decision on `product_images` and detail columns when M2.1 and M4.4 are built. |
| OQ-27 | **Sub-category rail (design 9) needs a category-tree source.** `category_listing` returns items only; there is no RPC for sub-categories. | Research API has none. | M5.2, M4.6 | Rail not built; the listing has sort chips and paging. Add a `category_tree` RPC when M2.1/M4.6 define categories. |
| OQ-28 | **`cart_quote` with no zone assumes zone A** (research code: `coalesce(p_zone, address zone, 'A')`). A signed-out customer would be shown zone A's fee and free-delivery line, but D-008 says these wait for a location. | Research SQL vs D-008. | M7.1, M7.2 | The app treats a signed-out quote as "needs location" by session, not by the returned zone; fix the RPC to return a null zone when none is known. **22 Dec 2026:** the app part was never built, so a signed-out cart showed zone A's fee and gap; now `useQuote` drops the zone numbers when nobody is signed in. Still open: a signed-in customer without an address gets zone A's numbers until the RPC is changed. |
| OQ-29 | **Cart orders take one slot place regardless of lines.** Spec says "more than 40 lines counts as two places" for list orders; roadmap asks whether to apply it to carts. | M7.5b "ask". | M7.5b, M11 | Decided here: carts take one place. Change if Krishna wants otherwise. |
| OQ-30 | **"Only N places left" threshold** is 3 (roadmap), a named constant `LOW_PLACES` in the slot sheet. | Roadmap says ask if another number. | M7.4 | 3. |
| OQ-31 | **Shop coordinates and the "pin far from the village" check.** No source gives the shop's latitude/longitude, or village centre points to compare a pin against, or the distance that triggers `confirm_needed`. | Roadmap M6.1 says ask Krishna. | M6.1, M6.2, M14.4 | **Shop position ANSWERED → D-032:** Sampath Supermarket, Siruvachur 621113, 11.1885845, 78.869925 (its public Google Maps listing, 22 Dec 2026); set by migration 0056. **Still open:** the village centre points and the distance that triggers `confirm_needed`; that check is not built. |
| OQ-32 | **Map, location and village list for the address screens.** react-native-maps needs a Google Maps API key and a native build; expo-location needs the Android build too; the real village list is "from Krishna" (M6.3). | Roadmap M6.2/M6.3. | M6.2, M6.3 | **Map key provided and map wired → D-032** (22 Dec 2026). **Still open:** the real village list. Default since 22 Dec 2026: the customer types the village, and the design's 4 sample villages are gone (they are not real places here). Put the list in `VILLAGES` (`apps/mobile/src/shopConfig.ts`) and the quick buttons of the design come back. |
| OQ-33 | **Payment mode when placing the order.** Design 14 says "To pay at the door", but `place_order` needs `cash` or `upi`. | Spec/designs do not say the customer picks one at checkout. | M7.6, M12.4 | The app sends `cash` as a placeholder; the rider records the real UPI/cash split with `record_payment`. Krishna: confirm, or tell us to add a choice at checkout. |
| OQ-34 | **The shop's phone number** for "Call the shop" and "Call" buttons. Not in any source. | Never invent phone numbers. | M8.3, M8.4 | Stored in `settings.shop_phone` (empty). The Call-the-shop button is hidden until it is set. Krishna: send the number. |
| OQ-35 | **"Download bill as picture" (design 24).** Needs an image-capture library (react-native-view-shot) plus share/save permissions. | Roadmap says "download as picture" but adding a library needs a DECISIONS entry. | M8.6 | Button not built. The bill is fully viewable in the app. Krishna: confirm you want it; then add react-native-view-shot (+ expo-sharing) and record it in DECISIONS. |
| OQ-36 | **Failed delivery follow-up (M12.3).** Spec: "one retry next slot free; second failure cancels and blocks cash on delivery". Built: rider reports a reason, order goes to `returned`, and the shop board re-slots it (`returned -> placed`, M9). Second failure cancels and sets `profiles.cod_blocked`. Not built: automatic re-slot into the next slot, and refusing cash orders at checkout for `cod_blocked` customers (checkout sends `cash` for everyone, OQ-33). | Auto re-slot needs slot capacity and stock rules for an already billed order. Blocking cash today would stop those customers ordering at all, since UPI is not paid in the app. | M12.3, M9, M7 | Flag is stored and shown; enforce when OQ-33 is answered. |
| OQ-37 | **Crate photo at the door (design R3, "optional") and the UPI QR picture.** The QR needs the shop's UPI ID (OQ-08) and a QR-drawing library; the photo needs a camera/image library and a storage bucket. | Neither library is in ARCHITECTURE; the VPA is not given. | M12.4 | Not built. The pay screen shows the amount, the "ask to see the success screen" note and a line saying the UPI ID is not set. `upiLink()` is ready for the QR. Add `react-native-qrcode-svg` and `expo-image-picker` once Krishna approves. |

## OQ-38 · Stock in screen scope (M10.5)
- **Question:** The spec asks for a stock-in screen with a supplier. There is no design for it.
- **Options:** (a) stock in and count only from the low-stock and to-count list, no supplier; (b) a full screen that searches any product, picks a supplier and takes many lines.
- **Default chosen:** (a). `stock_in` and `stock_count` accept many lines and a supplier in the database, so (b) is only a screen to add later (M4 catalogue work).
- **Also decided:** untracked items (no stock figure) are never hidden by the rule; a first stock count starts tracking them. The "3 misses in 7 days" count includes removed, swapped and waiting-for-customer lines. When a delayed supplier is marked back on time, its items come back even if stock is low (existing behaviour, unchanged).

## OQ-39 · Creating a customer from the phone-order screen (M9.3)
- **Question:** The roadmap says "find or create the customer by phone". A new customer needs a row in Supabase Auth, which only an Edge Function with the service role can create, and an address needs a pin or village (zone), which depends on the shop pin and village list (OQ-31, OQ-32).
- **Options:** (a) staff can only order for customers who have signed in to the app once (built); (b) an Edge Function `create-customer` that creates the Auth user and a first address by village.
- **Default chosen:** (a). The screen says "they must sign in to the app once first". (b) is a later task once OQ-31 and OQ-32 are answered.
- **Also decided:** phone orders use a separate staff-only RPC `place_order_phone` (not an extra argument on `place_order`), so a customer can never pass another user id. Both share one body, `_place_order_for`, so the price, slot and cutoff rules cannot drift.

## OQ-40 · List bill and delivery fee (M11.4)
- **Question:** For a list order, does the typed bill amount already include the delivery charge, or is the fee added on top?
- **Default chosen:** `final_total` is the typed bill amount (D-007: the bill is final). `orders.fee` stores the zone fee, or 0 from ₹1,500, for information only. Change it by adding `fee` to the total in `price_list_order` and the approve screen.
- **Also decided (defaults):** a second slot place for over 40 items is refused with `slot_full` if the slot has no room (staff can then call the customer); the trust limit for "pack directly" is the setting `list_trust_limit` = 3000 (OQ-12 placeholder); the 2-hour "not approved" alert is not built yet (M11.5 board alert, with M13 notifications).

## OQ-41 · Monthly list: default reminder day (M11.6)
- **Question:** On which day should the monthly reminder default to?
- **Default chosen:** day 1 (the spec says "reminder on the 1st"). `set_list_reminder` accepts 1 to 28 or none; the app has no day picker yet, so every list saved from the send screen reminds on the 1st. The reminder itself is sent in M13.4.
- **Also:** there is no link to the monthly list screen from Account yet (no Account screen exists); the screen is at `/monthly-list`.

## OQ-42 · Nightly photo cleanup needs two Vault secrets (M11.7)
- Migration 0038 schedules `cleanup-lists` at 03:00 IST, but only runs once the project has Vault secrets `project_url` and `service_role_key` (Dashboard → Vault). I do not put the service key in code or migrations, so the schedule does nothing until Krishna adds them. The function is deployed; `deno test` has not run (no Deno), the same cases run under Vitest.

## OQ-43 · Push needs an EAS project id and Android push credentials (M13)
- `getExpoPushTokenAsync` needs `extra.eas.projectId` in `app.config.ts`, which exists only after `eas init`, and Android needs a Firebase `google-services.json` (FCM) uploaded to EAS. I have no EAS or Firebase account access, so the app returns no token (and sends nothing) until Krishna runs `eas init` and adds the FCM credentials. Everything else (tokens table, outbox, function, texts) is built and tested.
- `notify` and `cleanup-lists` also need the Vault secrets from OQ-42 before the database can wake them.

## OQ-13 (still open) · the "Notify me when back in stock" send
- Not built: requests are stored only. The monthly reminder part of M13.4 is built.

## OQ-44 · Cloudflare R2 for product photos (M4.1)
- `r2-sign` is deployed and its signing matches AWS's published SigV4 example, but it has not signed a real R2 upload: it needs a Cloudflare R2 bucket with a public address, an API token, and these Supabase function secrets: `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE`. The bucket also needs a CORS rule allowing PUT from the admin site. Until then it answers `storage_not_configured` and photo upload shows an error. Krishna must do this (M0.1 account step).

## OQ-45 · Import needs a supplier (M4.8)
- Every product needs one main supplier (M4.4 rule), but the spreadsheet columns in the spec have no supplier column. The import screen asks which supplier to give every row; each product can be changed afterwards.

## OQ-46 · Kits: what is stored, and how a customer adds one (M5.6)
- `kits.items` had no defined shape. Chosen default: a list of `{variant_id, qty}` (a kit names exact sizes). `kit_add_lines(kit)` returns the sizes that can be added now and the ones skipped as sold out (switched off, product not in delivery, or stock at or below zero), so the app can say "Cashew 100 g was skipped". Quantities are capped at the size's `max_qty`.
- The customer side of kits (a kit card on home with "Add all") is not in any roadmap task's file list: `HomeView` still hides `kit_rail`. Until it is built, a Pongal promotion can be published as a dated **Products row** section, which customers see now. Options: (a) add a small task to M5 for the kit card, default; (b) leave kits admin-only until after the pilot.
- Section dates are whole days in India time: a section dated 10–14 Jan shows from 10 Jan 00:00 to 14 Jan 23:59 IST.

## OQ-47 · Default address vs "newest first" at checkout (M6.5)
- M7.6 orders `my_addresses` newest first and checkout used the first one; M6.5 adds "pick the default". Chosen default: the list from the server stays newest first (the M7.6 test is unchanged) and now carries `is_default`; checkout uses the default, or the newest when none is marked; the Account screen shows the default on top.
- A customer's first address becomes the default; deleting the default makes the newest remaining one the default.
- There is no "Deliver to: Change" chooser inside the cart yet: to send an order to the parents' house, the customer makes it the default in Account → My addresses first. Options: (a) add a chooser in the cart (an M7 change), default for after the pilot; (b) keep it in Account only.
- Moving the pin is not an edit (km and zone come from the pin): the customer adds a new address and deletes the old one. Deleting is soft, so past orders keep their address.
- The screen is at `app/account/addresses.tsx` (the roadmap says `app/(customer)/account/...`, but the app has no `(customer)` group; other customer screens sit at the top level). There is no Account tab in the real app yet (BottomNav is only on the dev screen), so the screen is reached by its route.

## OQ-48 · Analytics: PostHog or Firebase, and the keys (M14.2)
- ARCHITECTURE §2 says "PostHog or Firebase Analytics: ask which". Chosen default: **PostHog** (works the same for the Expo app and the web admin, needs no Google native config, free tier is enough for the pilot), sent over plain HTTP so swapping later touches one function (`posthogSink`).
- Needed from Krishna: a Sentry project for each app (two DSNs) and a PostHog project key and host (EU or US). Until then nothing is sent.
- Not done, needs those accounts: the roadmap's Done-when "a test crash appears in Sentry from the preview build". Also not added yet: the Sentry Expo config plugin for source-map upload (needs the Sentry org, project and auth token in EAS secrets); crashes are reported without readable stack traces until then.

## OQ-49 · Account rows with nothing behind them yet (M14.7, design 25)
- The Account design also shows: **Edit** (name), **If an item is out of stock: Call me first** (a saved default), **Messages from the shop** (order updates / offers settings) and **How delivery works** (a help page).
- None of these has a database field, a setting or written content yet, so the screen leaves them out rather than show buttons that do nothing.
- Options: (a) build each (name edit RPC; a saved out-of-stock default the cart preselects; notification switches; a help page whose text Krishna writes), (b) keep them out for the pilot.
- **Default chosen:** (b) for now. "Call the shop" shows once the owner sets `shop_phone` in settings (no number is in any document).
- "With us since" uses the month of the customer's first order (sign-up date is not stored on our side).

## OQ-50 · Sign-in screens: terms/privacy links and "code by a call" (M14.7b, designs 2 and 3)
- Design 2 ends with "By going on you agree to our terms and privacy note" (two links). No terms or privacy page exists yet (M14.5 needs the privacy policy; where to host it is still open). **Default chosen:** the line is left out until both pages have addresses; then it is one constant to fill.
- Design 3 has "Get the code by a call instead". That needs a voice-OTP route at the SMS provider (MSG91 can do it, M3.1 is not built). **Default chosen:** left out until M3.1 is done and Krishna says whether to pay for voice OTP.

## OQ-51 · Home and Categories blocks with no data behind them yet (M14.7c/d, designs 7 and 8)
- **Category groups** (design 8: "Grocery and kitchen", "Fresh today", "Snacks and drinks", "Home and personal care"): categories have no group field. **Default chosen:** one grid of every top-level category. Options: add a `group` column (or use parent categories) and let the owner set it in the admin.
- **"Free above ₹500" on the Home strip**: the free-delivery amount depends on the delivery zone. **Default chosen:** not shown on Home; the cart bar shows the real gap once the address is known.
- **"Today's vegetable prices" with "▼ ₹4 since yesterday"**: nothing stores yesterday's price. **Default chosen:** the block is left out. Options: keep a daily price history for loose vegetables.
- **Ready kits** (designs 7 and 8): kits are not sold yet. **Default chosen:** left out of both screens until kits are built.
- **Banner tag and description** (design 7: "PRE-ORDER", the line of ingredients): banners have only a title and a link. **Default chosen:** the title, its other-language line and a "See more" button.

## OQ-52 · Search blocks with no data source (M14.7e, designs 10, 11 and 11b)
- **"Often bought this week"** chips (design 10): no weekly best-seller list exists. **Default chosen:** left out. Options: a `popular_searches` or top-sellers RPC over the last 7 days of orders.
- **Sub-category chips on results** ("All, Toor, Urad…", design 11): needs the category tree (OQ-27). **Default chosen:** left out.
- **"search that instead"** link after a typo correction (design 11): the search RPC has no "search exactly what I typed" switch. **Default chosen:** we show "You typed …" without the link.
- **"Did you mean"** chips on no results (design 11b): no source for near matches when nothing matched. **Default chosen:** left out; "Send a photo of your list" stays as the second way out.
- **Mic button** (designs 7, 10): voice search is not built. **Default chosen:** the mic is drawn; pressing it does nothing beyond focusing search.

## OQ-53 · Product page facts with no data (M14.7f, design 12)
- "Keep", "Best before" and "Returns" rows in "About this item": products have no such fields. **Default chosen:** the card shows the description (0051), the pack size and the category link only.
- The bottom bar repeats the struck-out MRP in the design; it is left out there so the MRP appears once on screen (an existing test relies on that).

## OQ-54 · Cart page details (M14.7g, design 14)
- **Pay at the door (OQ-33 follow-up):** the cart now offers UPI / Cash and sends the choice to `place_order`. The design preselects UPI; **default chosen: Cash preselected**, because `place_order`'s cash-on-delivery limit then keeps applying unless the customer picks UPI. Krishna: say if UPI should be preselected.
- **Free-delivery bar:** the design names the zone and its free-above amount ("Zone A is free above ₹500"). The quote has no free-above figure, only the gap, so the line reads "Free delivery unlocked" or "Add ₹N more for free delivery".
- **Line photos:** come from the product thumbnail via `cart_quote` (0052); products without a photo show the empty tile.

## OQ-55 · List photo screens (M14.7i, designs 20–22)
- **Live viewfinder (design 20):** the design shows the camera inside the app with corner guides. That needs `expo-camera` (a new library). **Default chosen:** the screen has the design's dark layout, corners, numbered thumbnails, Gallery / shutter / Next; the shutter opens the phone's own camera (expo-image-picker, already in use) and the last photo fills the frame. Krishna: approve `expo-camera` to get the live viewfinder.
- **Design 21 "Pack directly, I trust you" (skip approval under ₹3,000)** and the **"List orders: minimum ₹500, free delivery above ₹1,500"** strip use business numbers that are not in the spec data. Not built. Krishna: confirm the numbers and whether to offer the trust option.
- **Design 22 "Not approved in 2 hours? We'll call you once, then move it to the next slot"** is a timer nobody has given; the line is left out. The "See photos" link needs a signed URL viewer for the `lists` bucket; left out for now.
- The list is sent to the default address (same rule as the cart, M6.5); it used to take the first address.

## OQ-56 · Rider screens (M14.7k, designs R1–R4)
- **"Stop 3 of 9 · Crate 3" (R2) and the rider's name with run times "4:18 to 6:52 PM · 18 km" (R1, R4):** `rider_stop` does not return the stop's position in the run, a crate number, or run start/end times. **Default:** the header says "Order #id" with the km pill; the run header shows the date only. Krishna: add these to the RPCs if the riders need them.
- **R3 UPI / Cash tabs and the QR code:** the QR needs the shop's UPI ID (OQ-08) and a QR library; both "received" buttons stay visible (the expected one is yellow) instead of tabs.
- **R3 "Photo of the handed-over crate · optional"** needs a storage bucket and a rule for who may see it; not built.
- **R1 "Check" link next to "All crates loaded"**: no separate crate-check screen exists; left out.

## OQ-57 · Security items before the pilot (docs/SECURITY_AUDIT.md)
- **S-1, critical:** the five test OTP numbers (incl. owner) and their fixed code are in the public repo and live on `sampath-pilot`. **Default chosen:** nothing changed on the hosted project (changing it would lock out today's testing and needs Krishna's go-ahead). Krishna: before 3 Jan remove them in the dashboard (or use a separate staging project), make the repo private, and give staff their real numbers.
- **S-2:** keep the phone's login session in `expo-secure-store` (new library) instead of AsyncStorage? Default: AsyncStorage with Android backup off (D-028).
- **S-5:** the live attack run (22 Dec) found email sign-up switched on in the hosted project although the app uses phone OTP only. Default: left as is (a dashboard setting). Krishna: turn the Email provider off.

## OQ-58 · Points from the code audit that need Krishna's choice (22 Dec 2026)
- **Status shortcuts:** billing/owner can press packed → billed without a bill number, and rider/owner can go out → delivered without a payment, by calling `set_order_status` directly (existing tests expect these moves). **Default:** left as is; the screens use `record_bill` and `record_payment`. Option: allow those two moves only from those functions.
- **Failed deliveries on the board (with OQ-36):** a returned order put back to `placed` keeps its old slot day, and the board has no "returned" column. **Default:** left as is.
- **Cancelling after picking** does not put the picked stock back. **Default:** left as is (the shop corrects stock by hand). Option: put it back automatically.
- **First-order badge:** `board_day` and `lists_to_bill` decide "first order" in different ways. **Default:** left as is.
- **Public counts:** `product_stats` and `product_pairs` (how often things sell) can be read with the public key; no customer data is in them. **Default:** left public, as the audit test lists them.

## OQ-59 · Where the house name is kept (22 Dec 2026)
- **Question:** The address form asks for "House name, door number or street", but `addresses` has no column for it, so what the customer typed was lost.
- **Options:** (a) put it in front of the landmark; (b) add a `house` column and show it on its own line for the rider and the shop.
- **Default chosen:** (a). Riders, pickers and the shop already see the landmark everywhere, and it needs no database change. The two together may be 120 characters, the server's limit for the landmark. When an address is edited, both are in the landmark box.

## OQ-60 · Slots page in the shop app (22 Dec 2026)
- **Question:** The Slots page closes the morning and the evening separately, but the database function `set_day_closed` closes a whole day, and nothing lists the slots for the owner. Which one is wanted?
- **Options:** (a) close whole days only and change the page; (b) add closing per half-day and a list function in a new migration.
- **Default chosen:** not connected yet; the menu item says "Soon". Until then the slot sizes stay as they are in the database (25 morning, 30 evening).

## OQ-61 · How far to go with "like Rapido" (22 Dec 2026)
- **Question:** Rapido also draws the road route inside its own app and lets the customer watch the rider move. Are these wanted?
- **Options:** (a) as built: our map, then Google Maps does the guiding; (b) also draw the road route on our map (Google's Routes API, charged per request above a free monthly amount, called from the server); (c) also show the rider moving to the shop or the customer (the rider's phone sends its position during a run; needs a migration and the rider's consent; see OQ-20, listed under Later).
- **Default chosen:** (a). **(c) answered by Krishna on 22 Dec 2026: yes → D-037.** (b), the road route on our own map, stays open.

## OQ-62 · Should every customer on the run see the rider? (22 Dec 2026)
- **Question:** A rider carries several orders. Every customer whose order is out sees the rider, also on the way to other houses. Is that fine, or should a customer see the rider only when theirs is the next stop?
- **Options:** (a) all customers whose order is out; (b) only the next stop (the rider would have to keep to the order of stops, or choose the next one in the app).
- **Default chosen:** (a), as other delivery apps do. The map shows only the rider and the customer's own house, never other stops.
