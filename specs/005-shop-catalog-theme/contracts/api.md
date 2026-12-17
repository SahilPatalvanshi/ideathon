# API Contract: Shop Setup and Catalog

All routes are under `/api`. Cookies carry the session as today. Errors use FastAPI's
`{"detail": ...}`; validation errors are 422 with field locations (`details.2.title` for a row).

## Categories (changed, additive)

`GET /categories` → `CategoryOut[]` sorted by `sort_order`

```json
{ "id": 1, "name": "Fashion & Footwear", "slug": "fashion-footwear", "icon": "shirt",
  "kind": "product", "tagline": "Clothes, shoes, bags and jewellery",
  "examples": ["Men's, women's and kids' clothes", "Shoes and sandals", "Bags", "Imitation jewellery"],
  "offer_ideas": [{ "title": "Season sale", "offer_type": "up_to", "details": {"max_percent": 50} }],
  "row_suggestions": ["Size", "Colour", "Material", "Brand"] }
```

## Owner's shop (shopkeeper only)

| Method & path | Body | Success | Errors |
|---|---|---|---|
| `GET /shopkeeper/shop` | – | 200 `MyShop` | 404 no shop yet |
| `POST /shopkeeper/shop` | `ShopIn` | 201 `MyShop` | 409 already has a shop; 422 invalid / outside Ahmedabad |
| `PATCH /shopkeeper/shop` | partial `ShopIn` | 200 `MyShop` | 404; 422 |

`ShopIn`: `name, category_id, area, address, latitude, longitude, opening_hours?, phone?,
description?, instagram_handle?, logo_url?, cover_url?`

`MyShop` = `ShopOut` + `latitude, longitude, item_count`.

Places for the pin picker (shopkeeper copy of the customer routes, same behaviour):
`GET /shopkeeper/places/search?q=`, `GET /shopkeeper/places/reverse?lat=&lng=`.

## Owner's catalog (shopkeeper only)

| Method & path | Body | Success | Errors |
|---|---|---|---|
| `GET /shopkeeper/catalog` | – | 200 `CatalogItemOut[]` (hidden included) | 404 no shop |
| `POST /shopkeeper/catalog` | `CatalogItemIn` | 201 `CatalogItemOut` | 404 no shop; 422 |
| `PATCH /shopkeeper/catalog/{id}` | partial `CatalogItemIn` | 200 | 404 not found or not yours; 422 |
| `DELETE /shopkeeper/catalog/{id}` | – | 204 | 404 |

`CatalogItemIn`: `name, price_type ("fixed"|"from"|"on_request"), price (number|null),
description?, image_url?, details: [{title, details}] (≤ 20), is_visible (default true)`

`CatalogItemOut`: all of the above + `id, price_label, position, created_at, updated_at`.

## Customer

`GET /customer/shops/{shop_id}/catalog` → `{ "kind": "product"|"service", "items": CatalogItemOut[] }`
visible items only, in `position` order. 404 if the shop is not registered.

`GET /customer/shops/{shop_id}` (`ShopProfile`) gains `item_count` (visible items).
