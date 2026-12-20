# Sampath Super Market delivery app: architecture

Product spec (what to build): https://claude.ai/artifact/7hieMxfK3o4ukNUWYU1iWu
This file says **how** it is built. If the two disagree, update the spec first, record the change in `docs/DECISIONS.md`, then change this file and the code.

---

## 1. System at a glance

```
 ┌───────────────────────────┐   ┌──────────────────────────┐
 │ apps/mobile (Expo, RN)    │   │ apps/admin (Vite React)  │
 │  customer screens         │   │  orders board, picker,   │
 │  rider screens (by role)  │   │  products, suppliers,    │
 └────────────┬──────────────┘   │  lists to price, reports │
              │ supabase-js      └────────────┬─────────────┘
              │ (via packages/api)            │
              ▼                               ▼
 ┌────────────────────────────────────────────────────────────┐
 │ Supabase (Mumbai)                                          │
 │  Postgres: tables + RLS + RPC functions (all business rules)│
 │  Auth: phone OTP (SMS hook -> MSG91), role claim in JWT    │
 │  Realtime: order changes -> admin board, customer status   │
 │  Storage: private bucket "lists" (list photos only)        │
 │  Edge Functions: sms-hook, notify, r2-sign, cleanup        │
 │  pg_cron: make slots, delete old list photos, keep-alive   │
 └───────────────┬───────────────────────┬────────────────────┘
                 │                       │
                 ▼                       ▼
     Cloudflare R2 (product photos)   Expo Push (FCM) / MSG91 SMS
     public via custom domain

 GitHub Actions: CI on every push; nightly pg_dump backup to a private repo.
```

**Rule of thumb:** phones and the admin panel only *display* and *ask*. Every price, fee, slot, stock change and status change is decided in Postgres (RPC functions + RLS). That is what keeps a cheap Android phone or a tampered request from creating wrong orders.

---

## 2. Tech stack

Pin exact versions in `package.json` when you scaffold, and record them in `docs/DECISIONS.md` (D-001). Use the latest stable Expo SDK at the time you start.

| Layer | Choice |
|---|---|
| Repo | pnpm workspaces + Turborepo, TypeScript strict everywhere |
| Mobile (customer + rider) | Expo (React Native), Expo Router, EAS Build + EAS Update |
| Mobile UI | NativeWind (Tailwind classes, shared tokens with admin), Reanimated + Gesture Handler (animations at 60 fps on the UI thread), @gorhom/bottom-sheet, FlashList, expo-image, expo-haptics, Lottie for success/empty states, react-native-svg for icons |
| Mobile libs | TanStack Query (server data, offline persist), Zustand (cart), i18next (ta/en), expo-image (disk cache), expo-image-manipulator (compress), expo-location + react-native-maps, expo-notifications, expo-camera (scan in rider/picker if needed) |
| Admin | Vite + React + TanStack Router + TanStack Query, Tailwind + shadcn/ui, react-hook-form + zod, Cloudflare Pages, installable PWA |
| Backend | Supabase: Postgres 15+, RLS, RPC (plpgsql), Auth, Realtime, Storage, Edge Functions (Deno), pg_cron, pg_net, pg_trgm |
| Product images | Cloudflare R2 bucket, public custom domain (e.g. img.yourdomain.in), uploads via signed PUT URL from Edge Function |
| SMS OTP | MSG91 (or similar) through Supabase Auth "Send SMS" hook; DLT template registered |
| Push | Expo Push Service (FCM underneath) |
| Errors / analytics | Sentry (mobile + admin), PostHog or Firebase Analytics |
| Tests | Vitest (packages), pgTAP (`supabase test db`) for RLS + RPC, Maestro for 3 mobile happy paths |
| CI / backup | GitHub Actions |

---

## 3. Repository layout

