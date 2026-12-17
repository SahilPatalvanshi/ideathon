# Data Model: Shop Setup, Catalog, Ahmedabad Data and New Theme

## Category (existing table `categories`, changed)

| Field | Type | Notes |
|---|---|---|
| id, name, slug, icon | existing | |
| kind | `category_kind` enum `product` / `service` | NEW, not null, default `product` |
| sort_order | int | NEW, default 0; lists sort by it |

The five rows (slug → kind): `food-restaurants` → product, `fashion-footwear` → product,
`salon-beauty` → service, `car-bike-service` → service, `health-fitness` → service.

From code (`app/catalog/categories.py`), not stored: `examples: list[str]`,
`offer_ideas: list[{title, offer_type, details}]`, `row_suggestions: list[str]`, `tagline`.

**Migration mapping** (old slug → new): shoes, clothes, accessories → fashion-footwear;
food-cafes → food-restaurants; beauty, salon-spa → salon-beauty; electronics, home-kitchen,
gaming-fun → none (shop keeps `category_id = NULL`). Old rows are then deleted.

## Shop (existing table `shops`, no schema change)

Now created and edited by its owner. Validation on write:
- name 2–120 chars; address 5–255; area 2–120 (required); category required (one of five).
- latitude/longitude required and inside the Ahmedabad box (22.90–23.17, 72.45–72.72).
- phone optional, 10 digits (optionally +91); instagram optional, `[A-Za-z0-9._]{1,30}`, leading `@` stripped.
- description ≤ 1000; opening_hours ≤ 120; logo/cover URLs optional http(s).
- One shop per owner (existing unique `owner_id`).

## CatalogItem (NEW table `catalog_items`)

| Field | Type | Notes |
|---|---|---|
| id | int PK | |
| shop_id | FK shops.id, cascade delete, indexed | |
| name | varchar(120) | required, 2–120 |
| price_type | `price_type` enum `fixed` / `from` / `on_request` | default `fixed` |
| price | numeric(10,2) null | required and ≥ 0 unless `on_request`; null when `on_request` |
| description | text null | ≤ 500 |
| image_url | varchar(500) null | http(s) |
| details | JSONB list, default `[]` | ≤ 20 rows of `{title ≤ 40, details ≤ 300}`, both non-empty after trim |
| is_visible | bool, default true | hidden items never reach customers |
| position | int, default 0 | new items go last; list order |
| created_at, updated_at | timestamptz | |

Check constraint: `price_type = 'on_request' OR price IS NOT NULL`, and `price >= 0`.

Price label (shown to customers): fixed 0 → "Free"; fixed → "₹1,999"; from → "From ₹299";
on_request → "Price on request".
