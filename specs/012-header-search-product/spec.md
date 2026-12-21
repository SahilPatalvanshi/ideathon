# Feature Specification: Search next to the logo, and a product page

**Feature Branch**: `017-city-map-saved` (shared with 011) | **Created**: 2026-12-21 | **Status**: Built and tested by the user

**Input**: "Put the search option next to the आसPASS logo. When I search a product or service, its
product page should open. Below it there should be a shop section saying which shop it belongs to;
clicking the shop shows the shop's details. Otherwise only the product's details show."

**Role**: customer, on the website and in the mobile app.

## User Scenarios & Testing

### US1 - Search from every page (P1)
The search sits in the top bar beside the logo on every customer page. It replaces the search bar on
Home and the Search tab, so there is one place to search. It uses the search of spec 008 (English,
Hindi, Gujarati, Hinglish, Gujlish; typos allowed). Like shopping apps, opening it first shows things to
explore. The theme buttons leave the top bar; search takes their place.

**Acceptance**: 1) On a computer the box is always visible; from two letters on it lists the best
matches with price and shop. 2) On a phone and in the app a search icon,
where the theme icons were, opens it. 3) Enter shows all
results. 4) It works with the keyboard alone (arrows, Enter, Escape). 5) Shopkeepers and admins don't
see it. 6) Before typing it shows recent searches (this device only, can be cleared), search ideas and
categories; a category opens the map filtered to it.

### US2 - Product page (P1)
Choosing a result opens the product's (or service's) own page: photo, name, price, description, detail
rows and save. It shows no other shop information than US3.

**Acceptance**: 1) A result opens the product, not the shop. 2) Hidden items, items of inactive shops
and unknown ids say "Product not found". 3) Back returns to the results.

### US3 - Shop section (P1)
Below the product, a Shop section names the shop that sells it (logo, name, category, area, distance).
Clicking it opens the shop's details page (spec 004).

### US4 - Same page from everywhere (P2)
Products in a shop's list and under Saved open the same product page.

### US5 - Theme on the profile, not in the top bar (P2)
The light/dark and Orange/Violet buttons leave the top bar for every signed-in role. On the website the
choice is a Theme card on the Profile page; in the app it is Theme settings in the account menu.
Before login the theme button stays, because there is no profile yet.

## Requirements
- **FR-001**: `GET /customer/items/{id}` returns one visible item with its shop summary; customers only.
- **FR-002**: `latitude` and `longitude` are optional and sent together; they add the distance.
- **FR-003**: The header never asks for the location; it uses the last known one to sort.
- **FR-004**: The shop's phone, address and hours are only on the shop page.
- **FR-005**: Recent searches stay on the device (at most 6) and are never sent to the server.

## Success Criteria
- SC-001: From any customer page, a product page is at most one search and one tap away.
- SC-002: The top bar fits at 360 px without overlap.
- SC-003: All backend tests pass, with new tests for the product endpoint.