```
sampath/
├─ CLAUDE.md                     # rules for Claude Code (read every session)
├─ docs/
│  ├─ ARCHITECTURE.md            # this file
│  ├─ ROADMAP.md                 # milestones + task checkboxes = progress
│  ├─ DECISIONS.md               # every change of plan, dated
│  ├─ SESSION_LOG.md             # 3-5 lines per coding session
│  ├─ WORKFLOW.md                # how to work day to day
│  ├─ OPEN_QUESTIONS.md          # what is not decided yet (ask, don't assume)
│  └─ research/                  # quick-commerce research + tested SQL/TS to copy from
├─ apps/
│  ├─ mobile/
│  │  ├─ CLAUDE.md               # mobile-specific rules
│  │  ├─ app/                    # Expo Router
│  │  │  ├─ (auth)/              # language, phone, otp, name
│  │  │  ├─ (customer)/          # tabs: home, search, cart, orders, account
│  │  │  │  ├─ product/[id].tsx
│  │  │  │  ├─ list/new.tsx      # photo of your list
│  │  │  │  ├─ checkout.tsx
│  │  │  │  └─ order/[id].tsx
│  │  │  └─ (rider)/             # run, stop/[id], summary
│  │  ├─ src/components/ ui/ features/
│  │  ├─ src/stores/cart.ts
│  │  └─ app.config.ts, eas.json
│  └─ admin/
│     ├─ CLAUDE.md
│     └─ src/routes/
│        ├─ board.tsx            # today board (realtime)
│        ├─ orders.$id.tsx
│        ├─ orders.new.tsx       # phone order
│        ├─ lists.tsx            # lists to price
│        ├─ pick.$slot.tsx       # picker mode
│        ├─ products/ suppliers/ slots/ zones/ customers/ riders/ reports/ banners/
├─ packages/
│  ├─ shared/                    # NO network code
│  │  ├─ src/db.types.ts         # generated: supabase gen types
│  │  ├─ src/schemas.ts          # zod input schemas
│  │  ├─ src/order-status.ts     # status list + allowed transitions
│  │  ├─ src/money.ts, slots.ts  # display helpers, preview calcs
│  │  └─ src/i18n/ta.json, en.json
│  └─ api/                       # thin typed wrappers over supabase-js
│     └─ src/catalogue.ts, orders.ts, lists.ts, admin.ts, rider.ts
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/                # 0001_init.sql ... never edit after applied
│  ├─ functions/
│  │  ├─ sms-hook/  notify/  r2-sign/  cleanup-lists/  _shared/
│  ├─ seed.sql                   # zones, categories, 30 demo products, users per role
│  └─ tests/                     # pgTAP: rls_*.sql, rpc_*.sql
└─ .github/workflows/ ci.yml, backup.yml
```

---

## 4. Environments

| Env | Where | Used for |
|---|---|---|
| local | `supabase start` (Docker) + Expo dev build + `pnpm dev` admin | all coding |
| staging | Supabase free project #1, admin preview on Cloudflare Pages branch, EAS channel `preview` | testing on real phones |
| production | Supabase free project #2, admin on Cloudflare Pages main, EAS channel `production` | real customers |

Secrets live in `.env.local` (git-ignored), Supabase function secrets, EAS secrets and GitHub Actions secrets. Never commit keys. Only the Supabase **anon** key goes into apps; the **service role** key is used only inside Edge Functions and GitHub Actions.

---

## 5. Data model (summary)

Full SQL lives in `supabase/migrations`. Tables:

`zones, categories, products, variants, product_images, suppliers, product_suppliers, stock_moves, profiles, device_tokens, addresses, slots, orders, order_items, order_events, list_photos, saved_lists, kits, banners, cash_settlements`

Key ideas:
- **products → variants**: Harpic is one product; 200 ml / 500 ml / 1 L are variants with their own barcode, price, MRP, stock, available.
- **orders.kind**: `items` (cart), `list` (photo of list), `phone` (staff entered).
- **order_events** is append-only: every status change with who, when, why.
- **stock_moves** is append-only: `in` (with supplier), `pick` (with order), `count` (correction). `variants.stock` is updated by trigger from it.
- Money is `numeric(10,2)` in rupees. Times are `timestamptz`; slot rules use `Asia/Kolkata`.

---

## 6. Business rules live in RPC functions

All `security definer`, all check `auth.uid()` and role, all write `order_events`.

