# Zepto — evidence log

Session: 17 Dec 2026, ~15:55–16:05 UTC, Claude's built-in browser on Krishna's PC, signed out, desktop web (zeptonow.com redirects to **zepto.com**). Sample location T. Nagar, Chennai. Labels: [O] [S] [I] [P].

## 1. Location
- [O] **No location gate**: the homepage shows categories, a "Paan Corner" banner and rails before an address is chosen; header says "Delivery in minutes*" and "Select Location".
- [O] Top **vertical tabs**: All, Cafe, Home, Toys, Fresh, Electronics, Mobiles, Beauty, Fashion. After choosing T. Nagar the **Cafe tab disappeared** (vertical availability depends on the store).
- [O] Location modal: "Search a new address" + "Use My Current Location – Enable". Place suggestions like Blinkit's.
- [O] Perambalur → header "Other - Perambalur, Tamil Nadu", body **"Sit Tight! We're Coming Soon!  Our team is working tirelessly to bring lightning fast delivery to your location"**. No lead form.
- [O] T. Nagar → header **"8 minutes"**, address normalised to "Ward 136 - Ward 136, Chennai" (an internal zone/ward name).

## 2. Homepage
- [O] Banner, "Shop by Category" grid (~22 tiles, See All), then **category-led product rails** each with "See All": Laundry Care, Cleaning Essentials, Rice (VKR Sivaji **Ponni** rice, "Daily Good Tamil Ponni Boiled Rice"), …
- [O] Floating chip bottom-right: "Everyday Low Prices – Only on Zepto".
- [O] Large SEO footer: "Trending Searches" (Categories / Products / Brands), "Popular Searches" incl. **Events: New Year, Makar Sankranti, Pongal, Republic Day…** (occasion collections), city list.
- [I] Rails are per-category "best sellers" for the store; occasion collections are curated landing pages.

## 3. Search
- [O] `/search` empty state (signed out): a **single-brand product grid (McCain frozen snacks)** before typing — reads as a paid/brand placement; no "Ad" label seen on web.
- [O] Typing opens an **autosuggest dropdown** (keyboard-navigable listbox, "Showing 11 suggestions") with a small icon per suggestion, plus "Show all results for …". Results only after Enter/click → `/search?query=…`.
- [O] "mi" → *Mi tv, Mi watch, Mi cable, Mi camera, Mi goreng, Mi headphones, Mi speaker, Mi charger, Milk, Mint leaves* (brand "Mi" dominates; electronics vertical feeds suggestions).
- [O] "choclate" → suggestions already corrected (*Chocolate, Dark chocolate, Bubbly chocolate…*) and a **promo card inside the suggestion list: "Zepto Cafe Store – Fresh food delivered in 10 minutes – Shop Now"**. Results page keeps the typed text ("Showing results for "choclate"") but returns chocolate bars, cheapest impulse packs (₹10–₹20) first.
- [O] "paal" → milk: **Arokya, Hatsun** (TN brands) first, then Heritage, Amul, Nandini.
- [O] "cold drink" → Coca-Cola, Pepsi, Sprite, Mountain Dew, Thums Up, Hell energy drink, Maaza.
- [O] "atta" → Aashirvaad 1 kg, 2 kg, Pillsbury, Aashirvaad Select… (variants appear as separate cards, sharing the same slug with different `pvid` UUIDs).
- [O] "xyzqwe" → "Could not find any products for "xyzqwe"". No request-a-product.

## 4. Product card
- [O] ADD button at top-right of image, price, struck MRP, **absolute discount "₹136 OFF"** (rupees, not %), title with **pipe-separated descriptors** ("McCain French Fries | Crispy & Ready to Cook"), pack size, attribute tags ("No Preservatives", "Spicy"), per-item "8 mins", occasional "select" ribbon.

## 5. Product detail page
- [O] URL `/pn/<slug>/pvid/<uuid>`. Breadcrumb Home › Atta, Rice, Oil & Dals › Atta › product. Image gallery (vertical thumbs).
- [O] **Rating "4.7 (164.9k)"**, "Net Qty: 1 kg", ₹69, MRP ₹77, "(incl. of all taxes)", "₹8 OFF", **"No return or replacement"**, "Fast Delivery".
- [O] "Highlights" attribute table: Brand, Product Type, Organic, Dietary Preference (Veg), Weight, Unit, Key Features, Ingredients, Allergen, FSSAI licence, **Nutrition**, Packaging, Storage, **Expiry Date (1 Mar 2027)**, Shelf life, seller name/address/licence, manufacturer, country of origin.
- [O] Rails: "More from Aashirvaad" (brand), then **"Best Selling in Grains, Flours & Pulses"** and **"Best Selling in Cooking Oils & Essentials"** as link tiles (Urad Dal, Toor Dal, Gingelly oil, Dosa & Idli batter…) – category cross-links.
- [O] Add to Cart → button becomes − 1 + stepper; header cart badge "1" + tooltip "You have 1 item in your cart."

## 6. Cart (drawer, `?cart=open`)
- [O] Sections: "Coupons & offers" (blurred, "Login to view coupons"), "Delivering in minutes · 1 item" with line stepper and struck MRP, **"Forgot something? Add More Items"**, "Bill Summary: Item Total ₹69" + note "Log in to see your exact total. Applicable charges and discounts will be calculated based on your delivery details.", sticky **"Login to Proceed"**.
- [I] Cart is held client-side while signed out and merged server-side at login; fees depend on address/store and user (membership, new-user).

## Unknowns
Signed-in rails, recent searches, fee amounts, checkout, payments, tracking.
