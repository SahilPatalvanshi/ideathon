# Feature Specification: Nearby shops map and shop profile

**Feature Branch**: `004-nearby-shops-map`

**Created**: 2026-12-17

**Status**: Implemented

**Input**: User description: "Interactive Nearby Shops Map with Shop Profile & Offers. Show the
customer's location and every registered shop on an in-app OpenStreetMap map; filter by category,
distance and offer; tap a shop to see a preview card (logo, name, category, distance, address,
active offers, best offer, discount, expiry, View Shop Profile); the shop profile shows cover, logo,
details, phone, Instagram, Open in Google Maps, Save, all active offers and the shop's reels. The
in-app map is the main map; Google Maps is only a free link for directions."

Covers roadmap items **Shop page for customers** and **Location** from
[`specs/README.md`](../README.md).

## Context

Customers want to know *which shop near me* has *what offer today*. Today they see offers in a list
with no sense of distance, and there is no page for a shop. This feature adds a map-first
**Nearby** page and a **Shop profile** page for customers. The map is our own (free, no API key);
Google Maps is used only as an outside link for turn-by-turn directions.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See nearby shops on a map (Priority: P1)

A customer opens **Nearby**. The app asks for their location. Once allowed, the map centres on
them with a blue "you are here" dot, a circle shows the search radius (5 km by default), and every
registered shop inside it appears as a pin. Pins of shops with a live offer stand out and show the
best discount.

**Why this priority**: It is the heart of the feature: shops, placed by real distance.

**Independent Test**: As `customer1`, allow location near Satellite, Ahmedabad; shops within 5 km
appear as pins and the list count matches the pins.

**Acceptance Scenarios**:

1. **Given** location is allowed, **Then** the map shows a blue marker at the customer's position and pins for all registered shops within the radius.
2. **Given** a shop with no live offers inside the radius, **Then** it still appears (as a plain pin).
3. **Given** a shop without saved coordinates, **Then** it does not appear on the map (it cannot be placed), but its profile still opens from other pages.
4. **Given** location is denied or unavailable, **Then** a clear message explains it, the map shows all registered shops with coordinates, distances are hidden, and a "Try again" button asks again.
5. **Given** the shops cannot be loaded, **Then** an error message with "Try again" appears; the map itself stays usable.
6. **Given** no shop matches, **Then** an empty state suggests widening the distance or clearing filters.

---

### User Story 2 - Filter the map (Priority: P1)

Above the map the customer picks a **category** (All, plus every category in the database),
a **distance** (500 m, 1 km, 3 km, 5 km, 10 km) and an **offer filter** (All shops, Shops with
active offers, 10%+ off, 20%+ off, 50%+ off). Filters combine.

**Why this priority**: Without filters a busy area is just noise.

**Independent Test**: Pick Shoes + 5 km + 20% or more; only shoe shops within 5 km that have a
live offer worth at least 20% off remain.

**Acceptance Scenarios**:

1. **Given** Shoes + 5 km + 20%+, **Then** only shops in Shoes, within 5 km, with a live offer of at least 20% off are shown.
2. **Given** "Shops with active offers", **Then** shops with no live offer disappear; shops whose only offers are scheduled or ended disappear too.
3. **Given** a filter change, **Then** results update in place without a page reload, and the radius circle redraws.
4. **Given** any filters set, **Then** a single "Clear" action resets them to All / 5 km / All shops.

---

### User Story 3 - Preview a shop from its pin (Priority: P1)

Tapping a pin opens a preview card (a bottom card on phones, a floating card on larger screens):
shop logo (or a category icon), name, category, distance, address, number of active offers, the
best active offer with its discount and end date, and a **View shop profile** button.

**Independent Test**: Tap StepUp Footwear's pin; the card shows its live offer count and its
best offer; "View shop profile" opens `/customer/shops/<that shop's id>`.

**Acceptance Scenarios**:

1. **Given** a pin, **When** tapped, **Then** the preview opens smoothly and the map pans to the shop.
2. **Given** a shop with live offers, **Then** the card shows the count and the best offer (highest discount; on a tie, the one ending soonest) with its discount and end date.
3. **Given** a shop with no live offers, **Then** the card says "No live offers right now" and still offers the profile button.
4. **Given** the preview, **When** "View shop profile" is pressed, **Then** that exact shop's profile opens.
5. **Given** the preview is open, **When** the customer closes it or taps the map, **Then** it closes.

---

