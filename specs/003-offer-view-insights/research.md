# Research: Offer view insights

## 1. Storing views

- **Decision**: One row per counted view in a new `offer_views` table (offer, customer, time).
  Totals and per-viewer summaries are computed with `COUNT`, `COUNT(DISTINCT user_id)`, `MIN`/`MAX`.
- **Rationale**: Keeps first/last viewed and per-day history for free; volumes for a local MVP are small.
- **Alternatives**: Counter columns on `offers` (lose who and when; rejected). A `(offer, user)`
  summary row with a counter (simpler queries but no history; rejected for now).

## 2. The 10-minute rule

- **Decision**: Before inserting, check whether this customer has a view of this offer newer than
  `now() - 10 minutes`; if so, don't insert and return `counted: false`.
- **Rationale**: Simple, testable (the window is a module constant tests can patch).
  A rare race (two taps at once) can add one extra view; acceptable for analytics.

## 3. Recording vs reading

- **Decision**: `GET /api/customer/offers/{id}` returns details with no side effects;
  `POST /api/customer/offers/{id}/views` records a view. The detail sheet calls both when it opens.
- **Rationale**: GET requests stay safe to retry and prefetch; only an explicit open counts.

## 4. Privacy by role

- **Decision**: Separate response models: `ShopViewerOut` (name, area, views, last viewed) for
  shopkeepers and `AdminViewerOut` (adds email, phone, active, first viewed) for admins.
  Tests assert that shopkeeper responses contain no `email` or `phone` keys.
- **Rationale**: Constitution II: enforced on the server; the frontend can't leak what it never receives.

## 5. Opening an offer in the UI

- **Decision**: The whole offer card becomes tappable for customers (an overlay button; Copy and
  Conditions stay clickable above it) and opens a Sheet with the details.
- **Rationale**: Customers keep their scroll position and filters (spec assumption).

## 6. Demo views

- **Decision**: The seed deletes and recreates views by the 6 demo customers, deterministically
  spread over the last 10 days, about two thirds of live offers viewed, 1–4 views each.
