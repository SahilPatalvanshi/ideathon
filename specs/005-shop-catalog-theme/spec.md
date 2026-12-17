# Feature Specification: Shop Setup, Catalog, Ahmedabad Data and New Theme

**Feature Branch**: `005-shop-catalog-theme`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Pure Ahmedabad me shops add karo. Five categories (Food & Restaurants, Fashion & Footwear, Salon & Beauty, Car & Bike Service, Health & Fitness). Jab koi shop create kare toh category choose kare. Shop owners apne products aur services price ke saath add kar sake, aur 'other' rows (title + details, jaise shoes ka size number, shirt ka size) jitni chahe add kar sake. Abhi sirf Ahmedabad. Pura theme magicpin jaisa karo."

## Clarifications

### Session 2026-12-17

- Q: How much demo data, and is it real? → A: About 80 **invented** shops (names, people, phones and prices made up and marked demo) spread over about 40 real Ahmedabad neighbourhoods. No real business is listed without its permission.
- Q: What happens to the old nine categories? → A: Only the five new ones stay. Old demo shops move to the nearest new category. The three demo shops that fit none (electronics, gaming, home store) were rewritten as a car-care shop, a fitness club and a family clothing store, so their reels and every offer type stay in the demo.
- Q: When does a shopkeeper create the shop? → A: On a "Set up your shop" page right after signup, editable later.
- Q: Do customers see the products and services? → A: Yes, on the shop profile.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Shopkeeper sets up their shop (Priority: P1)

A new shopkeeper signs up. Before anything else they are asked to set up their shop: shop name,
category (one of the five), Ahmedabad area, full address, a pin on the map, opening hours, phone,
a short description and an optional Instagram handle. After saving they land on their dashboard,
and the shop appears to customers on the Nearby map and in search. Later they can open
"My shop" and change any of these details.

**Why this priority**: Today a shopkeeper cannot create or edit a shop at all; shops only exist in
demo data. Without this, no real shopkeeper can use the product.

**Independent Test**: Sign up as a new shopkeeper, complete the setup form, then sign in as a
customer near that pin and find the shop on the Nearby map.

**Acceptance Scenarios**:

1. **Given** a shopkeeper with no shop, **When** they open any shopkeeper page, **Then** they are taken to "Set up your shop".
2. **Given** the setup form, **When** they submit it with a name, category, area, address and a pin inside Ahmedabad, **Then** the shop is saved and they see their dashboard.
3. **Given** a pin outside the Ahmedabad service area, **When** they submit, **Then** the form says the app is only open in Ahmedabad for now and nothing is saved.
4. **Given** a shopkeeper with a shop, **When** they change the hours on "My shop" and save, **Then** customers see the new hours on the shop profile.
5. **Given** a shopkeeper who already has a shop, **When** they try to create a second one, **Then** it is refused (one shop per shopkeeper).

---

### User Story 2 - Shopkeeper lists products or services with prices and details (Priority: P1)

On "My catalog" a shopkeeper adds what they sell. A Food or Fashion shop adds **products**; a
Salon, Car & Bike or Fitness shop adds **services**. Each item has a name, a price in rupees, an
optional "starting from" marker or "price on request", a short description and an optional photo
link. Below that is a small table of detail rows: they press **Add row** to get a new row with a
**title** and **details** (for example "Size" → "6, 7, 8, 9, 10", "Colour" → "Black, Tan",
"Duration" → "45 min", "Serves" → "2 people"). They can add as many rows as they need, reorder
them and remove them. Suggested titles depend on the category, but any title is allowed. Items can
be edited, hidden from customers, or deleted.

**Why this priority**: The core ask: customers should know what a shop has and what it costs,
not only its offers.

**Independent Test**: As a shopkeeper add a "Running shoes" product at ₹1,999 with rows
Size → "7, 8, 9" and Colour → "Black", then see it in the list; hide it and confirm it is marked hidden.

**Acceptance Scenarios**:

1. **Given** the add-item form, **When** the shopkeeper presses Add row twice and fills both rows, **Then** both rows are saved with the item in the order shown.
2. **Given** a row with a title but no details (or details but no title), **When** they save, **Then** the form points at that row and asks to fill or remove it.
3. **Given** an item, **When** they choose "Price on request", **Then** no price is required and customers see "Price on request".
4. **Given** an item, **When** they hide it, **Then** customers no longer see it but the shopkeeper still does.
5. **Given** another shopkeeper's item, **When** a shopkeeper tries to change or delete it, **Then** it is refused.

---

### User Story 3 - Customer sees a shop's products or services (Priority: P1)

On a shop profile the customer sees a **Products** tab (Food, Fashion) or **Services** tab
(Salon, Car & Bike, Fitness) next to Offers and Reels. Each item shows its name, price, photo if
any, description, and its detail rows as a neat list.

**Why this priority**: The shopkeeper's catalog has no value unless customers can see it.

**Independent Test**: Open a demo Fashion shop's profile as a customer and read the sizes and
price of one product.