### User Story 4 - Shop profile (Priority: P1)

The profile shows cover image, logo, name, description, category, full address, distance (when
location is known), opening hours, phone (tap to call), Instagram (opens the profile), **Open in
Google Maps** (directions) and **Save shop**. Below: all **live offers** as cards (image, title,
discount, description, start and end date, "Active" badge), then the shop's **reels**.

**Independent Test**: Open StepUp Footwear's profile; only offers running today appear; "Open in
Google Maps" opens directions in a new tab; Save toggles and survives a refresh.

**Acceptance Scenarios**:

1. **Given** a shop profile, **Then** only offers with start date ≤ today ≤ end date appear; an offer that ended yesterday is gone without anyone deleting it.
2. **Given** "Open in Google Maps", **Then** Google Maps opens in a new tab with the shop as the destination.
3. **Given** "Save shop", **When** pressed, **Then** the shop is saved for this customer; pressing again un-saves it; the state survives a reload.
4. **Given** a shop id that does not exist, **Then** a "Shop not found" state with a link back to Nearby appears.
5. **Given** no live offers or no reels, **Then** each section shows a friendly empty state.

---

### User Story 5 - Watch a shop's reels (Priority: P2)

On the profile, reels show as thumbnails. A reel linked to a **live** offer shows the offer badge.
Tapping a reel opens a player.

**Acceptance Scenarios**:

1. **Given** a reel whose offer is live, **Then** its thumbnail shows the offer badge.
2. **Given** a reel whose offer has ended, **Then** no badge and no offer details appear.
3. **Given** a reel, **When** tapped, **Then** a player opens and plays it; if the video file is missing, a "Video not available yet" message appears instead of a broken player.

---

### User Story 6 - See and change my area (Priority: P1)

*Added after review:* "Show the current location's area, like 'your current area is this', and let
the customer change it."

Above the filters a bar shows **Your area** with its name (e.g., "Ramdev nagar, Ahmedabad") and
whether it is the current location or chosen by the customer. **Change** opens a dialog with
"Use my current location" and a search box for an area, landmark or city. Picking a place moves the
map, the radius and all distances there.

**Independent Test**: With location allowed near Satellite, the bar shows the area's name; Change →
search "Vastrapur" → pick it; the nearest shop is now the one in Vastrapur, and the choice stays
after visiting another page and coming back.

**Acceptance Scenarios**:

1. **Given** location is allowed, **Then** the bar shows the area name of the current position, marked "Current location".
2. **Given** the customer searches and picks a place, **Then** the bar shows it marked "Chosen by you", and shops, radius and distances are measured from it.
3. **Given** a chosen area, **When** the customer leaves the page and comes back (same tab), **Then** the chosen area is still used; the shop page shows distance from it.
4. **Given** "Use my current location", **Then** the chosen area is forgotten and the browser position is asked for again.
5. **Given** location is blocked, **Then** the banner suggests picking an area with Change.
6. **Given** the place service is unreachable, **Then** the bar falls back to "Your current location" and search shows an error message; the map keeps working.

### Edge Cases

