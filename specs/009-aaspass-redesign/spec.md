# Feature Specification: AasPass redesign, responsive layout and account cleanup

**Feature Branch**: `015-aaspass-redesign`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description (phase 1 of 3): "Use this UI (AasPass reference landing page) for the app
and make it work well on every device, phone included. Remove the development login box so it looks
like a professional product. Give every demo account (admin, shopkeepers, customers) one password,
Test@1234. Add city to signup, area optional. The main index page should describe the product
properly and show in numbers what the product improves. The sidebar should collapse and expand with
a button. Keep the Instagram-style reels. Name the product AasPass. The map is good and so are its
pins, but it must follow night and day mode. Remove labels like 'Customer space · Ahmedabad' and make
it fully professional. In My shop, show the shop details first and allow editing only after Edit is
clicked. The shopkeeper's add-product page must be excellent."

Later phases (separate specs): **010** customer profile details (gender, date of birth, interests,
language, photo) and charts on the insights pages; **011** city filter and saved panel on the map,
product photos.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A visitor understands AasPass from the landing page (Priority: P1)

Someone opens the home page on a phone or laptop. They see the AasPass name and logo, the animated
shop scene from the reference design (gift boxes ride a belt into the shop), the line "Know before
you go", and a search box for an area, landmark or offer. Below that, the page explains the problem,
how AasPass works for customers and for shopkeepers, and shows numbers: live counts from the
platform (shops, products and services, live offers, areas) and the fixed facts of the product (5
search languages, ₹0 to list a shop). A theme button switches day and night.

**Why this priority**: The landing page is the first thing judges, shoppers and shopkeepers see.

**Independent Test**: Open `/` at 360 px, 768 px and 1440 px wide, in light and dark: no sideways
scroll, the scene and text do not overlap, the numbers come from the database.

**Acceptance Scenarios**:

1. **Given** a visitor on `/`, **When** the page loads, **Then** they see the AasPass hero with the animated scene, the theme toggle, Log in and Get started.
2. **Given** a visitor types "kurti" in the hero search and presses the arrow, **When** they are not logged in, **Then** they go to log in and, after logging in as a customer, land on search results for "kurti".
3. **Given** the platform has 40 shops, **When** the visitor scrolls to the numbers, **Then** the page shows 40 shops (the real count), and the same for items, live offers and areas.
4. **Given** the visitor prefers reduced motion, **When** the page loads, **Then** the scene is still and readable.

---

### User Story 2 - One product name and look everywhere (Priority: P1)

Everywhere the app says "ShopNear" it now says **AasPass**: browser title, installed-app name, logo,
headers, emails in seed data stay as they are. The colours follow the reference: warm peach and deep
purple by day, deep purple with orange by night. Fonts: Bricolage Grotesque for headings, Plus
Jakarta Sans for text.

**Independent Test**: Search the built frontend for "ShopNear": none left in visible text.

**Acceptance Scenarios**:

1. **Given** any page, **When** it loads, **Then** the tab title ends with "AasPass" and the logo is the AasPass pin-shop mark.
2. **Given** dark mode, **When** any page loads, **Then** text keeps at least 4.5:1 contrast against its background.

---

### User Story 3 - The app works on every screen (Priority: P1)

Every logged-in page (customer, shopkeeper, admin) works on a 360 px phone, a tablet and a desktop:
nothing is cut off, nothing scrolls sideways, buttons are at least 44 px to tap, tables become cards
on small screens and the phone keeps its bottom tab bar.

**Independent Test**: Visit every page at 360, 768 and 1280 px wide; `document.documentElement.scrollWidth`
never exceeds the window width.

---

### User Story 4 - A sidebar that folds away (Priority: P2)

On a laptop or desktop the sidebar has a collapse button. Collapsed, it shrinks to a narrow rail of
icons (each with its name as a tooltip) and the page gets the extra room. The choice is remembered
on that device. The header shows the current page's name instead of "Customer space · Ahmedabad".

**Acceptance Scenarios**:

1. **Given** the sidebar is open, **When** the user clicks Collapse, **Then** it becomes an icon rail and the content widens; clicking Expand restores it.
2. **Given** the user collapsed the sidebar and reloads, **When** the page loads, **Then** it is still collapsed.
3. **Given** a keyboard user on the icon rail, **When** they tab through it, **Then** each link has an accessible name and a visible focus ring.

---

### User Story 5 - A clean login and one demo password (Priority: P1)

The login page has no "Demo accounts (development only)" box. Every seeded account (admin,
shopkeepers, customers) uses the password **Test@1234**. The setup docs say so.

**Acceptance Scenarios**:

1. **Given** the login page, **When** it loads in development or production, **Then** no demo account list is shown.
2. **Given** a fresh seed, **When** admin@…, shopkeeper1@… or customer1@… log in with Test@1234, **Then** they get in.

---

### User Story 6 - City at signup (Priority: P1)

Signup asks for the **city** (required, chosen from a list of cities such as Ahmedabad, Vadodara,
Surat, Rajkot, Gandhinagar) and the **area** (optional). The profile page shows and edits both.

**Acceptance Scenarios**:

1. **Given** the signup form without a city, **When** the user submits, **Then** they see "Choose your city" and nothing is created.
2. **Given** city Vadodara and area empty, **When** the user signs up, **Then** the account has city Vadodara and no area.
3. **Given** existing accounts, **When** the change is deployed, **Then** they get city Ahmedabad (the only city of the demo data).

