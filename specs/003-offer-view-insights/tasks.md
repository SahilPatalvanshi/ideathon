# Tasks: Offer view insights

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [data-model.md](./data-model.md), [contracts/offer-views-api.md](./contracts/offer-views-api.md)

**Status**: All tasks done (2026-12-17).

**Tests**: Included (constitution IV; privacy rule FR-007 must be tested).

## Format: `[ID] [P?] [Story] Description`

US1 customer opens an offer · US2 admin insights · US3 shopkeeper views · US4 dashboard totals

## Phase 1: Foundational

- [X] T001 `OfferView` model (data-model.md `offer_views.offer_id`, `offer_views.user_id`, `offer_views.viewed_at`, indexes) in `backend/app/models/offer_view.py`; export in `backend/app/models/__init__.py`
- [X] T002 Alembic migration for `offer_views` in `backend/alembic/versions/`
- [X] T003 View service in `backend/app/offers/views.py`: `record_view` with the 10-minute rule, `counts_for(offer_ids)`, `viewer_summaries(offer_id, limit=100)`, `totals(shop_id=None)` per data-model.md Derived values
- [X] T004 Schemas in `backend/app/schemas/__init__.py`: `OfferOut.views`/`viewers` (optional), `OfferShopInfo`, `OfferDetail`, `ShopViewerOut`, `AdminViewerOut`, `ShopViewerPage`, `AdminViewerPage`, `AdminOfferPage`, `ViewRecorded`; stats fields

## Phase 2: US1 - Customer opens an offer (P1) 🎯 MVP

- [X] T005 [US1] Routes `GET /api/customer/offers/{id}` and `POST /api/customer/offers/{id}/views` in `backend/app/api/routes/offers.py`
- [X] T006 [P] [US1] Tests: detail for live only, view counted once in 10 minutes, counted again after, non-customers refused, in `backend/tests/test_offer_views.py`
- [X] T007 [US1] `OfferCard` gets an optional `onOpen` (full-card overlay button; Copy and Conditions stay above it) and an optional stats line, in `frontend/src/components/offer-reel-cards.tsx`
- [X] T008 [US1] Offer detail sheet (fetch detail, record view once per open, shop contact, Maps button, privacy note) in `frontend/src/components/offers/offer-detail-sheet.tsx`; wire into `frontend/src/components/offers/customer-offers.tsx` and `frontend/src/components/customer/customer-dashboard.tsx`

## Phase 3: US2 - Admin offer insights (P1)

- [X] T009 [US2] Routes `GET /api/admin/offers` (search, sort, page, totals) and `GET /api/admin/offers/{id}/viewers` in `backend/app/api/routes/admin.py`
- [X] T010 [P] [US2] Tests: counts and sorting, search, viewer details include email and phone, non-admins refused, in `backend/tests/test_offer_views.py`
- [X] T011 [US2] Admin page with totals, search, sort, table/cards and a viewers sheet with full details in `frontend/src/components/admin/offer-insights.tsx` and `frontend/src/app/admin/offers/page.tsx`; nav item in `frontend/src/components/app-shell.tsx`

## Phase 4: US3 - Shopkeeper views (P2)

- [X] T012 [US3] Counts on `GET /api/shopkeeper/offers`; `GET /api/shopkeeper/offers/{id}/viewers` in `backend/app/api/routes/offers.py`
- [X] T013 [P] [US3] Tests: own offers only (404 otherwise), response has no `email` or `phone` keys, in `backend/tests/test_offer_views.py`
- [X] T014 [US3] Viewers dialog (name, area, views, last viewed) in `frontend/src/components/offers/viewers-dialog.tsx`; show counts and a Viewers button in `frontend/src/components/offers/shopkeeper-offers.tsx`

## Phase 5: US4 - Dashboard totals (P3)

- [X] T015 [US4] Totals in `/api/admin/stats` (`backend/app/api/routes/admin.py`) and `/api/shopkeeper/dashboard` with per-offer counts (`backend/app/api/routes/dashboards.py`)
- [X] T016 [US4] Stat cards and offer counts in `frontend/src/components/admin/admin-overview.tsx` and `frontend/src/components/shopkeeper/shopkeeper-dashboard.tsx`; frontend types in `frontend/src/lib/types.ts`

## Phase 6: Demo data and polish

- [X] T017 Demo views from customer1–6 over the last 10 days in `backend/scripts/seed.py`; seed test in `backend/tests/test_seed.py`
- [X] T018 [P] Update `docs/SETUP.md` and `specs/README.md`
- [X] T019 Quality gates and quickstart checks ([quickstart.md](./quickstart.md))

## Phase 7: US5 - Shop owner sees viewers by name and area (P2, added after review)

- [X] T020 [US5] `viewers_by_area(offer_ids)` and `recent_viewers(shop_id, limit=20)` in `backend/app/offers/views.py`
- [X] T021 [US5] `GET /api/shopkeeper/offer-viewers` (`by_area`, `recent`) and `by_area` on `GET /api/shopkeeper/offers/{id}/viewers`, in `backend/app/api/routes/offers.py` and schemas in `backend/app/schemas/__init__.py`
- [X] T022 [P] [US5] Tests: area grouping and order, recent list scoped to own shop, no email or phone in the response, in `backend/tests/test_offer_views.py`
- [X] T023 [US5] "Who viewed your offers" and "Views by area" on the shopkeeper Insights in `frontend/src/components/shopkeeper/offer-audience.tsx` and `frontend/src/components/shopkeeper/shopkeeper-dashboard.tsx`; area chips in `frontend/src/components/offers/viewers-dialog.tsx`
- [X] T024 Quality gates and commit
- [X] T025 [US5] Move "Who viewed your offers" to its own shopkeeper page "Offer insights" (`/shopkeeper/offer-insights`, nav item under Insights): totals, views by area, recent viewers, views per offer with a "See who viewed" dialog; the Insights dashboard keeps a link card. Files: frontend/src/components/shopkeeper/shop-offer-insights.tsx, frontend/src/app/shopkeeper/offer-insights/page.tsx, frontend/src/components/app-shell.tsx, frontend/src/components/shopkeeper/shopkeeper-dashboard.tsx

## Dependencies

Phase 1 blocks everything. US1 records the data the others show, but US2–US4 can be built and
tested with seeded views. T007 is shared by US1 and US3 (stats line).
