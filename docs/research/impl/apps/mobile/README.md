# apps/mobile: discovery screens (Expo Router)

Drop-in screens for the kit's `apps/mobile` once the repo exists (roadmap M0). They are written against the
kit's stack: Expo Router, NativeWind, FlashList, TanStack Query, Zustand, i18next.

Status, honestly: **these files have not been compiled or run**, because there is no Expo project yet.
The logic they call has been: `@sampath/api` and `@sampath/shared` pass 22 Vitest tests against the real
SQL, and the same flows run in the browser demo (`apps/demo-web`).

| File | Screen | RPCs |
|---|---|---|
| `app/(tabs)/index.tsx` | Home, server-driven sections | `home_feed` |
| `app/search.tsx` | Search with suggestions, "showing results for", ask the shop | `search_suggest`, `search_products`, `request_product` |
| `app/product/[id].tsx` | Product page, sizes, similar, bought together | `product_detail`, `similar_products`, `bought_together`, `log_event` |
| `app/(tabs)/cart.tsx` | Cart with free-delivery bar, fillers, nudges, bill | `cart_quote`, `free_delivery_fillers`, `cart_suggestions` |
| `src/lib/api.ts` | Supabase client + typed discovery API | |
| `src/lib/cart-store.ts` | Zustand cart persisted on the phone (ids and quantities only) | |
| `src/components/ProductCard.tsx` | Card with ADD / stepper | |

i18next setup: load the same strings the tests use, so keys match:
`i18n.init({ lng: 'ta', fallbackLng: 'en', resources: { ta: { translation: strings.ta }, en: { translation: strings.en } } })`
with `strings` from `@sampath/shared`.
