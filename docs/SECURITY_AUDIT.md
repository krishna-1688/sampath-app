# Security audit: 22 Dec 2026 (before the pilot on 3 Jan 2027)

Krishna asked for the whole project to be read and attacked and made "100 percent secure". No system can honestly be called
100 % secure; what this audit can say is which attacks were tried, which held, which were fixed, and what is still open.
Everything below has a test in the repo unless it says otherwise.

## Must do before real customers (open)

| # | Severity | What | What to do |
|---|----------|------|------------|
| S-1 | **Critical** | `supabase/config.toml` has five fixed test OTP numbers (customer, rider, picker, billing, **owner**) and their code. They are live on the hosted project `sampath-pilot`, and the GitHub repo is **public**, so anyone can sign in as the owner and see every customer's phone and address, change prices or close days. The codes stay in git history even if the file changes. | Before 3 Jan: in the Supabase dashboard (Auth → Phone → Test OTP) remove all five numbers or move testing to a separate staging project; make the GitHub repo private; give staff accounts their real phone numbers (promote them with `promote_test_users.sql`-style updates). OQ-57. |
| S-2 | Medium | The login session on the phone is kept in AsyncStorage (app-private, not encrypted). A rooted phone or a malware app with root can read it. | Android backup is now off (D-028), which closes the easy copy. Full fix: keep the session in `expo-secure-store` (needs a new library; OQ-57). |
| S-3 | Medium | No rate limit of our own on anonymous calls (search, cart quote, suggestions). Each call is now cheap and bounded (D-026, D-027), but a flood of them still costs database time and fills `search_log`. | Supabase applies its own API limits; for the pilot this is enough. Later: Cloudflare in front, or a per-IP limit in an Edge Function. |
| S-4 | Low | `product_stats` and `product_pairs` (order counts per product) can be read without login. Not personal data, but it shows which products sell. | Accept for the pilot, or move them behind the RPCs. |
| S-5 | Medium | **Email sign-up is switched on** on the hosted project (`/auth/v1/settings`: email true, signups allowed). The app only uses phone OTP, so this is a second way in: anyone with an inbox can make a customer account with no phone number. | Dashboard → Auth → Providers → turn Email off (or set `[auth.email] enable_signup = false` and push the config). OQ-57. |
| S-6 | Low | Anyone can download the whole price list in one request (`/rest/v1/variants?select=*`, about 340 KB with the demo data). Prices are public in the app anyway; it only costs bandwidth. | Optional: set the API `max_rows` (e.g. 1000) in the project settings. |

## Fixed in this audit

| # | Found | Fix | Test |
|---|-------|-----|------|
| F-1 | `search_products`, `search_suggest`, `category_listing`, similar / bought together / fillers took any page size and any text length from the public key. One 10 000-character search took **~16 s** of database time; `p_limit 100000` ranked the whole shop. | Migration 0053: pages 1–50, offsets ≥ 0, search text cut to 100 characters (D-026). Live on the dev project. | `page-limits.test.ts` (6 red → green), `rpc_page_limits.test.sql` |
| F-2 | `cart_quote` (open before login) with 1 500 lines took **~2.8 s**. | Migration 0054: carts over 200 lines refused with `too_many_lines` in cart_quote, place_order, place_order_phone; app shows a clear message (D-027). Live on the dev project. | `line-caps.test.ts` (8 red → green), `rpc_line_caps.test.sql` |
| F-3 | Internal search helpers (`correct_query`, `expand_query`, `query_words`, `tamil_match`, `bought_together_ids`, `item_json`) were callable directly with the app keys. | Execute revoked from anon / authenticated (0054). | `line-caps.test.ts` |
| F-4 | Android backup could copy the app's storage (with the session). | `allowBackup: false` (D-028). | `app-config.test.ts` |
| F-5 | Edge Functions relied on the default `verify_jwt`. | Written out as `true` for all three in config.toml. | config review |
| F-6 | Demo data cleanup needed a way past the append-only stock log. | `remove_demo.sql` lifts the trigger only inside its own transaction, owner-run, demo rows only. | `simulation.test.ts` |

