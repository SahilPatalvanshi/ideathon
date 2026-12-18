# Research: Shop Setup, Catalog, Ahmedabad Data and New Theme

## 1. Where the five categories' details live

- **Decision**: The category table keeps `name`, `slug`, `icon` and gains `kind` (`product` / `service`) and `sort_order`. Examples, offer ideas and suggested row titles live in `backend/app/catalog/categories.py`, keyed by slug, and are added to `GET /api/categories`.
- **Rationale**: `kind` is needed in queries and labels; the rest is fixed copy that changes with code. One module serves both the API and the seed, so they cannot drift.
- **Alternatives**: All in JSONB columns (needs a migration for every wording change); all in the frontend (the seed and backend validation could not see it).

## 2. Detail rows storage

- **Decision**: An ordered JSONB list `[{ "title": "Size", "details": "7, 8, 9" }]` on the catalog item; up to 20 rows, validated by Pydantic.
- **Rationale**: Rows are always read and written with their item, never queried alone; offers already use JSONB for `details`. Order is the list order.
- **Alternatives**: A `catalog_item_rows` table (more joins and code for no query need).

## 3. Pricing

- **Decision**: `price_type` enum `fixed | from | on_request` plus `price NUMERIC(10,2)` (required unless `on_request`; `0` shows "Free").
- **Rationale**: Covers "₹1,999", "From ₹299" (services) and "Price on request" (bridal makeup) without free text.

## 4. Ahmedabad service area

- **Decision**: A bounding box lat 22.90–23.17, lng 72.45–72.72 in `app/catalog/service_area.py`, checked when a shop is created or moved.
- **Rationale**: Covers Gota/Chandkheda to Vatva/Narol and Bopal/Shela to Naroda/Vastral (AUDA area) simply. Adding a city later means adding a box.
- **Alternatives**: Reverse geocoding the city name on save (slow, network-dependent, fails offline).

## 5. Sending a shopkeeper without a shop to setup

- **Decision**: A client guard in the shopkeeper layout calls `GET /api/shopkeeper/shop`; on 404 it replaces the URL with `/shopkeeper/setup`. The setup page sends a shopkeeper who already has a shop to `/shopkeeper/shop`.
- **Rationale**: The proxy only knows the role from the JWT and must stay fast; adding shop state to the token would go stale. The server still refuses a second shop (409).

## 6. Map pin on the setup form

- **Decision**: A small MapLibre map (same OpenFreeMap style as Nearby) with a draggable marker, an address search using the existing places search (exposed to shopkeepers too), and "Use my location".
- **Rationale**: Reuses the installed library and geocoder; no new dependency.

## 7. Theme

- **Decision**: Tokens in `globals.css`. Light: background `#f6f6fb`, primary indigo `#431cc9` (white text 9.3:1), brand band gradient `#2d1287 → #431cc9`, accent pink `#d6145f` for text/buttons with white text (5.0:1), soft pink `#fde7f0`, foreground `#16112b`. Dark: background `#0f0b1f`, card `#1a1433`, primary `#a594ff` with dark text (7.4:1), accent `#ff5c9b`. Headings Poppins 600/700, body Inter. Category tiles each get a soft colour.
- **Rationale**: Matches the familiar local-savings look the user pointed to while keeping our own name and logo and AA contrast. Pure `#ef1c74` with white text is only about 4.1:1, so the darker `#d6145f` is used where text sits on pink.
- **Alternatives**: Keep Plus Jakarta Sans (the user asked for a full theme change).

## 8. Demo data generation

- **Decision**: Keep the hand-written demo shops that fit the new categories (with their reels and offers), rewrite the three that fit no new category (electronics → car care, gaming → fitness club, home store → family clothing) so every offer type keeps a live demo offer, and generate the rest from per-category templates (name parts, catalog item pools with price ranges and detail rows, offer ideas) with a fixed random seed over 40 neighbourhoods with real centre coordinates. Shopkeeper accounts `shopkeeper1…shopkeeperN`.
- **Rationale**: About 80 shops by hand is error-prone; a fixed seed keeps runs identical, so the seed stays idempotent.
- **Data honesty**: All shop names, owners, phones (98xxxxxxxx test range already used) and `.demo` handles are invented; owners use `example.com` emails.
