# SESSION LOG

Newest at the bottom. 3 to 5 lines per session. `/wrap-up` appends these.

```
## YYYY-MM-DD HH:MM IST · branch-name
Done: <task ids and one line each>
Tests: gate:task ✅/❌ (<n> passed, <n> failed: names) · supabase test db ✅/❌/not run
Open issues: <failing tests, blockers, open questions asked and not yet answered>
Next: <ROADMAP task id + one line>
```

---

## 2026-12-13 · setup
Done: spec, architecture, roadmap and workflow written.
Next: M0.1 accounts (start DLT registration first, it takes the longest).

## 2026-12-17 · kit update
Done: roadmap rewritten module by module (M0–M16), each task with goal, files, dependencies, tests first, acceptance and a done-when check; task and module test gates; OPEN_QUESTIONS.md (OQ-01…OQ-20) from comparing spec, designs, kit and research; CLAUDE.md, WORKFLOW.md and commands updated (docs first, tests first, wrap-up commits and pushes); /gate command; PreCompact checkpoint hook; research copied to docs/research/.
Tests: none (docs only).
Open issues: OQ-01 (billing), OQ-03 (login order), OQ-04 (accept D-002…D-006) block several modules; answer them before M2.6, M3.5 and M9.
Next: M0.1 accounts (start DLT registration first, it takes the longest), then M0.2 repo.

## 2026-12-20 · kit update
Done: D-007 recorded (bills from the billing software only; app prices are an estimate). OQ-01, OQ-02, OQ-09 marked answered. Roadmap tasks M8.6, M9.5, M10.2, M11.4–M11.6 rewritten with their tests; M9.6 (printed bill) removed.
Tests: none (docs only).
Also D-008 (browse first, log in at checkout); OQ-03 answered; M3.5, M5.1, M7.1, M7.2 updated.
Also D-002…D-006 accepted and D-009 (bill flag ₹50/10%, list under ₹500 allowed with a tick), at Krishna's request for Claude to decide; OQ-04 and OQ-19 answered.
Open issues: none blocking M0–M7. Still open: OQ-05 zones B/C, OQ-06 slot caps, OQ-07 scanning, OQ-08 UPI QR, OQ-10 pilot scope and smaller ones.
Next: M0.1 accounts, then M0.2 repo.


## 2026-12-20 · m0-setup
Done: M0.2 repo pushed (github.com/krishna-1688/sampath-app, OQ-14 answered); M0.3 monorepo scaffold; M0.4 research packages + i18n JSON (shared 14 tests pass, api 13 skipped until M2.6); M0.6 Expo skeleton (Jest 1 pass); M0.7 admin skeleton (Vitest 1 pass); M0.9 versions recorded in D-001. M0.5 and M0.8 written but not ticked.
Tests: `pnpm check` ✅ (shared 14, mobile 1, admin 1 passed) · supabase test db not run (CLI/Docker missing)
Open issues: (1) Supabase CLI and Docker Desktop are not installed, so M0.5 (`supabase start`, `supabase test db`) and M0.8 (`gate:module`, CI green) cannot be verified; Gate M0 cannot pass and M1 must not start until they do. (2) M0.1 accounts are Krishna's. (3) Phone check of the hello screen (M0.6) is pending. (4) `.nvmrc` is 24; dev machine runs Node 25.7.0. (5) api tests are excluded from tsc until M2.6.
Next: install Docker Desktop + Supabase CLI, then finish M0.5 and M0.8, run Gate M0.

