# API contract: Offer types

All paths are under `/api`. Auth and error formats are as in feature 001 (401 not logged in,
403 wrong role, 422 `{"detail": [{"loc": [...], "msg": "..."}]}`).

## Offer object (response)

```json
{
  "id": 12,
  "shop_id": 5,
  "shop_name": "Kapda Bazaar Menswear",
  "shop_area": "CG Road",
  "offer_type": "quantity",
  "type_name": "Quantity & bulk",
  "type_icon": "layers",
  "title": "Any 3 T-shirts for ₹999",
  "headline": "3 FOR ₹999",
  "summary": "Any 3 T-shirts for ₹999",
  "description": "Cotton round-neck tees, all sizes.",
  "terms": "Mix and match colours. No exchange on sale items.",
  "details": { "quantity": 3, "price": 999, "item": "T-shirts" },
  "badge_text": null,
  "start_date": "2026-12-14",
  "end_date": "2026-12-27",
  "status": "live",
  "is_active": true
}
```

`is_active` is kept for existing clients (`status == "live"`).

## Public

### `GET /offer-types`
The 16 types in display order.

```json
[{
  "key": "buy_x_get_y",
  "name": "Buy X Get Y",
  "example": "Buy 1 Get 1 pizza · Buy 2 Get 1 free",
  "icon": "gift",
  "fields": [
    {"name": "buy_qty", "label": "Buy quantity", "kind": "int", "required": true, "min": 1, "max": 100},
    {"name": "get_qty", "label": "Get free", "kind": "int", "required": true, "min": 1, "max": 100},
    {"name": "item", "label": "Item", "kind": "text", "required": false, "placeholder": "e.g. pizzas"}
  ]
}]
```

Field `kind`: `text`, `textarea`, `int`, `money`, `percent`, `date`, `choice` (with `options:
[{"value","label"}]`), `bool`. A field may have `show_when: {"field": "mode", "equals": "package"}`.

## Shopkeeper (role `shopkeeper`)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/shopkeeper/offers` | — | `Offer[]`, live first, then scheduled, then ended |
| GET | `/shopkeeper/offers/{id}` | — | `Offer`; 404 if not this shopkeeper's |
| POST | `/shopkeeper/offers` | `OfferIn` | 201 `Offer`; 409 if the shopkeeper has no shop |
| PATCH | `/shopkeeper/offers/{id}` | `OfferIn` (full replace) | `Offer`; 404 if not theirs |
| DELETE | `/shopkeeper/offers/{id}` | — | 204; reels pointing to it get `offer_id = null` |
| POST | `/shopkeeper/offers/preview` | `OfferIn` (dates optional) | `{headline, summary, title}` or 422 |

`OfferIn`:

```json
{
  "offer_type": "group",
  "title": "",
  "description": "Weekend gaming for friends",
  "terms": "Saturday and Sunday only",
  "details": { "mode": "pay_for", "group_size": 3, "pay_for": 2 },
  "badge_text": null,
  "start_date": "2026-12-17",
  "end_date": "2026-12-31"
}
```

Empty `title` → suggested from the summary. `badge_text` is only accepted for `custom`.

## Customer (role `customer`)

### `GET /customer/offers?types=quantity,group`
Live offers only, ending soonest first.

```json
{
  "items": [Offer],
  "counts": { "percentage": 2, "flat": 1, "...": 0 },
  "total": 24
}
```

`counts` always contains all 16 keys and counts **all** live offers (ignores the `types` filter),
so filter chips can show their numbers. Unknown type keys → 422.

### `GET /customer/dashboard` (changed)
`featured_offers` items gain the new fields; ordering becomes "ending soonest" (percent no longer
exists for every type).

## Unchanged
`/admin/stats` counts active and expired offers across all types. `/shopkeeper/dashboard` offers
gain the new fields.