| Function | Caller | Does |
|---|---|---|
| `place_order(address_id, items jsonb, missing_rule, pay_mode, preferred_slot?)` | customer, staff | reprices from `variants`, checks availability and max_qty, zone minimum and fee, picks slot (1 PM cutoff, IST), locks slot row, increments `booked`, inserts order + items + event |
| `submit_list_order(address_id, note, missing_rule, pay_mode, trust_limit?)` | customer | creates `kind='list'` order in `list_received`; 11 AM cutoff |
| `price_list_order(order_id, items jsonb, questions?)` | staff | fills items, sets `priced`; auto-approves if total ≤ trust_limit |
| `approve_list_order(order_id, items jsonb)` | customer | final edit, then `placed` with slot |
| `set_order_status(order_id, to_status, reason?)` | staff, rider | checks allowed transition + role from `order-status` table |
| `record_pick(order_id, lines jsonb)` | picker | picked qty, missing, swap; writes `stock_moves` |
| `bill_order(order_id)` | billing | final total, bill number (`SD-000123`), status `billed` |
| `record_payment(order_id, upi, cash)` | rider | sets paid amounts, `delivered` |
| `settle_cash(rider_id, day, received)` | owner | compares with expected |
| `mark_supplier_delayed(supplier_id, delayed bool)` | owner | flips `available` for that supplier's variants |
| `stock_in(supplier_id, lines jsonb)` | staff | `stock_moves` in, re-enables available |

Allowed status transitions (same table in `packages/shared/src/order-status.ts` and SQL):

```
list_received -> priced -> placed            (list orders)
placed -> picking -> packed -> billed -> out -> delivered
placed|picking|packed|billed -> cancelled    (staff; customer only from placed)
out -> returned -> placed (next slot) | cancelled
```

---

## 7. Security (RLS)

- Role comes from `profiles.role` and is copied into the JWT by a **custom access token hook** as `user_role`. RLS reads `auth.jwt()->>'user_role'`.
- customer: own `profiles`, `addresses`, `orders`, `order_items`, `list_photos`, `saved_lists`; read-only catalogue (`in_delivery = true`).
- rider: read orders where `rider_id = auth.uid()`; write only through `record_payment` / `set_order_status`.
- picker / billing: read all orders of today and tomorrow; write through RPCs.
- owner: everything, and only owner changes prices, zones, roles, suppliers.
- Direct `insert/update` on `orders`, `order_items`, `stock_moves`, `slots` is **denied** to all app roles; only RPCs write them.
- Storage bucket `lists`: path `{user_id}/{order_id}/{n}.jpg`; owner can insert/read own folder; staff can read all.
- Every RLS rule has a pgTAP test.

---

## 8. Main flows

**Cart order:** app builds cart (variant ids + qty) → `place_order` → order `placed` → realtime insert on admin board (sound) → picker `picking` → `record_pick` → `packed` → `bill_order` prints bill → owner assigns rider → rider `out` → `record_payment` → `delivered` → push "delivered, rate".

**List order:** app compresses photos (≈1280 px, JPEG 0.6) → uploads to `lists/{uid}/{order}` → `submit_list_order` → admin "Lists to price" → `price_list_order` → push → customer edits/approves → `approve_list_order` → normal flow.

**Product photo:** admin picks image → browser resizes (thumb 300 px ≈15 KB, detail 800 px ≈60 KB, WebP) → asks `r2-sign` for signed PUT URLs → uploads straight to R2 → saves URLs in `product_images`.

**Notifications:** trigger on `order_events` insert → `pg_net` POST to `notify` Edge Function → Expo Push to the customer's / rider's `device_tokens`; admin board gets realtime, not push.

**Scheduled (pg_cron, IST):** 00:05 create slots for next 7 days; 03:00 delete list photos past `delete_after`; daily keep-alive query. GitHub Actions 02:30 IST: `pg_dump` production to a private backup repo, keep 30.

---

## 9. Offline and slow networks

- Mobile uses TanStack Query persistence, so the catalogue and last orders open without network.
- Rider actions (`record_payment`, `set_order_status`) go into a persisted mutation queue and replay when online; the server rejects duplicates by checking current status.
- Images through expo-image with disk cache.

---

## 10. Release

- EAS profiles: `development` (dev client), `preview` (staging, internal APK), `production` (Play).
- JS-only fixes: `eas update --channel production`. Native changes (new library, permissions): new build + Play review.
- Version: `app.config.ts` version `1.MINOR.PATCH`; tag git `mobile-v1.2.0`, `admin-2026-12-30`.
- Play Console: closed testing track with 12+ testers for 14 days, then production.