## 2026-12-20 · m1-design-system
Done: D-010 (Docker deferred by Krishna), D-011 (no NativeWind yet), D-012 (Sheet on RN Modal). M1.1 tokens + contrast helper, M1.2 fonts + AppText, M1.3 Button/Chip/Tag/Stepper, M1.4 ItemCard, M1.5 Sheet/Toast/Skeleton/EmptyState, M1.6 CartBar/BottomNav, M1.7 admin Shell (role-filtered menu). Hidden /dev/ui gallery added for the Gate M1 phone check. Docker Desktop 4.103.0 + Supabase CLI 3.7.0 installed; laptop BIOS virtualization still OFF so Docker cannot start.
Tests: `pnpm check` ✅ (shared 38, mobile 59, admin 8 passed; api 13 skipped until M2.6) · supabase test db not run
Open issues: (1) BIOS: enable Intel Virtualization (F2 at boot), then M0.5 + M0.8 + Gate M0 and Gate M1 (`pnpm gate:module`, CI green) can run. (2) M0.1 accounts and phone checks (hello screen, /dev/ui with large font, font screenshot) are Krishna's. (3) OQ-21 (staff menu items) and Tamil admin menu labels need a Tamil reader. (4) Spacing tokens not in the design page, so not added to tokens.ts. (5) NativeWind/reanimated/bottom-sheet/Lottie deferred (D-011, D-012). (6) M1 branch not merged: needs gate.
Next: after Docker works, finish M0.5, M0.8, run Gate M0 then Gate M1 (PR, merge, tag). M2 (database) cannot start before Docker.

## 2026-12-20 (later) · m1-design-system
Done: M2.3 order status table (TS + generated SQL + pgTAP file; OQ-22 roles provisional); M3.2 phone/OTP helpers + auth wrapper (OQ-23 RESEND_SECONDS=30 provisional); M3.3 language screen + persisted language store.
Tests: `pnpm check` ✅ (shared 79, api 7 (+13 skipped), mobile 66, admin 8 passed) · supabase test db not run (Docker still off: BIOS virtualization disabled)
Open issues: same as the entry above, plus OQ-22, OQ-23. M2.3 SQL test and M0.5/M0.8/Gate M0/Gate M1 wait for Docker.
Next: M3.4 phone and OTP screens (designs 2, 3), then M3.5/M3.6; M2.1+ and M4+ need the database.

