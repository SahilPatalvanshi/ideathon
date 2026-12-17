# Data model: Offer types

## `offers` (changed)

| Column | Type | Notes |
|---|---|---|
| id | int PK | unchanged |
| shop_id | FK → shops | unchanged |
| offer_type | enum `offer_type` | **new**, one of the 16 keys below; existing rows → `percentage` |
| title | varchar(120) | unchanged; suggested from details when left empty |
| description | text, null | unchanged |
| terms | text, null | **new**: conditions, e.g. "Weekdays only, dine-in" (max 1,000) |
| details | JSONB, not null, default `{}` | **new**: type-specific fields, validated per type |
| badge_text | varchar(24), null | **new**: custom badge, only used by `custom` |
| start_date, end_date | date | unchanged; CHECK `end_date >= start_date` kept |
| discount_percent | int | **removed** (moved to `details.percent`) |

Index: `(offer_type)`, plus existing `end_date` and `shop_id`.

**Status** (computed): `scheduled` if `start_date > today`; `ended` if `end_date < today`; else `live`.

## Offer types and their `details`

Money values are whole rupees (`int ≥ 1`); percents are `int 1–100`; quantities `int 1–100`.

| Key | Name | Required details | Optional details | Headline rule |
|---|---|---|---|---|
| `percentage` | Percentage discount | `percent` | `item` | `{percent}% OFF` |
| `flat` | Flat discount | `amount` | `min_bill` | `₹{amount} OFF` |
| `buy_x_get_y` | Buy X Get Y | `buy_qty`, `get_qty` | `item` | 1+1 → `BUY 1 GET 1`; else `BUY {buy} GET {get} FREE` |
| `combo` | Combo & bundle | `includes`, `price` | `usual_price` | `COMBO ₹{price}` |
| `special_price` | Special fixed price | `item`, `price` | `usual_price` (> price) | `₹{price} ONLY` |
| `free_gift` | Free gift | `gift` | `min_bill` | `FREE GIFT` |
| `free_delivery` | Free delivery | — | `min_order`, `coverage` | `FREE DELIVERY` |
| `up_to` | Up-to discount | `max_percent` | `min_percent` (< max) | `UP TO {max}% OFF` |
| `festival` | Seasonal & festival sale | `festival`, `percent` | `is_up_to` | `{FESTIVAL} SALE · {UP TO }{percent}% OFF` |
| `quantity` | Quantity & bulk | `quantity` (≥ 2), `price` | `item` | `{quantity} FOR ₹{price}` |
| `group` | Group & family | `mode` = `pay_for` \| `package`, `group_size` (2–20) | `pay_for` (required, < size, for `pay_for`); `price` + `group_label` (required for `package`) | `{size} PAY FOR {pay_for}`; `COUPLE ₹999`; `FAMILY OF 4 ₹1,499` |
| `food_experience` | Food & experience | `package` | `price` (empty = free) | `{PACKAGE} ₹{price}` or `{PACKAGE} FREE` |
| `voucher` | Cashback & voucher | `mode` = `spend_get` \| `next_visit` | `spend` + `voucher` (spend_get); `next_visit_percent` (next_visit) | `SPEND ₹{spend} GET ₹{voucher}`; `{p}% OFF NEXT VISIT` |
| `social` | Social media & Instagram | `action`, `reward` | `coupon_code` (A–Z, 0–9, 3–20) | coupon → `CODE {CODE}`; else `{ACTION} · {REWARD}` (truncated to 24) |
| `lucky_draw` | Lucky draw & reward | `prize` | `min_bill`, `draw_date` | `LUCKY DRAW` |
| `custom` | Other (custom) | — | (uses `badge_text`) | `badge_text` uppercased, or `SPECIAL OFFER` |

Each type also has a **summary** line built from its details (for example "Buy 2 kurtas, get 1
free" or "Spend ₹2,000, get a ₹500 voucher for your next visit").

Validation rules:
- Unknown keys in `details` are rejected (so a type change can't leave stale fields).
- `group`: `pay_for < group_size`; `package` mode needs `price` and `group_label`.
- `special_price`, `combo`: `usual_price`, if given, must be greater than `price`.
- `up_to`: `min_percent < max_percent`.
- Title: optional on input; if empty the server suggests one from the summary.

## `categories` (seed additions)

| slug | name | icon |
|---|---|---|
| `food-cafes` | Food & Cafes | `utensils` |
| `gaming-fun` | Gaming & Fun | `gamepad-2` |
| `salon-spa` | Salon & Spa | `scissors` |

## Migration

1. Create enum `offer_type`; add `offer_type` (default `percentage`), `terms`, `details` (default `{}`), `badge_text`.
2. `UPDATE offers SET details = jsonb_build_object('percent', discount_percent)`.
3. Drop the `discount_range` check and `discount_percent`; drop the server default on `offer_type`.
4. Downgrade: offers of other types are deleted (they can't be expressed as a percent); percentage offers get `discount_percent` back from `details.percent`.