**Acceptance Scenarios**:

1. **Given** a shop with visible items, **When** a customer opens its profile, **Then** the tab lists every visible item with price and detail rows.
2. **Given** a shop with no visible items, **When** a customer opens the tab, **Then** it says the shop has not listed anything yet.
3. **Given** an item marked "starting from ₹299", **Then** the customer sees "From ₹299".

---

### User Story 4 - All of Ahmedabad has shops to explore (Priority: P2)

Wherever a demo customer sets their area in Ahmedabad (Satellite, Maninagar, Chandkheda, Bopal,
Naroda, Vastral, Gota and so on), the Nearby map and the customer home show shops from all five
categories within a few kilometres, each with a realistic catalog and offers that fit its
category (combo meals and lunch deals for food, season sale and buy 2 get 1 for fashion, bridal
packages and first-visit discounts for salons, free wash with servicing for garages, free trial
and annual membership deals for gyms).

**Why this priority**: The demo must feel like a real city, but it is demo data and is only
needed once the features above exist.

**Independent Test**: Run the seed, then set the area to five neighbourhoods in different parts of
the city and check that each shows shops within 3 km.

**Acceptance Scenarios**:

1. **Given** the seed has run, **Then** there are about 80 demo shops over about 40 neighbourhoods, at least 12 in each category.
2. **Given** the seed runs a second time, **Then** nothing is duplicated.
3. **Given** any demo shop, **Then** it has 4 to 8 catalog items with prices and 1 to 3 offers fitting its category, and its name is invented.

---

### User Story 5 - Category choice with examples (Priority: P2)

Wherever a category is picked or shown (shop setup, customer filters, category tiles on the
customer home), each of the five categories shows its icon, whether it sells products or
services, and a few example items, so a shopkeeper knows which to pick and a customer knows what
to expect. When a shopkeeper creates an offer, offer ideas common for their category are suggested.

**Why this priority**: Helps people choose correctly, but the app works without it.

**Independent Test**: On the setup page open the category picker and read the examples for
"Car & Bike Service".

**Acceptance Scenarios**:

1. **Given** the category picker, **Then** each category shows its type (Products or Services) and 3 to 5 example items.
2. **Given** a salon shopkeeper opens "New offer", **Then** ideas like "Bridal package" and "First-visit discount" are offered as one-tap starting points.

---

### User Story 6 - New look across the whole app (Priority: P2)

The whole app (sign in, customer, shopkeeper and admin areas) takes a new look inspired by
popular local-savings apps: a deep indigo-purple header and hero band, a hot pink accent for
offers and highlights, a light grey-lavender page background, white rounded cards, bold rounded
headings and colourful category tiles. The ShopNear name and logo stay; nothing is copied from
another brand's name, logo or artwork. Dark mode keeps working and text stays readable.

**Why this priority**: Makes the demo look polished and familiar; no feature depends on it.

**Independent Test**: Open the customer home, a shop profile, the shopkeeper dashboard and the
admin users page in light and dark mode and check colours, headings and readability.

**Acceptance Scenarios**:

1. **Given** any page, **Then** the header uses the indigo-purple brand band and primary buttons use the new colours.
2. **Given** any text on any background, **Then** it meets normal readability contrast (WCAG AA).
3. **Given** dark mode, **Then** every page is readable and uses the dark version of the same palette.

---

### Edge Cases

- A shopkeeper leaves the setup page half-filled: nothing is saved; next time they return to the setup page.
- A shopkeeper changes the category from Fashion (products) to Salon (services): existing items are kept and simply shown under the new tab name; the shopkeeper is warned before saving.
- An item with 30 detail rows: allowed up to a sensible limit (20 rows); beyond that the form says the limit.
- Very long row details (e.g. a full size chart): limited to 300 characters per row.
- Price of ₹0: treated as "Free" and shown as "Free".
- A demo shop the customer had saved is dropped by the new seed: the saved entry disappears with it.
- Existing real (non-demo) shops in a database with old categories: each is moved to the matching new category; any with no match keep no category until the owner picks one, and the owner is asked to pick one on next visit.
- Dark mode with the pink accent on dark background: accent tones are adjusted so text stays readable.

## Requirements *(mandatory)*

### Functional Requirements

**Categories**

- **FR-001**: The system MUST offer exactly five shop categories: Food & Restaurants, Fashion & Footwear, Salon & Beauty, Car & Bike Service, Health & Fitness.
- **FR-002**: Each category MUST state whether its shops sell products (Food, Fashion) or services (Salon, Car & Bike, Fitness), and carry an icon, 3–5 example items and 3 common offer ideas (from the table in the input).
- **FR-003**: Existing shops on old categories MUST be moved to the closest new category (shoes, clothes, accessories → Fashion & Footwear; food & cafes → Food & Restaurants; beauty, salon & spa → Salon & Beauty). Shops with no match are left without a category and their owner is asked to choose one.

**Shop setup**