## 2026-12-20 (autonomous run) · m1-design-system
Done: M3.4 phone+OTP screens (name 2–40 required), M3.5 guard/session/return-to/tablet+blocked screens, M3.6 admin login + role guard + per-role menu, M5.1 home + slot header (header text uses Latin "4 – 7 PM" in both languages; OQ not raised).
Decisions taken alone (Krishna away 3 h): picker sees Picking only, billing sees board/phoneOrder/lists/picking (OQ-25); name field required on OTP screen until M3.5 profile lookup exists; i18n key for home page strings is `homePage` (top-level `home` is the nav label); hello screen replaced by Home (index test rewritten for Home).
Not run (no Docker/Deno): all SQL/pgTAP, Edge Functions. Gated.tsx was written together with its test, not run red first.
Open: OQ-21..25 provisional. Tamil strings written by me need a Tamil reader.
Next: M5.4a unit-price, M5.2, M5.3a/b UI parts, then tasks that need no DB; DB tasks after Docker (D-010).
Later in the run: M5.4a product page + unit-price (shared), M7.1 cart store (zustand, D-013) + useQuote + cart handlers wired into Home and Product. Tests: shared 92, mobile 146, admin 26, api 7 (+13 skipped). Last commit f863810.
Next: M7.2 cart screen, M5.2 categories/listing, M5.3a/b search, M5.4b size sheet (UI part), then admin M4.x UI parts; every SQL/Edge task waits for Docker/Deno (D-010). Product detail fields/gallery: OQ-26.
Also done: M7.2 cart screen, M5.2 categories + listing (OQ-27: sub-category rail needs a tree RPC), M5.3a search suggestions. Mobile 178 tests. Last pushed commit: M5.3a.
Next: M5.3b results/no-results, M5.4b size sheet (UI), M5.5 offline cache, M6 UI parts; admin M4 UI parts. All SQL/pgTAP/Edge tasks still wait for Docker/Deno.
M5.3b: UI done and ticked; its server-side de-dupe of request_product (one per user per day) and pgTAP test are still to do when Docker runs.
M2.1 + M2.6: research 0001/0002 migrations copied to supabase/migrations, test-support stub + seed_discovery.sql + research pgTAP files copied. Verified without Docker through PGlite: api suite 27 tests (13 discovery integration un-skipped + 7 new RLS tests: RLS on every table, anon sees in_delivery only, customer isolation, no order/slot writes, owner vs picker price, price<=mrp, no self-promotion). pgTAP not run. Seed (M2.5) is still the research demo seed, not the shop's real data.
Next: M2.2 ops tables + M2.4 role claim (PGlite-testable), then continue UI tasks.
M2.2, M2.4, M2.5, M7.3 (0003 ops tables, 0005 auth hook, seed.sql with 5 role users + test OTPs, 0006 slots + admin slots page). api package now runs test files one at a time (vitest.config.ts) because the 150 ms speed check failed under parallel PGlite load; threshold unchanged. api tests: 54. pgTAP twins not written for 0003/0005/0006 yet (PGlite tests stand in) – port when Docker runs.
Next: M7.4 available_slots + SlotSheet, M7.5a/b place_order (PGlite-testable), M8.1 set_order_status.
M7.4 (DB), M7.5a/b, M8.1: migrations 0007 (available_slots, place_order via internal _place_order_at so clients cannot pass their own clock) and 0008 (set_order_status, tested over all 10x10x5 pairs against the shared table). api package: orders.ts (placeOrder, availableSlots, orderErrorCode, newIdempotencyKey) and status.ts (setOrderStatus). RpcError now carries `detail`. OQ-28/29/30 added. api tests ~85.
Next: SlotSheet UI + placed screen (M7.4/M7.6 UI), then M8.2+ customer orders UI, M9 admin, M10 picking RPCs.
M7.4 UI (SlotSheet, LOW_PLACES=3) and M7.6 logic (usePlaceOrder: one request per tap, same idempotency key on network retry, new key after a definite refusal, moved_from shown before done, cart cleared on success; PlacedView). M7.6 is NOT ticked: the cart's Place order button and the placed route still need an address (M6) and the Supabase-backed orders service. Mobile ~207 tests.
M6.1 save_address (0009): server-side haversine/zone/lead, addresses writes locked to the RPC; shop pin empty (OQ-31, Krishna must supply). api address.ts wrapper.
M9.5 DB (0010 record_bill, D-009 flag) and M10.1 (0011 record_pick, compensating stock moves) done and PGlite-tested; M9.5 admin RecordBill UI not yet built (so M9.5 is unticked).
0012 (rider_run, record_payment, settle_cash, assign_rider, mark_supplier_delayed, stock_in) DB side PGlite-tested (14 tests). Roadmap boxes stay unticked until their UI/api parts exist; pgTAP twins pending Docker.
M6.2/M6.3/M6.4 (logic and views): migration 0013 zone_for_pin (read-only live zone/fee line); shared validateAddress (no zod: plain function, so no new library); usePinZone (500 ms idle, stale answers dropped, api kept in a ref), PinView, DetailsView, OutsideView, routes app/address/{pin,details,outside}. validateAddress was written with its test in one step (red run skipped). Map and location are slots (OQ-32), so M6.2 stays unticked; M6.3 and M6.4 ticked for what they cover.
M7.6 done: 0014 my_addresses (+ addresses.created_at), cart Place order wired (address lookup, slot sheet, moved-slot confirm, error sheet, placed view); OQ-33 pay mode placeholder 'cash'. The Track order button goes to /orders (M8.2, not built). Supabase-backed services still to be injected at M3.5/M5.5 wiring.
M8.2: 0015 my_orders (keyset paging 20, split items/list), shared order-chip (OQ-17 five steps; priced = NEEDS YOUR OK), api myOrders, useOrders (realtime reload, pages kept), OrdersView, route app/orders. Repeat/See bill buttons render but are wired in M8.5/M8.6; open goes to /order/[id] (M8.3). Realtime subscription is injected (setOrdersRealtime) until Supabase wiring.
M8.3: 0016 order_detail (own order only; rider contact once out; shop_phone setting, OQ-34), shared buildTimeline, api orderDetail, useOrderDetail, Timeline, OrderStatusView, route app/order/[id]. Edit button goes to /order/[id]/edit (M8.4, not built). Realtime is injected like M8.2.
M8.4: 0017 edit_order (own placed items-order only, same checks as place_order, reprices, slot count untouched, event row); cancel = set_order_status with reason. api editOrder/cancel; useEditOrder, EditOrderView, route app/order/[id]/edit. The 40-line slot rule is not applied (see OQ-29: one order = one place). Edit of list orders (priced -> approve) is M11.
M8.5: repeatOrder/planRepeat (server quote decides: sold-out skipped, qty capped, merged into the cart), Order again on My orders opens the cart with a notice sheet. Uses discovery.quote, so signed-out quote default zone applies (OQ-28).
M8.6: 0018 order_detail replaced (estimate, final, fee, payment, bill time, packer, customer, rating, mrp), BillView (design 24; To pay = bill amount; estimate shown when differs or unbilled; missing struck; SWAPPED with ordered price; list orders no lines), route order/[id]/bill. Download-as-picture deferred (OQ-35). Swapped replacement price is not stored, so the line shows the ordered price.
BACKEND LIVE (20 Dec 2026): linked project sampath-pilot, applied migrations 0001-0021 on real Postgres 17 with no errors, pushed auth config (role hook, phone signup, 5 test OTPs), loaded supabase/seed.sql. Found and fixed on the real database: (1) hook failed because 0002 revoked execute on user_role()/is_staff() so supabase_auth_admin could not read profiles -> 0020 makes the hook security definer; (2) Supabase Auth stores phones without "+" -> 0021 handle_new_user adds it; (3) seeded auth.users rows are invisible to Auth (no instance_id) -> test users now signed up through Auth and promoted by supabase/promote_test_users.sql. Verified: all 5 numbers sign in with 123456 and the access token carries user_role customer/rider/picker/billing/owner. .env.local files for mobile and admin hold the URL and publishable key (gitignored). config.toml db.major_version set to 17 to match the project. M8.7 rate_order (0019) done in DB, screen not yet built. pgTAP still not run.
M8.7: rate_order (0019) + useRateOrder/RateView/route order/[id]/rate. Rating shows on the bill (0018). Admin display of ratings is M9. 'Rate' is not yet linked from the order screen/orders list (add with M8.8 notifications or M9).
WIRED: apps/mobile now creates the Supabase client (src/supabase.ts), decodes role/blocked/phone from the access token (auth/claims.ts) and connects discovery, orders, address and auth services plus orders realtime at startup (src/wireServices.ts, called from app/_layout.tsx). Migration 0022 adds orders/order_items to the realtime publication (applied live). Admin app wiring still to do.
M12.2: rider run (design R1): shared/rider-run.ts rules, api riderApi.run/markLoaded, useRiderRun (offline cache in AsyncStorage), RunView, routes (rider)/run. OQ-16 default used: per-order Load plus Mark all loaded (billed -> out). Design shows 'Delivered 4:34 PM' but rider_run does not return the time, so it says just Delivered (add delivered_at to rider_run later if Krishna wants the time). Rider name is not in the token, so the header shows the date only. Stop screen (M12.3) and summary (M12.5) routes do not exist yet.
M12.3: one stop (design R2). Migrations 0023 (report_failed_delivery, profiles.cod_blocked, and a SECURITY FIX: customers could update any column of their own profile incl. blocked/phone; now only name and lang) and 0024 (rider_stop: address, pin, contact, amount, crate items; riders cannot read orders directly). Both applied to the live project. api riderApi.stop/failDelivery; shared rider-stop.ts (reasons, navigate/call/sms links); useRiderStop, StopView, route (rider)/stop/[id]. The failed-delivery call is online-only until the M12.4 offline queue exists. OQ-36 added: automatic re-slot and enforcing cod_blocked at checkout are not built. Design shows "In crate 3" but no crate number is stored, so the card says Items. The pay screen route (rider)/pay/[id] is M12.4.
M12.4: take payment + offline queue. apps/mobile/src/lib/offline-queue.ts (persisted FIFO in AsyncStorage, key-deduped, sends in order, stops on network errors, drops server refusals, flags items older than 24 h, one flush at a time, saved after every action), riderQueue.ts (maps actions to riderApi), useQueueFlush (on open + every 30 s), usePay/PayView/route (rider)/pay/[id] (full UPI, full cash, or a split/short amount with a reason; amount and pay type travel as route params so it works with no network). shared payment.ts validatePayment + upiLink. Failed delivery from the stop screen also goes through the queue (key includes the try number). record_payment RPC and its PGlite tests were done in M12.1 (0012). OQ-37 added (QR picture, crate photo). Gate M12 still needs the 3-stop airplane-mode run on a real phone.
M12.5: end of run + cash settlement. Rider side: shared run-summary.ts, SummaryView, route (rider)/summary (the hand-over button only thanks the rider; the shop settles on the tablet). Owner side: migration 0025 rider_cash_day (read per rider for a day; settle_cash from 0012 records it; applied live), api cashApi, admin RidersPage (pure component like SlotsPage; the admin router still has only the index route, so riders and slots pages are not routed or wired to Supabase yet). Decision: Settle is disabled while the rider still has open stops, because a settlement is once per rider per day and settling early would lock out later cash. pgTAP twins still not run (no Docker). Gate M12 needs the real-phone airplane-mode run.

