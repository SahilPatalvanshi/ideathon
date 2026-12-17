# API contract: Offer view insights

All paths under `/api`. 401 when logged out, 403 for the wrong role, 404 for offers that don't
exist or aren't visible to the caller.

## Customer

| Method | Path | Response |
|---|---|---|
| GET | `/customer/offers/{id}` | `OfferDetail` (live offers only; 404 otherwise) |
| POST | `/customer/offers/{id}/views` | `201 {"counted": true}` or `200 {"counted": false}` (within 10 minutes) |

`OfferDetail` = `Offer` (feature 002) + `shop`:

```json
{ "shop": { "name": "Kapda Bazaar Menswear", "area": "CG Road", "address": "14, Super Mall Lane…",
            "phone": "9820000005", "opening_hours": "10:30 AM - 9:30 PM",
            "instagram_handle": "kapdabazaar.demo", "google_maps_url": "https://www.google.com/maps/…" } }
```

## Shopkeeper

| Method | Path | Response |
|---|---|---|
| GET | `/shopkeeper/offers` | `Offer[]`, each now with `views` and `viewers` |
| GET | `/shopkeeper/offers/{id}/viewers` | `{"views": 12, "viewers": 5, "items": ShopViewerOut[]}` (max 100, most recent first) |
| GET | `/shopkeeper/dashboard` | `totals` gains `offer_views`, `offer_viewers`; offers gain `views`, `viewers` |

`ShopViewerOut`: `{"full_name": "Priya Shah", "area": "Satellite", "views": 3, "last_viewed": "2026-12-16T18:20:00Z"}`.
No email or phone.

## Admin

| Method | Path | Response |
|---|---|---|
| GET | `/admin/offers?q=&sort=views\|viewers\|end_date&page=&page_size=` | `AdminOfferPage` |
| GET | `/admin/offers/{id}/viewers` | `{"offer": Offer, "views", "viewers", "items": AdminViewerOut[]}` (max 100) |
| GET | `/admin/stats` | gains `offer_views`, `offer_viewers` |

`AdminOfferPage`: `{"items": Offer[] (with views, viewers), "total": 34, "page": 1, "page_size": 20, "totals": {"views": 140, "viewers": 6}}`.
`q` matches offer title or shop name (case-insensitive). Default sort: `views` descending.
