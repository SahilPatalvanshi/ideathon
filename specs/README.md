# Specs and roadmap

Features are built with [GitHub Spec Kit](https://github.com/github/spec-kit). Each feature has a
folder here with `spec.md` (what and why), `plan.md` (how) and `tasks.md` (steps). The rules every
feature follows are in the [constitution](../.specify/memory/constitution.md), and the product idea
is in [`docs/idea.md`](../docs/idea.md).

## Features

| # | Feature | Idea section | Status |
|---|---|---|---|
| [001](001-auth-role-access/spec.md) | Login, logout, signup and role-based access (admin, merchant, customer); admin user management; role dashboards; full MVP database | Sign up / Login pages, Insights, Customer home and profile | ✅ Done |
| [002](002-offer-types/spec.md) | Offer types: 16 kinds of offer (Buy X Get Y, 3 for ₹999, couple ₹999, vouchers, Instagram coupons, custom…), merchant add/edit/delete with live preview, customer filter by type, 13 demo Ahmedabad shops | 1. Offers, 2. Offers | ✅ Done |
| [003](003-offer-view-insights/spec.md) | Offer view insights: customers open offers (details, map); admin sees views, people and full viewer details; merchants see views and viewers' names and areas | Insights | ✅ Done |
| [004](004-nearby-shops-map/spec.md) | Nearby shops map (OpenStreetMap): customer location, shop pins by real distance, category / distance / discount filters, shop preview card; customer shop page with live offers, reels, save and a free Open in Google Maps link | Customer shop page, 2. Location | ✅ Done |
| [005](005-shop-catalog-theme/spec.md) | Shop setup after signup (five categories, pin on the map, Ahmedabad only for now), catalog of products or services with prices and detail rows, demo data across Ahmedabad, new theme | 1. Shop profile | ✅ Done |
| [006](006-reels/spec.md) | Reels (includes the customer feed): merchant upload (≤ 90 s, ≤ 50 MB, compressed with bundled ffmpeg on our own server), one live offer + up to 5 products, edit/delete, comment replies; customer full-screen swipe feed (nearby first), like, save, share, comments, report; admin Reports queue (hide / restore / dismiss); 34 generated demo reels | 1. Reels, 2. Reels section | ✅ Done |
| [007](007-installable-pwa/spec.md) | Installable app (PWA): manifest and brand icons, Install app button (Android / desktop prompt, iOS Add to Home Screen steps), service worker with a branded offline page and offline banner; no personal data or offers cached | — | 🟡 Built, phone install check left |
| [008](008-multilingual-tags/spec.md) | Multilingual search tags: Generate tags button (our fine-tuned `shop-tags-v2` model in local Ollama) makes editable tags in English, Hindi, Gujarati, Hinglish and Gujlish; typo-tolerant search (PostgreSQL pg_trgm) for customers (nearby products and services) and for merchants (own catalog) | 2. Search bar | ✅ Done |
| [009](009-aaspass-redesign/spec.md) | AasPass redesign: reference landing page with live numbers, new palette and fonts, responsive on every screen, collapsible sidebar, no demo box on login, one demo password `Test@1234`, city at signup, day/night maps, My shop details view, full-page add-product form with preview | — | ✅ Done |
| [010](010-audience-insights/spec.md) | Customer profile details (gender, date of birth, interests, language, photo) and charts on merchant and admin insights (gender, age group, area) | Insights, Customer profile | ✅ Done |
| [011](011-city-map-saved/spec.md) | Full-screen map with area, category, distance and **In the city** filters on top; side panel with the shops on the map and Saved (shops, products, reels); save products; Saved page with Open in maps | 2. Location, 2. Save button | 🟡 Built; demo product photos paused (next steps in tasks.md, T009) |
| [012](012-header-search-product/spec.md) | Search next to the logo on every customer page (website and app), product page with a Shop section that opens the shop's details | 2. Search bar | 🟡 Built and tested by hand; tsc, lint and build left (T011) |
| [013](013-search-offers-filters/spec.md) | Search finds live offers as well as products and services; tabs and filters (distance, category, price, kind of offer, discount, sort) on the website and in the app | 2. Search bar | ✅ Done |
| [014](014-ai-chat-assistant/spec.md) | AI chat assistant for customers (website and app): finds products, offers, shops and reels with tool calling, saves for the customer, keeps old chats; Groq first, Gemini as backup | — | ✅ Done |
| [015](015-shop-ratings/spec.md) | Shop ratings: customers give 1 to 5 stars with a message; merchants see the average and every review of their shop, read-only (website and app) | — | ✅ Done |
| 016 | Shop profile: merchant creates and edits shop details (logo and cover images) | 1. Shop profile | Next |
| 017 | Search by shop name and area; browse by category | 2. Search bar, Categories | Planned |
| 018 | Compare offers side by side (discount, end date, shop, distance) | 2. Compare offers | Planned |
| 019 | Saved page: shops, reels and offers | 2. Save button | Planned |
| [020](020-forest-salon-search/spec.md) | Forest Salon's Hair colours is found by salon, haircut and related words (search tags for this one item) | 2. Search bar | ✅ Done |

Not in the MVP (from the idea): chat with shops, online orders and payments, AI
recommendations, product catalogue with stock.

## Starting the next feature

In Claude Code:

```text
/speckit-specify Shop profile: a merchant creates and edits their shop (name, details, category, address, phone, Instagram, Google Maps link)
/speckit-plan
/speckit-tasks
/speckit-implement
```