---

### User Story 7 - Maps follow day and night (Priority: P2)

The customer's Nearby map and the shopkeeper's location map use a light street map in day mode and
a dark street map in night mode, switching at once when the theme changes. Pins, labels and the
"you are here" dot stay readable on both.

**Acceptance Scenarios**:

1. **Given** the Nearby map in light mode, **When** the user switches to dark, **Then** the map turns dark without reloading the page and the pins stay where they were.

---

### User Story 8 - My shop shows details first (Priority: P2)

A shopkeeper opening **My shop** sees their shop as a profile: name, category, description, address,
area, phone, Instagram, Google Maps link, location on a small map and an **Edit shop** button. Only
after Edit does the form appear; Save or Cancel returns to the details view.

**Acceptance Scenarios**:

1. **Given** a shop exists, **When** the shopkeeper opens My shop, **Then** they see the details view, not a form.
2. **Given** the form after Edit, **When** they click Cancel, **Then** nothing is saved and the details view returns.
3. **Given** the form after Edit, **When** they save, **Then** the details view shows the new values and a "Shop updated" message.

---

### User Story 9 - A great add-product page (Priority: P1)

Adding or editing a product or service opens a full page (not a small dialog) laid out in clear
sections: Basics (name, description), Photo (link with a live preview), Price, Search tags, Details
and Visibility. Beside the form on wide screens, and below it on phones, a live preview card shows
how customers will see the item. A sticky bar at the bottom holds Cancel and Save.

**Acceptance Scenarios**:

1. **Given** the catalog, **When** the shopkeeper taps Add product, **Then** `/shopkeeper/catalog/new` opens with the sectioned form and an empty preview.
2. **Given** they type the name and price, **When** they look at the preview, **Then** it shows the name and price as customers will see them.
3. **Given** they save, **When** it succeeds, **Then** they return to the catalog with the new item on top and a success message.
4. **Given** an existing item, **When** they tap Edit, **Then** `/shopkeeper/catalog/{id}` opens filled in.

### Edge Cases

- The landing stats endpoint fails: the numbers section is hidden; the rest of the page still works.
- A browser without WebGL: the map shows its existing fallback message in both themes.
- A very long shop or product name: text wraps, never pushes the layout sideways.
- The sidebar setting in local storage is broken: the sidebar opens expanded.
- A shopkeeper opens `/shopkeeper/catalog/999` that is not theirs: they see "Not found" with a link back.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The product name shown to users MUST be "AasPass" everywhere (titles, manifest, logo, headers, page text).
- **FR-002**: The visual theme MUST follow the reference: colours, fonts, rounded pill controls, light and dark palettes, with WCAG AA contrast.
- **FR-003**: The landing page MUST include the animated hero scene (still under reduced motion), a search box, problem, how-it-works, audience and numbers sections, and a footer.
- **FR-004**: The landing numbers MUST be live counts from a public endpoint (shops, visible items, live offers, distinct areas) plus fixed product facts; no invented performance claims.
- **FR-005**: Every page MUST work from 360 px to 1920 px wide without sideways scrolling.
- **FR-006**: On wide screens the sidebar MUST collapse to an icon rail and expand again with a button; the state MUST be remembered per device.
- **FR-007**: The header MUST show the current page name; the "… space · Ahmedabad" text MUST go.
- **FR-008**: The login page MUST NOT list demo accounts.
- **FR-009**: The seed MUST set every demo account's password to `Test@1234`.
- **FR-010**: Signup MUST require a city from the supported list and accept an optional area; profile MUST show and edit both; existing users MUST be given Ahmedabad.
- **FR-011**: Both maps MUST use a dark map style in dark mode and a light one in light mode, switching live.
- **FR-012**: My shop MUST open in a read-only details view with an Edit button; the form appears only in edit mode.
- **FR-013**: Adding and editing a catalog item MUST happen on its own page with sections, a live preview and a sticky save bar.
- **FR-014**: Reels (the Instagram-style feature) MUST keep working unchanged.

### Key Entities

- **User**: gains `city` (one of the supported cities). `area` stays optional.
- **Platform stats** (read-only): counts of active shops, visible catalog items, live offers and distinct shop areas.

## Success Criteria *(mandatory)*

- **SC-001**: 0 pages scroll sideways at 360, 768 and 1280 px wide.
- **SC-002**: 0 visible "ShopNear" strings left in the frontend.
- **SC-003**: All seeded accounts log in with Test@1234.
- **SC-004**: A new user can sign up with a city in under 1 minute.
- **SC-005**: The map switches theme in under 1 second without a page reload.
- **SC-006**: All existing backend tests still pass; new tests cover city signup and the stats endpoint.

## Assumptions

- The supported city list starts with Gujarat's large cities plus Mumbai, Pune, Delhi and Bengaluru; more can be added in code.
- The dark map uses OpenFreeMap's free "dark" style, like the light map uses "liberty", with lighter
  colours of our own for land, roads, water and names, because the original is too dark to read.
- Fonts are loaded with `next/font` (Bricolage Grotesque, Plus Jakarta Sans).
- Reels stay as they are; "keep the Instagram feature" means no change to reels.
- Product photo upload is not in this phase (photos come in spec 011); the photo field stays a link with preview.
