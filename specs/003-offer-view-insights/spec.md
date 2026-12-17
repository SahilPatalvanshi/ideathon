# Feature Specification: Offer view insights

**Feature Branch**: `003-offer-view-insights`

**Created**: 2026-12-17

**Status**: Implemented

**Input**: User description: "On the insights pages, show who viewed which offer: how many people in total viewed each offer, and which users they were, with their details." Decisions: the admin sees full customer details; shopkeepers see only name and area; a view counts when a customer taps an offer to open it.

## Context

Shopkeepers want to know if their offers work, and the platform admin wants to see which offers
and shops attract customers. Today offers have no view tracking at all. This feature records when a
customer opens an offer, and shows totals and viewer lists, with personal details limited by role.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Customer opens an offer (Priority: P1)

A customer taps any offer card (Offers page or home) and sees its full details: badge, type,
summary, title, description, conditions, start and end dates, coupon code with Copy, shop name,
area, address, phone, and an "Open in Google Maps" button. Opening it records a view.

**Why this priority**: Views can only exist once there is something to open; customers also get
the shop details they need to visit.

**Independent Test**: As `customer1`, open an offer; its view count for the admin goes up by 1.

**Acceptance Scenarios**:

1. **Given** the Offers page, **When** a customer taps an offer, **Then** its details open and one view is recorded for that customer.
2. **Given** the customer opened the same offer less than 10 minutes ago, **When** they open it again, **Then** no extra view is counted.
3. **Given** more than 10 minutes have passed, **When** they open it again, **Then** a new view is counted (same unique viewer).
4. **Given** the offer details, **Then** a short note says that the shop and the platform can see that the customer viewed it.
5. **Given** an offer that has ended or not started, **When** someone tries to open it as a customer, **Then** it isn't shown and no view is recorded.

---

### User Story 2 - Admin sees who viewed every offer (Priority: P1)

The admin opens a new **Offer insights** page listing every offer with shop, type, status, total
views and unique viewers. They can search by offer or shop and sort by views, viewers or end date.
Opening an offer shows every customer who viewed it with name, email, phone, area, number of views,
and first and last viewed time.

**Why this priority**: This is the main request.

**Independent Test**: With demo data, open Offer insights as admin; the top offer shows its
viewers with full contact details.

**Acceptance Scenarios**:

1. **Given** the Offer insights page, **Then** each offer shows total views and unique viewers, and the page shows overall totals.
2. **Given** a search term, **Then** only offers whose title or shop name match are listed.
3. **Given** an offer, **When** the admin opens it, **Then** the viewer list shows name, email, phone, area, view count, first and last viewed, most recent first.
4. **Given** a non-admin, **When** they open the admin page or its data, **Then** access is refused.

---

### User Story 3 - Shopkeeper sees views on their own offers (Priority: P2)

On the Insights dashboard and the Offers page, each of the shopkeeper's offers shows total views
and unique viewers. Opening "Viewers" lists who viewed it with **name and area only**, view count
and last viewed time. The Insights dashboard shows total offer views and unique viewers.

**Independent Test**: As `shopkeeper5`, open the viewers of "Any 3 T-shirts for ₹999"; names and
areas appear, emails and phone numbers don't.

**Acceptance Scenarios**:

1. **Given** a shopkeeper's offer, **Then** its card shows views and unique viewers.
2. **Given** the viewers list, **Then** no email or phone number is included anywhere in what the shopkeeper receives.
3. **Given** another shop's offer, **When** a shopkeeper asks for its viewers, **Then** it's refused as not found.

---

### User Story 5 - Shop owner sees who viewed their offers, and from which area (Priority: P2)

*Added after review:* "The shop owner should also see who viewed their offers: names only, no
phone or email, and which area they viewed from."

On the shopkeeper **Insights** page, a "Who viewed your offers" section lists the most recent
viewers across all of the shop's offers (name, area, which offer, number of views, when), and a
"Views by area" breakdown shows how many views and people came from each area. The per-offer
viewers list also shows the area breakdown.

**Independent Test**: As `shopkeeper5`, open Insights; viewers appear with name and area, areas are
ranked by views, and no email or phone number appears anywhere in the page's data.

**Acceptance Scenarios**:

1. **Given** customers viewed the shop's offers, **Then** Insights lists the 20 most recent viewers with name, area, offer and last viewed time.
2. **Given** viewers from several areas, **Then** "Views by area" lists each area with views and people, highest first; customers without an area are grouped as "Area not given".
3. **Given** any of these lists, **Then** no customer email or phone number is sent to the shopkeeper.
4. **Given** another shop's views, **Then** they never appear in this shop's lists.

---

### User Story 4 - Totals on the dashboards (Priority: P3)

The admin overview shows total offer views and unique viewers across the platform; the
shopkeeper Insights shows the same for their shop.

### Edge Cases

- A customer whose account is later deactivated: their past views still count and they still appear (marked inactive) for the admin.
- An offer is deleted: its views are deleted with it.
- Admins and shopkeepers opening offers never count as views; only customers do.
- An offer with no views shows 0 and an empty-state message instead of a blank list.
- Many views: viewer lists show the 100 most recent viewers, with the total stated.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Customers MUST be able to open any live offer to see its full details, including shop address, phone and a map link.
- **FR-002**: Opening an offer as a customer MUST record a view for that customer and offer, except when the same customer opened it in the last 10 minutes.
- **FR-003**: Only customers' views are recorded; a customer can only record views as themselves.
- **FR-004**: The admin MUST see, for every offer, total views and unique viewers, with search and sorting.
- **FR-005**: The admin MUST see each viewer's name, email, phone, area, active status, view count, and first and last viewed time.
- **FR-006**: Shopkeepers MUST see total views and unique viewers for their own offers only.
- **FR-007**: Shopkeepers' viewer lists MUST contain only name, area, view count and last viewed time, never email or phone.
- **FR-008**: The admin overview and the shopkeeper Insights MUST show total offer views and unique viewers.
- **FR-009**: The offer details MUST tell customers that the shop and the platform can see that they viewed the offer.
- **FR-010**: Demo data MUST include views from the dummy customers spread over several days.
- **FR-011**: The shopkeeper Insights MUST show the most recent viewers across all their offers (name, area, offer, views, last viewed) and a views-by-area breakdown (views and people per area), without email or phone.

### Key Entities

- **Offer view**: one customer opening one offer at a moment in time (customer, offer, time).
- **Viewer summary** (derived): per offer and customer, number of views, first and last viewed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The admin can find who viewed any offer in under 30 seconds from the overview.
- **SC-002**: Opening the same offer 5 times within 10 minutes increases its views by exactly 1.
- **SC-003**: No shopkeeper response contains a customer's email or phone number (verified by tests).
- **SC-004**: After seeding, at least 10 offers have views and the admin page shows them.

## Assumptions

- "Total viewers" means unique customers; "views" counts opens with the 10-minute rule.
- Views are kept as long as the offer exists; no automatic deletion for the MVP.
- Viewing reels does not count as an offer view (reel views remain a separate number).
- The offer details open on top of the current list (no separate page), so customers keep their place.