## 2026-12-21 IST · m1-design-system
Done: live backend (0001-0025 applied, auth hook fixed, 5 test users); M8.7 rate screen; app wired to Supabase (M3.5 wiring, realtime); M12.1-M12.5 rider run, stop, failed delivery, payment + offline queue, summary, owner cash settlement; profile column-grant security fix (0023).
Tests: gate:task: pnpm check ✅ 12/12 (all unit tests green) · supabase db reset/test db ❌ not run (no Docker; SQL verified in PGlite and on the real remote database; pgTAP twins not written).
Open issues: OQ-31..37 unanswered (shop pin, maps key, pay mode, shop phone, bill picture, failed-delivery re-slot, QR/photo libs); real SMS provider; admin pages (slots, riders) not routed or wired; test users/OTPs and demo seed must be removed before 3 Jan; Gate M12 phone run pending.
Next: M9.1 Today board (design A1), then M9.5 record bill UI and M9.4 assign rider.
M9.1: Today board. Migration 0026 board_day (staff-only; orders, slot counters, lists waiting; applied live). shared board.ts (columns, grouping, badges, evening lock from 13:00 IST), api boardApi, admin useBoard (full refetch on every realtime event, one beep per batch of new orders, quiet on first load and day change), BoardPage, WebAudio beep (no sound file). Admin app is now wired to Supabase (supabase.ts, wire.ts, auth/claims.ts, boardService.ts): real login session, role from the token, board on the index route. CLAUDE.md edited at Krishna's request: decide, record in OPEN_QUESTIONS and keep going instead of stopping to ask. Added tags.phone to tokens. The 'sound within 2 s' acceptance needs a real tablet check.
M9.4 + M9.5 (tablet side): migration 0027 assign_riders (many billed orders to one rider, all or none; only billed) and riders_list, applied live; api staffApi (recordBill with error codes incl. the other order for a taken number, assignRiders, ridersList); admin RecordBill dialog, useStaffActions, board cards get Enter bill (packed) and a select checkbox (billed) plus an assign bar, shown only to billing and owner. record_bill (0010) and assign_rider (0012) were done earlier; the pgTAP twins remain unwritten. Decision: bulk assign refuses anything but billed, as the roadmap says; reassigning a rider after it is out stays possible through assign_rider but has no screen.
