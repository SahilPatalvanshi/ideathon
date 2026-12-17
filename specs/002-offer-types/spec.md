# Feature Specification: Offer types beyond percentage discounts

**Feature Branch**: `002-offer-types`

**Created**: 2026-12-17

**Status**: Implemented

**Input**: User description: "Offers can be many kinds, not only a percentage discount, matching how Ahmedabad local shops actually promote on Instagram reels, stories and posts (3 T-shirts ₹999, Buy 2 Get 1, couple entry ₹999, spend ₹2,000 get a ₹500 voucher, show this reel and get 50% off…). Support 16 offer types including a fully custom one, a clear headline badge for every offer, type filters for customers, create and edit screens for shopkeepers, and realistic-looking (fictional) Ahmedabad shops showing every type."

## Context

Today an offer can only be "N% off". Local shops in Ahmedabad promote very differently: quantity
deals, group and couple packages, vouchers, Instagram-only offers, lucky draws. If the app can't
express these, shopkeepers won't use it and customers won't trust it. This feature lets a
shopkeeper describe almost any real promotion, and lets customers read and compare them at a glance.

## Offer types

| # | Type | Real-world examples | Details the shopkeeper gives | Headline badge (examples) |
|---|---|---|---|---|
| 1 | Percentage discount | 20% off all sneakers | Discount % | `20% OFF` |
| 2 | Flat discount | ₹100 off on ₹999+ | Amount off; optional minimum bill | `₹100 OFF` |
| 3 | Buy X Get Y | Buy 1 Get 1 pizza, Buy 2 Get 1 free | Buy quantity, get quantity, optional item name | `BUY 1 GET 1`, `BUY 2 GET 1 FREE` |
| 4 | Combo & bundle | Starter + main + dessert ₹499 | What's included; combo price | `COMBO ₹499` |
| 5 | Special fixed price | Cold coffee ₹99, main course ₹390 | Item name; special price; optional usual price | `₹99 ONLY` |
| 6 | Free gift | Free tote bag on shopping | Gift; optional minimum bill | `FREE GIFT` |
| 7 | Free delivery | Free home delivery in 5 km | Optional minimum order; optional area or distance | `FREE DELIVERY` |
| 8 | Up-to discount | Up to 70% off | Maximum % (optional minimum %) | `UP TO 70% OFF` |
| 9 | Seasonal & festival sale | Diwali sale, Navratri special | Festival or season name; discount % or "up to" % | `DIWALI SALE · 30% OFF` |
| 10 | Quantity & bulk | 3 T-shirts ₹999, 7 shirts ₹1,000, any 2 at ₹799 | Quantity; total price; item name | `3 FOR ₹999` |
| 11 | Group & family | 3 people pay for 2, couple entry ₹999, family of 4 ₹1,499, kids free | Either group size + how many pay, or group label + group size + package price | `3 PAY FOR 2`, `COUPLE ₹999`, `FAMILY OF 4 ₹1,499` |
| 12 | Food & experience | Unlimited thali ₹349, birthday package, free candlelight dinner | Package name; price, or "free" | `UNLIMITED THALI ₹349` |
| 13 | Cashback & voucher | Spend ₹2,000 get ₹500 voucher; 20% off on next visit | Spend amount + voucher value, or next-visit discount % | `SPEND ₹2,000 GET ₹500`, `20% OFF NEXT VISIT` |
| 14 | Social media & Instagram | Show this reel get 50% off; follow and get a gift; coupon code | Action the customer takes; reward; optional coupon code | `SHOW REEL · 50% OFF`, `CODE REEL50` |
| 15 | Lucky draw & reward | Lucky draw on every ₹1,000 bill | Prize; optional minimum bill; optional draw date | `LUCKY DRAW` |
| 16 | Other (custom) | "Bring 5 friends, your entry is free" | Any title, description and conditions; own short badge text | Shopkeeper's own text, or `SPECIAL OFFER` |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Customer sees what each offer really is (Priority: P1)

A customer browsing offers sees, for every offer, a short headline badge that says exactly what the
deal is ("3 FOR ₹999", "COUPLE ₹999", "BUY 2 GET 1 FREE"), plus the offer type, shop, area, end
date and conditions.

**Why this priority**: The whole point of the app is clear, current offers. "20% OFF" alone can't
describe most real local deals.