## Live attack run against the dev project (22 Dec, anon key only, non-destructive)

| Attack | Result |
|---|---|
| Read profiles, orders, order_items, addresses, order_events, product_requests without login | 200 with **no rows** (RLS) |
| Read leads, ratings, cash_settlements, settings, device_tokens, list_photos, stock_moves, saved_lists, stock_alerts | 401 permission denied |
| Insert an order, set a price to ₹1, delete products, make an owner profile | 401 permission denied |
| `set_day_closed`, `set_slot_capacity` as anon | 401 "owner only" |
| my_orders, my_account, rider_run, stock_overview, riders_list as anon | 401 permission denied |
| Reach order_items / stock_moves through embedding from products | refused (ambiguous relation / permission denied) |
| search with `p_limit` 100000 | same 20-row answer as `p_limit` 20 (fix F-1 live) |
| 10 000-character search | 0.4 s (was ~16 s before F-1) |
| 300-line cart | 400 `too_many_lines` (fix F-2 live) |
| call `correct_query` directly | 401 (fix F-3 live) |
| SQL injection in search (3 payloads) | treated as words, no error, nothing leaked |
| list the `lists` bucket / upload a text file | empty list / refused (wrong file type) |
| r2-sign and notify without a token | 401 |
| forged unsigned owner JWT (`alg: none`) to r2-sign and to the database | 401 both |

## Attacks tried that the app already stopped

Run in PGlite on the real migrations with Supabase's default grants added (`rls-every-table.test.ts`) and as real app
users with `set role authenticated` (`simulation.test.ts`):

- **Every table**: RLS is on for all of them. An anonymous caller reads nothing outside the catalogue and cannot insert,
  update or delete anything. A logged-in customer sees none of another customer's rows in any table with a `user_id`,
  and cannot delete or rewrite them.
- **Privilege escalation**: a customer setting their own `role = 'owner'`, inserting an owner profile, or calling staff
  RPCs (`record_pick`, `record_bill`, `assign_rider`, `record_payment`, `set_order_status` to delivered): all refused.
- **Money**: prices sent by the phone are ignored (₹1 lines priced from the database); negative, zero and 100 000
  quantities refused; paying more than the bill refused; paying less needs a reason; a double tap on "paid" is a repeat,
  not a second payment; a rider cannot take payment on another rider's order.
- **IDOR**: ordering to someone else's address (`bad_address`), reading another customer's order detail, attaching
  another customer's list photo (`bad_path`, `..` refused).
- **Blocked user** cannot order.
- **SQL injection** in search text (`'; drop table orders; --`, `' or '1'='1`, `union select … from profiles`): treated as words.
- **Owner-only RPCs** (`set_day_closed`, `set_slot_capacity`): `user_role()` never returns NULL (falls back to anon /
  customer), so the `<> 'owner'` checks hold.
- **Storage**: the `lists` bucket is private, 1 MB, JPEG only, own folder for upload, own or staff for reading.
- **Product photo signing (`r2-sign`)**: owner only, WebP only, strict product id, 10-minute links, R2 keys only on the server.
- **notify / cleanup-lists** functions: refuse any caller without the service-role key.
- **Client**: no secrets or `.env` files in git; only the anon key in app code; no raw HTML; links built only from
  `tel:` / map URLs with numbers; dev preview route renders nothing in release builds; nothing logged to the console.

## Simulation numbers (1 000 products, 50 users, PGlite in one process)

Search avg 94 ms (max 268), category page 14 ms, home 30 ms, place_order 8 ms (max 40), pick / bill / payment 2–3 ms.
After a full day (30 orders: delivered, returned, cancelled) slots were never overbooked, every delivered order's
payments equal its bill, stock never went below zero, and every order's last event matches its status.
