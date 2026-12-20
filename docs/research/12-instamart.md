# Swiggy Instamart — evidence log

Session: 17 Dec 2026, ~16:00 UTC, Claude's built-in browser on Krishna's PC, signed out, desktop web (swiggy.com/instamart). Labels: [O] [S] [I] [P].

## 1. Location and access
- [O] **No gate on first load**: a default store's catalogue is shown (Bengaluru, judging by Kannada names and Nandini/Iyengar's products) with header "Add your location – To see items in your area".
- [O] Location modal: "Share location to find the closest Instamart store", area search, "Share location", "Login to see your saved addresses". Search opens a full-screen picker ("Device location is turned off – Turn on").
- [O] After choosing a place, a **Google map with a draggable pin** and "Confirm Location" (shows plus-code address "6VPJ+HM4 Bus Bay, … Perambalur 621212").
- [O] After confirming Perambalur, the web store showed **"Log in to continue shopping with a more personalised experience – Log in with phone number"**; search URLs rendered blank. Instamart's web store is effectively **login-walled once a location is set**. We did not sign in, so serviceability for Perambalur, search, PDP and cart could not be observed on web.

## 2. Homepage (default store, signed out)
- [O] Header: logo, location, search with rotating placeholder ("Diapers", "Nachos", "Power Bank", "Sweets", "Korean Noodles", "Snacks", "Ice Cream"), Sign in, My Cart.
- [O] Carousel of **brand banners labelled "Powered by <brand>"** (9 slides, "3/9" pager): "Snack Time Sorted – Explore store", "Stir, Sizzle, Serve – Shop now", "Radiance, Unlocked – Buy now", seasonal "Christmas? More Like Cake-Mas!", "Instaglow Sale up to 60% OFF".
- [O] Rails: **"Fresh Store"** (dairy, bread, eggs, batter, yogurt) and **"Farm to Door"** (vegetables/fruit), each with "See All". Card: image, "+" add button on image corner, name, pack, "% OFF", price, struck MRP.
- [O] **Regional names in titles** (Kannada for the Bengaluru store): "Cabbage (Yelekosu)", "Curry Leaves (Karibevu)", "Yelakki Banana (Baalehannu)", "Sweet Potato (Genasu)".
- [O] Footer: "For better experience, download the Instamart app now".

## 3–6. Search, PDP, cart
Not observable on web without login. See secondary sources below; treat Instamart's search/recs internals as **unknown** except what Swiggy has published.

## Secondary sources [S]
- Swiggy autocomplete: OpenSearch lexical + embedding candidate generation, learning-to-rank inside OpenSearch, real-time features (clicks, query context, popularity) from a feature store; replaced hand-tuned heuristics. InfoQ, May 2026: https://infoq.com/news/2026/05/swiggy-autocomplete-rt-ranking (covers Swiggy search suggestions; the article does not say it is Instamart-specific).
- Fees: Instamart waived customer charges above ₹299 in a campaign, then from Feb 2026 **reinstated handling charges on all orders** and tied surge waivers to its subscription. Financial Express via Magzter, 9 Feb 2026.