- **FR-004**: A shopkeeper with no shop MUST be sent to "Set up your shop" before other shopkeeper pages.
- **FR-005**: The setup form MUST collect name, category, area, address and map location (required) plus opening hours, phone, description and Instagram handle (optional).
- **FR-006**: The map location MUST lie inside the Ahmedabad service area; otherwise the form refuses it with a clear message.
- **FR-007**: A shopkeeper MUST be able to edit all their shop details later; changes show to customers straight away.
- **FR-008**: Each shopkeeper owns at most one shop; only that shopkeeper can change it.

**Catalog**

- **FR-009**: A shopkeeper MUST be able to add, edit, hide/show and delete catalog items for their own shop.
- **FR-010**: Each item MUST have a name and a pricing choice: a fixed price, a "starting from" price, or "price on request". Prices are whole or decimal rupees, not negative.
- **FR-011**: Each item MAY have a description (up to 500 characters) and a photo link.
- **FR-012**: Each item MAY have up to 20 detail rows, each a title (up to 40 characters) and details (up to 300 characters). "Add row" adds an empty row; rows can be removed and reordered; the order is kept.
- **FR-013**: The form MUST suggest row titles for the shop's category (Fashion: Size, Colour, Material, Brand; Food: Serves, Veg/Non-veg, Weight; services: Duration, Includes, For) while allowing any title.
- **FR-014**: A row with only one of title or details MUST be rejected with a message beside that row.
- **FR-015**: Items are labelled "Products" for product categories and "Services" for service categories everywhere.

**Customer view**

- **FR-016**: The shop profile MUST show a Products or Services tab listing the shop's visible items with name, price label (₹1,999 / From ₹299 / Price on request / Free), photo, description and detail rows.
- **FR-017**: Hidden items MUST never be shown to customers.
- **FR-018**: Customers MUST be able to filter Nearby and browse by the five categories using category tiles.

**Offer ideas**

- **FR-019**: When creating an offer, a shopkeeper MUST see their category's common offer ideas as optional starting points that prefill the offer form.

**Demo data**

- **FR-020**: The demo seed MUST create about 80 invented shops over about 40 real Ahmedabad neighbourhoods covering every part of the city, with at least 12 shops per category.
- **FR-021**: Every demo shop MUST have 4–8 catalog items with realistic Ahmedabad prices and detail rows, and 1–3 offers that fit its category; some offers live today, some scheduled, some ended.
- **FR-022**: All demo shop names, people, phone numbers and handles MUST be invented and marked as demo in the data (owner emails on example.com, Instagram handles ending in ".demo"); no real business is listed.
- **FR-023**: Running the seed again MUST update rather than duplicate data, and MUST remove demo shops it no longer defines.

**Look and feel**

- **FR-024**: All pages MUST use the new palette: indigo-purple brand band, hot pink accent, light grey-lavender background, white rounded cards, bold rounded heading font, colourful category tiles.
- **FR-025**: The ShopNear name and logo MUST stay; no other brand's name, logo, illustrations or artwork may be used.
- **FR-026**: All text MUST meet WCAG AA contrast in light and dark mode; touch targets stay at least 44px; reduced-motion preferences are respected.
- **FR-027**: Existing features (sign in, roles, offers, offer insights, Nearby map, area picker, LAN mode) MUST keep working.

### Key Entities

- **Category**: one of five; name, short name, icon, kind (products or services), example items, offer ideas, suggested detail-row titles.
- **Shop** (existing): gains nothing new except being creatable and editable by its owner; must sit inside the Ahmedabad service area.
- **Catalog item**: belongs to one shop; name, pricing choice and amount, description, photo link, visible flag, position, and an ordered list of detail rows.
- **Detail row**: title and details text, in order, belonging to one catalog item.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new shopkeeper can go from signup to a shop visible on the customer map in under 3 minutes.
- **SC-002**: A shopkeeper can add a product with price and three detail rows in under 1 minute.
- **SC-003**: From any of 10 test neighbourhoods across Ahmedabad, a customer finds at least 5 shops within 3 km.
- **SC-004**: Every demo shop shows at least 4 priced items and at least 1 offer that fits its category.
- **SC-005**: 100% of checked text/background pairs meet WCAG AA in both light and dark mode.
- **SC-006**: All existing automated checks still pass, and no existing page loses a feature.

## Assumptions

- Ahmedabad service area means the Ahmedabad urban area including AUDA suburbs (roughly Gota/Chandkheda in the north to Vatva/Narol in the south, Bopal/Shela in the west to Naroda/Vastral in the east); other cities come later.
- Photos are links only (no upload) for now, as with shop and offer images today.
- Prices are in Indian rupees; no tax, stock or ordering: this is a showcase, not a shop cart (constitution: no payments or orders).
- One category per shop.
- Demo seed replaces the old demo shops; the demo login accounts keep working (shopkeeper accounts may be reassigned to new shops).
- The theme change updates the constitution's visual-direction note (orange + blue, Plus Jakarta Sans) to the new indigo + pink look.
- Admins are not given new catalog tools in this feature; they keep their existing pages.
