# REA assessment for the quick-commerce investigation

Date: 17 Dec 2026 · Source: github.com/morluto/rea (cloned at HEAD, read README, DISCLAIMER, docs/reference/supported-targets.md, docs/guides/web/*, docs/guides/android/*)

## What REA is
REA ("Reverse Engineer Anything") is an MCP server + CLI (`npx rea-agents`) that connects a coding agent to local analysis tools: Hopper/Ghidra/IDA for native binaries, JADX for Android APKs, a JavaScript/Electron analyser, a Chrome DevTools Protocol (CDP) website observer, HAR/SAZ network-capture readers, ADB device tools, and many static file-format readers. Every result is returned as "Evidence" with stated limitations. Requires Node 22.23.4+/24.22.1+/26.12.1+, and for web work a Chrome-family browser that exposes a CDP port.

## Capabilities that are relevant here
| REA capability | Tool | Usable for Blinkit / Zepto / Instamart? |
|---|---|---|
| Website observation over CDP (DOM, accessibility tree, scripts, resources, network metadata, console) | `inspect_web_page`, `observe_web_session`, `compare_web_captures` | **Yes, technically.** All three have public web storefronts. This is the same information a user sees in DevTools. |
| Static analysis of loaded JS bundles (chunk graph, route and endpoint candidates, vendor fingerprints, source maps if published) | `export_web_scripts`, `analyze_web_bundle` | **Partly.** Useful to identify the framework (e.g. React/Next.js) and route names. Endpoint candidates are hints only; we will not call private APIs. |
| HAR network capture reading | HAR 1.2 / SAZ readers | **Yes**, if you save a HAR from your own normal browsing session. Payload shapes become observable evidence. |
| Android APK decompile (JADX) | `inspect_android_package` | **Not recommended.** All three apps' terms of use prohibit decompiling/reverse engineering; REA's own DISCLAIMER says compliance with ToS is the user's responsibility. Manifest-level facts (permissions, SDKs) are low value for UX research anyway. |
| ADB device analysis | adb tools | Possible on your own phone (screenshots, logs). Same ToS caution for dumping app internals. |
| Native/.NET/firmware/game tooling | Hopper, Ghidra, IDA... | Not relevant. |

## What REA cannot do here
- It cannot see any private backend: search ranking, recommendation models, inventory/pricing services, databases. These stay **inferred**.
- It does not bypass sign-in, certificate pinning, bot protection or rate limits, and its disclaimer forbids that use. Logged-in-only screens (order history, reorder, personalised rails) need a real account used normally.
- Websites geo-gate the catalogue: without a serviceable location (Blinkit/Zepto/Instamart mostly serve metro and tier-2 cities, not Perambalur villages) many pages show "not serviceable". Observation needs a serviceable sample location (e.g. a Chennai or Bengaluru pincode).
- Web storefronts are a subset of the Android apps. App-only features (some reorder rails, in-app notifications, sponsored placements) can only be observed by using the app on a phone and taking screenshots.

## Environment facts
- This cloud container has no Chrome with a CDP port, and REA is not installed. Installing needs your approval (Node package `rea-agents`, plus a CDP-enabled Chrome).
- The research can proceed without REA: Claude has a real browser (built-in browser on your computer, and a cloud browser) that can read page text, DOM and network request lists. That covers most of what REA's web observer would capture for this purpose.

## Recommendation
Proceed with direct browser observation (labelled **observed**), public articles/engineering blogs and app-store listings (labelled **observed – secondary source**), and clearly marked **inferred** / **proposed** sections. Install REA later only if we want a structured bundle analysis of one storefront's JavaScript, which adds framework/route facts but little to the shopping-experience design.

## Update, 17 Dec 2026: REA was run (see 13-rea-capture.md)
With your approval REA ran on your PC on a portable Node 24 (rea-agents 7.2.0 refuses Node 25). `doctor` passed for
the website tools. It confirmed what this page predicted: useful for endpoint paths, response field names and
framework facts; blind to anything private and to data delivered with the page; and every site stopped it at a
sign-in or rate limit, where we stopped too. Its main design takeaway (server-driven layouts keyed by location)
matches what Sampath already does.
