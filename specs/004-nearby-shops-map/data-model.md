# Data model: Nearby shops map

## Changed tables

| Table | Column | Type | Notes |
|---|---|---|---|
| `shops` | `logo_url` | `varchar(500)` null | Square logo; fallback is the category icon |
| `shops` | `cover_url` | `varchar(500)` null | Wide cover; fallback is a brand gradient |
| `offers` | `image_url` | `varchar(500)` null | Offer picture; fallback is the offer type icon |

Existing and reused: `shops.latitude`, `shops.longitude` (`numeric(9,6)`), `categories`, `offers`,
`reels`, `saves` (`uq_save_shop` keeps one save per customer and shop).

## Derived values (computed per request)

- **live offer**: `start_date <= today <= end_date`.
- **discount_percent** (`int | null`) per offer type:

| Type | Value |
|---|---|
| percentage | `percent` |
| up_to | `max_percent` |
| festival | `percent` |
| special_price, combo | `floor((usual_price - price) * 100 / usual_price)` when `usual_price` is set |
| buy_x_get_y | `floor(get_qty * 100 / (buy_qty + get_qty))` |
| voucher (next_visit) | `next_visit_percent` |
| others | `null` |

- **best offer** of a shop: live offer with the highest `discount_percent`; `null` discounts sort last; ties by `end_date`, then `id`.
- **distance_m**: haversine distance in whole metres, `null` without customer coordinates.
- **registered shop**: shop whose owner user `is_active` is true.
