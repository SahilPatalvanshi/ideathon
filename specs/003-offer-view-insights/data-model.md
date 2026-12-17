# Data model: Offer view insights

## `offer_views` (new)

| Column | Type | Notes |
|---|---|---|
| id | bigint PK | |
| offer_id | FK → offers, ON DELETE CASCADE | deleting an offer deletes its views |
| user_id | FK → users, ON DELETE CASCADE | always a customer at insert time |
| viewed_at | timestamptz, default now() | |

Indexes: `(offer_id, user_id, viewed_at)` for the 10-minute check and per-viewer summaries;
`(offer_id)`.

Rules:
- Only users with role `customer` create rows (checked by the endpoint's role guard).
- A row is not added if the same `(offer_id, user_id)` has `viewed_at > now() - 10 minutes`.
- Only offers with status `live` can be viewed.

## Derived values

| Name | Definition |
|---|---|
| `views` (per offer) | `COUNT(*)` of its rows |
| `viewers` (per offer) | `COUNT(DISTINCT user_id)` |
| Viewer summary | per `(offer_id, user_id)`: `COUNT(*)`, `MIN(viewed_at)`, `MAX(viewed_at)` |
| Platform totals | views and distinct viewers over all rows |
| Shop totals | the same, limited to the shop's offers |

## Response shapes (see contracts)

- `ShopViewerOut`: `full_name`, `area`, `views`, `last_viewed`
- `AdminViewerOut`: `user_id`, `full_name`, `email`, `phone`, `area`, `is_active`, `views`, `first_viewed`, `last_viewed`