- Location permission denied, unavailable or timed out → map of all shops, distances hidden, no radius filter, retry button.
- The customer moves far away (e.g., another city) → empty state at small radii; distance chips still work.
- Two shops at (almost) the same spot → pins may overlap; the shop list next to the map (below it on phones) reaches every shop, so none is unreachable.
- Very large discount values from "up to" offers count as their maximum value.
- Offers with no percentage (free gift, lucky draw…) count as live offers but have no discount; they never match "10%+".
- Shop deleted between the map and the profile → "Shop not found".
- Session expired → the usual login redirect.
- Reduced motion → map pans without animation.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Customers MUST have a **Nearby** page with an interactive OpenStreetMap map occupying most of the screen, reachable from the customer navigation.
- **FR-001a**: Next to the map (below it on phones) a compact list MUST show the same shops, nearest first, so every shop is reachable without the map (keyboard and screen-reader users, overlapping pins).
- **FR-002**: The page MUST ask for the browser location; when granted, show a blue marker at it and an outline of the search radius.
- **FR-003**: The map MUST show every registered shop (a shop row owned by an active shopkeeper account) that has coordinates in the database and matches the filters. No shop data is hardcoded in the frontend.
- **FR-004**: Distances MUST be the great-circle distance between the customer and the shop's stored coordinates (haversine), never screen or pixel distance. Shown as metres under 1 km, else km with one decimal.
- **FR-005**: Filters: category (All + every category in the database), distance (500 m, 1, 3, 5, 10 km; default 5 km), offer (All, With active offers, ≥10%, ≥20%, ≥50%). All filters MUST apply together on the server.
- **FR-006**: An offer is **live** only when start date ≤ today ≤ end date, computed when the request is made. Only live offers count anywhere in this feature.
- **FR-007**: The **discount %** of an offer is derived from its type: percentage → its percent; up-to → its maximum; festival → its percent; special price and combo with a usual price → the saving as a percentage, rounded down; buy X get Y → get ÷ (buy + get), rounded down; next-visit voucher → its percent. Other types have no discount %.
- **FR-008**: A shop's **best offer** is its live offer with the highest discount %; ties and offers without a discount are ordered by soonest end date.
- **FR-009**: Tapping a pin MUST open a preview with logo, name, category, distance, address, live offer count, best offer (title, discount, end date) and a "View shop profile" button.
- **FR-009a**: Every pin MUST carry its shop's category icon. A shop without a live offer MUST show what it sells instead, in the list and the preview: number of visible products or services and the lowest price ("24 products · From ₹199"), plus up to three product photos in the preview when it has them; "No products listed yet" when it lists nothing. Pins with a live offer stay coloured.
- **FR-010**: The shop profile MUST show cover, logo, name, description, category, address, distance (when known), opening hours, phone, Instagram, "Open in Google Maps", "Save shop", all live offers and all reels.
- **FR-011**: "Open in Google Maps" MUST use the shop's own Google Maps link if set, otherwise a free Google Maps directions link built from the shop's coordinates (no API key). If neither exists, the button is hidden.
- **FR-012**: Save shop MUST be stored per customer, toggleable, and reflected in the customer's saved count.
- **FR-013**: Reels with a live offer MUST show the offer badge; reels whose offer is not live MUST NOT expose the offer.
- **FR-014**: Shopkeepers MAY add a logo, cover image and offer images; when missing, the UI MUST show a tasteful fallback (category icon, gradient).
- **FR-015**: All endpoints of this feature are for the **customer** role and checked on the server.
- **FR-016**: Loading, empty and error states MUST exist for the map results, the preview and every profile section.
- **FR-017**: The Nearby page MUST show the name of the area searched from (area and city) and let the customer change it by searching for a place or going back to their current location. Place names come from OpenStreetMap's free service through our server, which caches answers and sends at most one request per second (the service's usage policy); coordinates sent for naming are rounded to about 100 m.
- **FR-018**: Leaving the Nearby page and coming back MUST show a working map (no crash, no blank map).
- **FR-019**: The map MUST be a light street map with readable area and road names, and MUST move smoothly to a newly chosen area (jump instead when the device asks for reduced motion).

### Key Entities

- **Shop** (existing): gains optional `logo_url` and `cover_url`. Coordinates already exist.
- **Offer** (existing): gains optional `image_url`. Discount % is derived, not stored.
- **Reel** (existing): unchanged.
- **Save** (existing): a customer saving a shop; already modelled.

## Success Criteria *(mandatory)*

- **SC-001**: A customer who allows location sees nearby shop pins within 3 seconds of opening the page on a normal connection.
- **SC-002**: Changing any filter updates the map within 1 second, without a full page reload.
- **SC-003**: 100% of offers shown in this feature are live on the day they are shown.
- **SC-004**: A customer goes from opening Nearby to a shop's directions in Google Maps in 3 taps or fewer (pin → View shop profile → Open in Google Maps).
- **SC-005**: Every pin opens the profile of the same shop (0 mismatches in tests).
- **SC-006**: With location denied, the customer still sees shops and gets a clear explanation (no blank page).

## Assumptions

- The in-app map uses OpenStreetMap tiles; attribution is shown as required. No paid map APIs.
- Only customers use the Nearby and Shop profile pages in this feature (admins and shopkeepers have their own areas). The constitution puts customer APIs under `/api/customer/*`, so the requested `/api/shops/...` endpoints live at `/api/customer/shops/...`.
- Logo, cover and offer images are URLs for now; the upload form arrives with the shop profile editor (roadmap 012). The demo seed leaves them empty so the fallbacks show.
- Demo reels point at placeholder video paths; the player shows "Video not available yet" for them.
- A shop whose owner account is deactivated is not "registered" for customers and is hidden.
- Distance filter maximum is 10 km; the server accepts up to 50 km for future use.
