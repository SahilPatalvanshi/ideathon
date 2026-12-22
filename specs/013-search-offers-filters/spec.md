# Feature Specification: Search offers too, with filters

**Feature Branch**: `017-city-map-saved` (shared with 011 and 012) | **Created**: 2026-12-21 | **Status**: In progress

**Input**: "The search should find not only products and services but offers too, and we should be able
to put filters on it."

**Role**: customer, on the website and in the mobile app.

## Clarifications (2026-12-21)

- **Which offers match?** Only the offer's own words: title, description, details, kind of offer, shop
  name and category. Offers of a shop that merely sells the searched thing are not shown. Offers have
  no language tags, so "joota" or "વાળ" often finds products but no offers (accepted by the user).
- **How are results shown?** Tabs: All, Products & services, Offers.
- **Which filters?** Distance, category, kind of offer, discount, price range and sort.
- **Shops by name?** Not now; stays on the roadmap.

## User Scenarios & Testing

### US1 - Find offers from the search box (P1)
A customer searches "pizza" and sees products and live offers. The list under the website's search box
shows both; the results page has the three tabs with a count on each.

**Acceptance**: 1) "All" shows every product and service found, then every offer; if one of the two searches fails, the other's results still show. 2) An
offer opens its details, as on the Offers page. 3) Ended and scheduled offers, and offers of inactive
shops, never show. 4) One or two wrong letters still find the offer ("diwalli"). 5) A tab with no
results says so and points to the other tab when that one has results.

### US2 - Filter and sort (P1)

| Filter | All | Products & services | Offers |
|---|---|---|---|
| Distance (500 m to 10 km; needs a location) | yes | yes | yes |
| Category | yes | yes | yes |
| Price from / to | | yes | |
| Kind of offer (one or more) | | | yes |
| Discount (10, 20, 30 or 50% or more) | | | yes |
| Sort | best match, nearest | + price low to high, high to low | + biggest discount, ending soon |

**Acceptance**: 1) Filters combine, and the tab counts follow them. 2) "Price on request" items are
left out while a price filter is set, and come last when sorting by price. 3) Offers without a
percentage are left out by the discount filter. 4) Without a location, distance and "nearest" are off
and the page says why. 5) One button resets every filter. 6) On the website the filters are in the
address, so Back from a product returns to the same results. 7) A new search starts without filters.

## Requirements
- **FR-001**: `GET /customer/search/items` also takes `category`, `min_price`, `max_price`, `sort`.
- **FR-002**: `GET /customer/search/offers` is new; customers only, checked on the server.
- **FR-003**: Offers are live only when `start_date <= today <= end_date`, checked in the query.
- **FR-004**: At most 100 results are returned; `total` is how many matched, and the page says when it shows fewer.
- **FR-005**: Every control has a label, is at least 44 px high on phones, and works in light and dark.

## Success Criteria
- SC-001: Results appear in under 1 second with the demo data.
- SC-002: Tabs and filters fit at 360 px without the page scrolling sideways.
- SC-003: All backend tests pass, with new tests for offer search and every filter.
