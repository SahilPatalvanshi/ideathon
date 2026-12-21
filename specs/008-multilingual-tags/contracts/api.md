# API Contract: Multilingual tags and search

All routes under `/api`, session cookies as today.

## Generate tags (shopkeeper)

`POST /shopkeeper/catalog/generate-tags`

```json
{ "name": "Cotton kurti", "description": "Pure cotton, daily wear" }
```

200:

```json
{ "tags": { "en": ["kurti", "cotton kurti"], "hi": ["कुर्ती"], "gu": ["કુર્તી"],
            "hinglish": ["suti kurti", "kurtee"], "gujlish": ["sutrau kurti"] },
  "model": "shop-tags-v2" }
```

Category is taken from the shopkeeper's shop. Errors: 401/403 not a shopkeeper; 404 no shop yet;
422 name shorter than 2 letters; 503 `{"detail": "Couldn't make tags right now. ..."}` when the
generator is off, too slow (90 s) or returns nothing usable. Nothing is saved by this call.

## Catalog item (changed, additive)

`CatalogItemIn` / `CatalogItemUpdateIn` gain `tags?: TagSet` (omitted = unchanged on PATCH, `{}` on POST).
`CatalogItemOut` gains `tags: TagSet` (all five keys, possibly empty). 422 with location
`["body", "tags", "hi", 2]` for a tag in the wrong script.

`GET /shopkeeper/catalog?q=joota` → same list filtered and ordered by match (hidden items included).
`q` 2-60 chars; without `q` the order is unchanged.

## Item search (customer)

`GET /customer/search/items?q=kurtee&latitude=23.03&longitude=72.58`

`q` 2-60 chars (required). `latitude`/`longitude` optional (together): they only sort results
nearest first and add `distance_m`, never hide a match. `radius` (500-50 000 m) is optional and
off by default; send it only to limit results to close shops.

```json
{ "query": "kurtee", "located": true, "total": 1,
  "items": [ { "id": 12, "name": "Cotton kurti", "price_label": "₹599", "image_url": null,
               "description": "Pure cotton", "kind": "product",
               "shop": { "id": 3, "name": "Rang Fashion", "area": "Navrangpura" },
               "distance_m": 850 } ] }
```

At most 30 items. Only visible items of shops whose owner is active. 401/403 for other roles.