**Independent Test**: With the demo data loaded, log in as a customer and check that offers of
different types each show a correct, readable badge.

**Acceptance Scenarios**:

1. **Given** a "Quantity & bulk" offer of 3 T-shirts for ₹999, **When** a customer sees it, **Then** the badge reads "3 FOR ₹999" and the item "T-shirts" is shown.
2. **Given** a "Group & family" offer "3 people pay for 2", **When** a customer sees it, **Then** the badge reads "3 PAY FOR 2".
3. **Given** a "Social media" offer with coupon code REEL50, **When** a customer sees it, **Then** the code is shown clearly and can be copied.
4. **Given** an offer with conditions ("Weekdays only, dine-in"), **When** the customer opens its details, **Then** they see the conditions in full.
5. **Given** any offer whose end date has passed, **When** customers browse, **Then** it is not shown.

---

### User Story 2 - Shopkeeper creates an offer of any type (Priority: P1)

A shopkeeper opens "Add offer", picks a type from a visual list of the 16 types (each with a short
example), fills in only the fields that type needs, sees a live preview of how customers will see
the offer, and publishes it.

**Why this priority**: Without a way to create typed offers the feature has no content.

**Independent Test**: As `shopkeeper1`, create one offer of type "Buy X Get Y" and one "Other
(custom)"; both appear on the shopkeeper's dashboard and on the customer home.

**Acceptance Scenarios**:

1. **Given** the offer form, **When** the shopkeeper picks a type, **Then** only that type's fields plus the common fields (title, description, conditions, start date, end date) are shown.
2. **Given** a type is picked, **When** the shopkeeper fills its fields, **Then** a live preview shows the badge and card exactly as customers will see it.
3. **Given** required fields are missing or impossible (get quantity 0, end date before start date, discount above 100%), **When** they submit, **Then** each problem is shown next to its field and nothing is saved.
4. **Given** the "Other (custom)" type, **When** the shopkeeper enters any title, description, conditions and an optional short badge text, **Then** the offer is saved without any other required fields.
5. **Given** the shopkeeper doesn't type a title, **When** they save, **Then** a sensible title is suggested from the type's details (for example "Buy 2 Get 1 Free on kurtas"), which they can change.

---

### User Story 3 - Shopkeeper edits and removes offers (Priority: P1)

A shopkeeper sees all their offers with their type and status (live, scheduled, ended), and can
edit or delete any of them, including changing the type.

**Independent Test**: As `shopkeeper1`, change an offer's end date, then delete another; the
customer view reflects both changes.

**Acceptance Scenarios**:

1. **Given** the shopkeeper dashboard, **Then** each offer shows its type, badge and status.
2. **Given** an offer, **When** the shopkeeper edits it and saves, **Then** customers see the new version.
3. **Given** an offer, **When** the shopkeeper deletes it and confirms, **Then** it disappears everywhere, and reels that showed it no longer show an offer badge.
4. **Given** another shopkeeper's offer, **When** a shopkeeper tries to edit or delete it, **Then** it is refused.

---

### User Story 4 - Customer filters offers by type (Priority: P2)

A customer can narrow the offer list to one or more types (for example only "Buy X Get Y" and
"Quantity & bulk"), and see how many live offers exist for each type.

**Independent Test**: As a customer, pick the "Group & family" filter; only group offers remain.

**Acceptance Scenarios**:

1. **Given** the offer list, **When** the customer picks a type filter, **Then** only offers of that type are listed, with a count per type.
2. **Given** a type with no live offers, **Then** it shows a count of 0, and picking it shows "No live offers of this type right now" instead of a blank list.
3. **Given** filters are applied, **When** the customer clears them, **Then** all live offers return.

---

### User Story 5 - Demo data that looks like real Ahmedabad (Priority: P2)

The app ships with realistic-looking, fictional shops across Ahmedabad (CG Road, Law Garden,
Prahlad Nagar, Maninagar, Satellite, Bodakdev, Navrangpura, SG Highway) in clothing, restaurants
and cafes, pizza, gaming and entertainment, electronics and salons, with at least one live offer
of every one of the 16 types, and a few ended ones.

**Why this priority**: The hackathon demo has to show every type working with believable data.

**Independent Test**: Reset and seed the database; the customer type filter shows a non-zero count
for all 16 types.

**Acceptance Scenarios**:

1. **Given** a freshly seeded database, **Then** every one of the 16 types has at least one live offer.
2. **Given** the demo shops, **Then** none of them uses the name, logo or handle of a real business.
3. **Given** the seed is run again, **Then** no duplicates appear and offer dates move relative to today.

### Edge Cases

- A shopkeeper changes an offer's type: details that belong only to the old type are discarded, and the badge is rebuilt.
- Very long custom badge text is refused (limit 24 characters) so cards stay readable.
- Prices are whole rupees; amounts like ₹1,499 and ₹2,00,000 display with Indian digit grouping.
- An offer that starts in the future is shown to the shopkeeper as "Scheduled" and hidden from customers until it starts.
- Existing percentage offers created before this feature keep working and appear as type "Percentage discount".
- A "Free" food & experience package shows "FREE" instead of "₹0".
- Group offers where everyone pays (pay-for equal to group size) are refused as not an offer.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST support exactly the 16 offer types listed above, each with a name, a short example and an icon.
- **FR-002**: Every offer MUST have a type, a title, start and end dates, and MAY have a description and conditions (terms).
- **FR-003**: Each type MUST require and validate only its own details, as listed in the "Details the shopkeeper gives" column.
- **FR-004**: The system MUST build a headline badge for every offer from its type and details, following the examples in the table; for "Other (custom)" it MUST use the shopkeeper's badge text (max 24 characters) or "SPECIAL OFFER".
- **FR-005**: Shopkeepers MUST be able to create, edit and delete only their own shop's offers.
- **FR-006**: The offer form MUST show a live preview of the customer-facing card before saving.
- **FR-007**: Customers MUST only see offers that have started and not yet ended (end date included).
- **FR-008**: Customers MUST be able to filter live offers by one or more types and see a count per type.
- **FR-009**: Coupon codes on social media offers MUST be shown clearly and be copyable in one tap.
- **FR-010**: The shopkeeper dashboard MUST show each offer's type, badge and status (live, scheduled, ended).
- **FR-011**: Deleting an offer MUST detach it from any reel, which then shows no offer badge.
- **FR-012**: Existing percentage offers MUST be kept and shown as "Percentage discount" offers.
- **FR-013**: The demo data MUST contain fictional Ahmedabad shops in the listed areas and categories, with at least one live offer of every type, and MUST NOT use real business names or handles.
- **FR-014**: Admin statistics MUST keep counting active and expired offers correctly across all types.

### Key Entities

- **Offer type**: one of the 16 kinds; name, example, icon, which details it needs, how its badge reads.
- **Offer**: belongs to a shop; type, title, description, conditions, start and end date, type details (for example buy and get quantities, item, prices, group size and pay-for count, spend amount and voucher value, coupon code, prize, festival name), optional custom badge text.
- **Shop**: unchanged; new demo shops are added in more Ahmedabad areas and categories (restaurants and cafes, pizza, gaming and entertainment, salons).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 11 real promotion formats from the research (3 T-shirts ₹1,000; 7 shirts ₹1,000; Buy 1 Get 1; Buy 2 Get 1 Free; spend-and-get voucher; ₹99 drink; show-the-reel discount; ₹390 main course; free candlelight dinner; ₹399–₹599 kurtas; lucky draw) can be entered without using "Other (custom)", except where noted in Assumptions.
- **SC-002**: A shopkeeper can publish a new offer of any type in under 90 seconds.
- **SC-003**: In a hallway test, 9 out of 10 people correctly say what a deal is from its badge alone.
- **SC-004**: After seeding, all 16 types have at least one live offer visible to customers.
- **SC-005**: No customer ever sees an offer whose end date has passed or whose start date hasn't come.

## Assumptions

- **Price ranges** ("branded kurtas ₹399–₹599") are entered as "Special fixed price" with a usual-price field, or as "Other (custom)"; a dedicated range type isn't one of the 16.
- **Images or reels on offers** are out of scope here; attaching media comes with the Reels feature (004). Existing reels can still link to an offer.
- **Comparing offers side by side** is feature 008; this feature only provides badges and type filters.
- Demo shop names, people and handles are invented. Areas are real Ahmedabad neighbourhoods so the demo feels local.
- Amounts are in Indian rupees, whole numbers only.
- One shop per shopkeeper still applies. Editing the shop profile is a separate roadmap feature; the new demo shops come from the seed.
