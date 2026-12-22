# Feature Specification: Full-screen city map, saved panel and product photos

**Feature Branch**: `017-city-map-saved` | **Created**: 2026-12-21 | **Status**: Draft

**Input** (phase 3 of 3): "Add another distance filter, *in the city*, e.g. Ahmedabad with the Ahmedabad
map. The customer map should fill the screen with the current area and category filters on top, and a
side Saved section with saved reels, products and shops. Customers get an Open in maps option. Add
copyright-free photos for the products."

## User Scenarios & Testing

### US1 - Full-screen map with filters on top (P1)
The Nearby page is a full-screen map. Floating over its top edge: the current area (tap to change or
use my location), category chips, distance (500 m … 10 km, or **In the city: Ahmedabad**) and offers.
A side panel (right on desktop, bottom sheet on phones) lists the shops on the map, nearest first. On a computer it can be closed to see more of the map and opened again.

**Acceptance**: 1) Choosing *In the city* shows every shop inside the customer's city and fits the map
to the city, with no radius circle; distances still show when the location is known. 2) A city with
no shops yet says "No shops on AasPass in {city} yet". 3) Filters stay usable at 360 px.

### US2 - Saved panel and page (P1)
The side panel has a **Saved** tab with the customer's saved shops, products and reels; a full
**Saved** page (`/customer/saved`) shows the same plus saved offers. Every shop and product has
**Open in maps** (directions in Google Maps, free link, no key) and can be unsaved in place.

**Acceptance**: 1) Saving a product on a shop page or in search makes it appear under Saved. 2) Unsave
removes it at once. 3) Empty tabs explain how to save.

### US3 - Save products (P1)
Customers can save a product or service (heart on its card). Saved state shows on shop pages and
search results.

### US4 - Product photos (P2)
Demo catalog items show real product photos from free-licence sources, with a credits file naming
each photo's author, source and licence. Photos are downloaded once with the user's permission and
served from our own server.

## Requirements
- **FR-001**: `GET /customer/shops/nearby` accepts `city`; it then returns all shops inside that city's bounds and the bounds themselves.
- **FR-002**: `saves` gains `item_id`; exactly one target per save; unique per customer and item.
- **FR-003**: `POST`/`DELETE /customer/items/{id}/save`; hidden items or items of inactive shops can't be saved (404).
- **FR-004**: `GET /customer/saved` returns saved shops (with directions link), items (with shop and directions link), reels and live/ended offers, newest first.
- **FR-005**: Customer catalog and item search results carry `is_saved`.
- **FR-006**: Photos: credits in `backend/media/catalog/CREDITS.md`; only CC0 / Unsplash / Pexels licences.

## Success Criteria
- SC-001: The map uses ≥ 85% of the viewport height on desktop and phone.
- SC-002: All backend tests pass with new tests for city mode, item saves and the saved list.
