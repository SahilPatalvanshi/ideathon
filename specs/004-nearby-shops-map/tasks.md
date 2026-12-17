# Tasks: Nearby shops map and shop profile

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [data-model.md](./data-model.md), [contracts/nearby-shops-api.md](./contracts/nearby-shops-api.md)

**Status**: All tasks done (2026-12-17).

**Tests**: Included (constitution IV).

## Format: `[ID] [P?] [Story] Description`

US1 map · US2 filters · US3 preview · US4 profile · US5 reels

## Phase 1: Foundational

- [X] T001 Add `logo_url`, `cover_url` to `Shop` and `image_url` to `Offer` in `backend/app/models/shop.py`
- [X] T002 Alembic migration for the three columns in `backend/alembic/versions/`
- [X] T003 `discount_percent(offer_type, details)` in `backend/app/offers/types.py`
- [X] T004 [P] `haversine_m` and `bounding_box` in `backend/app/geo.py`
- [X] T005 Schemas: `OfferOut.image_url`/`discount_percent`, `ShopOut.logo_url`/`cover_url`, `NearbyShop`, `NearbyShopPage`, `BestOffer`, `ShopProfile`, `SaveState`; `OfferIn.image_url` (http/https only) in `backend/app/schemas/__init__.py`; fill them in `backend/app/offers/serialize.py`; save `image_url` in `backend/app/api/routes/offers.py`

## Phase 2: US1 + US2 Nearby search (P1) 🎯 MVP

- [X] T006 [US1][US2] `GET /api/customer/shops/nearby` in `backend/app/api/routes/shops.py`; register in `backend/app/main.py`
- [X] T007 [P] [US1][US2] Tests: radius by real distance, sort order, no-location mode, one-coordinate 422, category, has_active_offers, minimum_discount, combined filters, shops without coordinates or with inactive owners hidden, roles, in `backend/tests/test_nearby_shops.py`
- [X] T008 [US1] Install `leaflet`, `react-leaflet`, `@types/leaflet`; types in `frontend/src/lib/types.ts`; helpers in `frontend/src/lib/geo.ts`
- [X] T009 [US1] Geolocation hook `frontend/src/components/nearby/use-location.ts`
- [X] T010 [US1] Leaflet map with blue location dot, radius circle, pins, fit/pan in `frontend/src/components/nearby/shops-map.tsx`
- [X] T011 [US1][US2] Page with filters, list, banners, loading/empty/error states in `frontend/src/components/nearby/nearby-shops.tsx` and `frontend/src/app/customer/nearby/page.tsx`; Nearby nav item in `frontend/src/components/app-shell.tsx`

## Phase 3: US3 Preview (P1)

- [X] T012 [US3] Preview card in `frontend/src/components/nearby/shop-preview.tsx`

## Phase 4: US4 Profile (P1)

- [X] T013 [US4] `GET /{id}`, `GET /{id}/offers`, `POST|DELETE /{id}/save` in `backend/app/api/routes/shops.py`
- [X] T014 [P] [US4] Tests: live-only offers and order, profile fields, directions fallback, 404s, save toggle idempotent
- [X] T015 [US4] Profile page `frontend/src/components/shops/shop-profile.tsx`, `frontend/src/app/customer/shops/[id]/page.tsx`

## Phase 5: US5 Reels (P2)

- [X] T016 [US5] `GET /{id}/reels` (offer hidden unless live) + test
- [X] T017 [US5] Reel grid with badges and player dialog (in `frontend/src/components/shops/shop-profile.tsx`)

## Phase 6: Polish

- [X] T018 Optional offer image URL field in the shopkeeper offer form
- [X] T019 `uv run pytest`, `npx tsc --noEmit`, `npm run lint`, `npm run build` pass; roadmap in `specs/README.md` and `README.md` updated

## Phase 7: Review fixes and US6 Your area (added 2026-12-17)

- [X] T020 Map crashed after leaving Nearby and coming back ("Map container is being reused"): Cache Components keeps the page mounted and re-runs its effects. Replaced react-leaflet's `MapContainer` with `LiveMap` (fresh Leaflet map per mount) in `frontend/src/components/nearby/shops-map.tsx`
- [X] T021 [US6] Place lookup service with cache and 1 request/second in `backend/app/places.py`; settings `geocoder_url`, `geocoder_countries`; routes `GET /api/customer/places/reverse` and `/search` in `backend/app/api/routes/places.py`
- [X] T022 [P] [US6] Tests with a fake place service: labels, rounding, de-duplication, 503, 404, input checks, roles, in `backend/tests/test_places.py`
- [X] T023 [US6] "Your area" bar and Change dialog in `frontend/src/components/nearby/area-picker.tsx`; chosen area kept per tab in `frontend/src/components/nearby/use-location.ts`
- [X] T024 Map switched from Leaflet + OSM raster tiles to MapLibre GL + OpenFreeMap "liberty" (light, Google-Maps-like, labelled) in `frontend/src/components/nearby/shops-map.tsx`; smooth flight when the area changes; walk-time pills (~80 m/min, straight line) on pins within 2 km and on the picked pin; Leaflet packages removed
