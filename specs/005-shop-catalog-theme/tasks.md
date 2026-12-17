# Tasks: Shop Setup, Catalog, Ahmedabad Data and New Theme

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/api.md](contracts/api.md)
**Tests**: required by the constitution for every access rule.

## Phase 1: Foundation (blocks all stories)

- [x] T001 Add `app/catalog/categories.py` (five categories: name, slug, icon, kind, sort_order, tagline, examples, offer_ideas, row_suggestions, old-slug mapping) and `app/catalog/service_area.py` (Ahmedabad box, `in_service_area()`)
- [x] T002 Add `Category.kind`, `Category.sort_order` and the `CatalogItem` model in `backend/app/models/shop.py`; export it
- [x] T003 Alembic migration: enums `category_kind`, `price_type`; new columns; `catalog_items` table; data step inserting the five categories, moving shops by old slug, deleting old categories
- [x] T004 Extend `CategoryOut` and add `ShopIn`, `ShopUpdateIn`, `MyShop`, `DetailRow`, `CatalogItemIn/Update/Out`, `CustomerCatalog` schemas; `price_label()` helper
- [x] T005 `GET /api/categories` returns the extended fields sorted by `sort_order`

## Phase 2: US1 Shop setup (P1)

- [x] T006 [US1] `backend/app/api/routes/my_shop.py`: `GET/POST/PATCH /shopkeeper/shop` with ownership, 409 on second shop, Ahmedabad check, `google_maps_url` cleared on move
- [x] T007 [US1] Shopkeeper copies of places search/reverse in `places.py`
- [x] T008 [US1] Tests `backend/tests/test_my_shop.py` (create, edit, second shop 409, outside Ahmedabad 422, customer/admin refused, bad phone/handle)
- [x] T009 [US1] Frontend: `MyShopProvider` guard in shopkeeper layout (404 → `/shopkeeper/setup`), `LocationMap` (MapLibre, draggable pin, search, use my location), `ShopForm`, pages `/shopkeeper/setup` and `/shopkeeper/shop`, nav link "My shop"

## Phase 3: US2 Catalog management (P1)

- [x] T010 [US2] Catalog routes in `my_shop.py`: list, create, patch, delete; 404 for other owners' items
- [x] T011 [US2] Tests in `backend/tests/test_my_shop.py` (CRUD, rows order kept, half-filled row 422, > 20 rows 422, on_request without price, negative price 422, other owner 404, hidden item)
- [x] T012 [US2] Frontend `CatalogManager` + `CatalogItemForm` (Add row, remove, move up/down, suggested titles as chips, price type select, hide toggle, delete confirm), page `/shopkeeper/catalog`, nav link "Catalog" (page title says My products / My services)

## Phase 4: US3 Customer catalog (P1)

- [x] T013 [US3] `GET /customer/shops/{id}/catalog` (visible only) and `item_count` on `ShopProfile`; tests
- [x] T014 [US3] Frontend `CatalogList` section on the shop profile (Products/Services), empty state

## Phase 5: US4 Ahmedabad demo data (P2)

- [x] T015 [US4] Rewrite `scripts/seed.py`: five categories from `app/catalog`, keep the hand-written shops (the electronics, gaming and home-store ones are rewritten into Car & Bike, Fitness and Fashion so every offer type stays covered), generate the rest to about 80 over 40 neighbourhoods; 4–8 catalog items each; 1–3 category offers (live, scheduled, ended); remove demo shops no longer defined
- [x] T016 [US4] Update `backend/tests/test_seed.py` (counts per category ≥ 12, items 4–8, idempotent, all inside Ahmedabad)

## Phase 6: US5 Category help and offer ideas (P2)

- [x] T017 [US5] Category picker shows kind, tagline and examples (setup form); customer home category tiles link to Nearby filtered by category
- [x] T018 [US5] Offer form shows the shop category's offer ideas as chips that prefill title, type and details

## Phase 7: US6 New theme (P2)

- [x] T019 [US6] Theme tokens in `globals.css` (light + dark), Poppins headings + Inter body in `layout.tsx`
- [x] T020 [US6] Indigo brand band in `app-shell.tsx`, category tile colours, check hard-coded orange classes across components

## Phase 8: Polish

- [x] T021 Docs: README feature list, `docs/SETUP.md` seed note; mark old spec 004 colour mentions as history where needed
- [x] T022 Run pytest, tsc, lint, build; browser check of quickstart steps 2–7
- [x] T023 Deleting a user deletes their shop through the ORM too (found while cleaning up test data); test that the seed removes retired demo shopkeepers
