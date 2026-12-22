# Contract: customer shops API

All routes need a logged-in **customer** (401 logged out, 403 other roles). A missing shop, or one
whose owner is deactivated, is `404 {"detail": "Shop not found"}`.

## GET /api/customer/shops/nearby

| Query | Type | Default | Notes |
|---|---|---|---|
| `latitude` | float −90..90 | — | With `longitude`, or neither (422 if only one) |
| `longitude` | float −180..180 | — | |
| `radius` | int metres 100..50000 | 5000 | Ignored without coordinates |
| `category` | category slug | — | Unknown slug → empty result |
| `minimum_discount` | int 1..100 | — | Shop needs a live offer with `discount_percent >= value` |
| `has_active_offers` | bool | false | Shop needs at least one live offer |

```json
{
  "located": true,
  "radius": 5000,
  "total": 1,
  "items": [{
    "id": 1, "name": "StepUp Footwear",
    "category": {"id": 1, "name": "Shoes", "slug": "shoes", "icon": "footprints"},
    "address": "12, Shivalik Arcade…", "area": "Satellite",
    "latitude": 23.03, "longitude": 72.51, "distance_m": 840,
    "logo_url": null, "active_offer_count": 2, "max_discount": 20,
    "best_offer": {"id": 4, "title": "Flat 20% off…", "headline": "20% OFF",
                   "discount_percent": 20, "end_date": "2026-12-21"},
    "item_count": 24, "price_from": "From ₹199",
    "item_photos": [{"id": 9, "name": "Runner", "image_url": "/api/…"}]
  }]
}
```

Sorted by `distance_m` (or by name without coordinates). Shops without coordinates are left out.

## GET /api/customer/shops/{shop_id}

Optional `latitude`, `longitude` for `distance_m`.

```json
{
  "id": 1, "name": "…", "description": "…", "opening_hours": "…", "address": "…", "area": "…",
  "phone": "…", "instagram_handle": "…", "google_maps_url": "…",
  "category": {…}, "latitude": 23.03, "longitude": 72.51,
  "logo_url": null, "cover_url": null, "distance_m": 840,
  "active_offer_count": 2, "reel_count": 3, "is_saved": false,
  "directions_url": "https://www.google.com/maps/…"
}
```

## GET /api/customer/shops/{shop_id}/offers

Live offers only, as `OfferOut[]` (now with `image_url` and `discount_percent`), highest discount first, then soonest end.

## GET /api/customer/shops/{shop_id}/reels

`ReelOut[]`, newest first. `offer` is `null` unless the attached offer is live.

## POST /api/customer/shops/{shop_id}/save → `201 {"saved": true}` (200 if already saved)

## DELETE /api/customer/shops/{shop_id}/save → `200 {"saved": false}` (idempotent)

## GET /api/customer/places/reverse?latitude=&longitude= (US6)

The area around a point. `200 {"label": "Ramdev nagar, Ahmedabad", "area": "Ramdev nagar", "city": "Ahmedabad", "latitude": 23.03, "longitude": 72.515}`; `404` when no named area; `503` when the place service can't be reached.

## GET /api/customer/places/search?q= (US6)

`q` 2–100 characters. Up to 6 places in the configured countries (`GEOCODER_COUNTRIES`, default `in`), same shape as above; the label starts with the landmark name when there is one. `503` when the place service can't be reached.

Both call OpenStreetMap Nominatim (`GEOCODER_URL`) from the server with an identifying User-Agent, an in-memory cache and at most one request per second.
