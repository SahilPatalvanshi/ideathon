# Tasks: Offer types beyond percentage discounts

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [data-model.md](./data-model.md), [contracts/offers-api.md](./contracts/offers-api.md), [research.md](./research.md), [quickstart.md](./quickstart.md)

**Status**: All tasks done (2026-12-17).

**Tests**: Included. The constitution (IV) requires tests for every access rule, and the 16 headline rules need regression cover.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1 customer sees offers · US2 shopkeeper creates · US3 shopkeeper edits/deletes · US4 customer filters · US5 demo data

## Phase 1: Setup

- [X] T001 Create the `backend/app/offers/` package with `__init__.py`

## Phase 2: Foundational (blocks every story)

- [X] T002 [P] Rupee formatter with Indian digit grouping (`₹1,499`, `₹2,00,000`) in `backend/app/offers/money.py`
- [X] T003 Offer type registry in `backend/app/offers/types.py`: the 16 keys, names, examples, icons, field metadata (`kind`, `required`, `min`/`max`, `options`, `show_when`), one strict details model per type (unknown keys forbidden) and `headline()` / `summary()` per type, as defined for each type in data-model.md (Offer types table) and validation rules (data-model.md `offers.details`, `offers.badge_text`)
- [X] T004 Update the `Offer` model in `backend/app/models/shop.py`: add `offer_type` (data-model.md `offers.offer_type`), `details` (data-model.md `offers.details`), `terms` (data-model.md `offers.terms`), `badge_text` (data-model.md `offers.badge_text`); remove `discount_percent` and its check; add a `status_on(day)` helper (data-model.md `offers` Status)
- [X] T005 Alembic migration in `backend/alembic/versions/` per data-model.md Migration (move `discount_percent` into `details.percent`, reversible downgrade)
- [X] T006 Schemas in `backend/app/schemas/__init__.py`: `OfferIn` (validates `details` with the registry model for `offer_type`; errors at `details.<field>`; `badge_text` only for `custom`), `OfferOut` with `offer_type`, `type_name`, `type_icon`, `headline`, `summary`, `terms`, `details`, `badge_text`, `status`, `is_active`; `OfferTypeOut`; `CustomerOfferPage`, per contracts/offers-api.md
- [X] T007 Shared `offer_out(offer, today)` builder used by every route, in `backend/app/offers/serialize.py`; switch `backend/app/api/routes/dashboards.py` to it and order customer featured offers by ending soonest
- [X] T008 [P] Frontend types `Offer`, `OfferType`, `OfferField`, `OfferStatus`, `CustomerOfferPage` in `frontend/src/lib/types.ts`
- [X] T009 [P] Offer type icon map (all 16 icons) in `frontend/src/components/offers/offer-type-icon.tsx`
- [X] T010 [P] Tests for every type's headline and summary, money formatting, and each validation rule in `backend/tests/test_offer_types.py`

**Checkpoint**: migration applies; dashboards still work; `uv run pytest` passes.

## Phase 3: User Story 1 - Customer sees what each offer really is (P1) 🎯 MVP

**Goal**: every offer card shows its headline badge, type, shop, area, end date and conditions; coupons copy in one tap.

**Independent test**: as `customer1`, offers of different types show correct badges.

- [X] T011 [US1] Redesign `OfferCard` in `frontend/src/components/offer-reel-cards.tsx`: headline badge, type chip with icon, summary, shop and area, end date, expandable conditions (terms), coupon code with Copy button (sonner toast); `ReelCard` badge uses `offer.headline`
- [X] T012 [US1] Update the shopkeeper and customer dashboards for the new offer fields in `frontend/src/components/shopkeeper/shopkeeper-dashboard.tsx` and `frontend/src/components/customer/customer-dashboard.tsx` (status badge: Live, Scheduled, Ended)

## Phase 4: User Story 2 - Shopkeeper creates an offer of any type (P1)

**Goal**: pick one of 16 types, fill only its fields, see a live preview, publish.

**Independent test**: as `shopkeeper1`, create a Buy X Get Y and a custom offer; both appear for customers.

- [X] T013 [P] [US2] Tests: create per type, 409 without a shop, 422 field errors, preview, customer role refused, in `backend/tests/test_offers_api.py`
- [X] T014 [US2] Routes `GET /api/offer-types`, `POST /api/shopkeeper/offers`, `POST /api/shopkeeper/offers/preview` (title suggested when empty) in `backend/app/api/routes/offers.py`; register the router in `backend/app/main.py`
- [X] T015 [US2] Offer form in `frontend/src/components/offers/offer-form.tsx`: type picker grid (16 cards with example), generic fields from `/api/offer-types` honouring `show_when`, common fields (title, description, terms, start and end date), debounced live preview card, inline errors from `details.<field>`, keeps values on failure
- [X] T016 [US2] Page `frontend/src/app/shopkeeper/offers/new/page.tsx`

## Phase 5: User Story 3 - Shopkeeper edits and removes offers (P1)

**Goal**: list own offers with type, badge and status; edit (including type) and delete.

**Independent test**: as `shopkeeper1`, change an end date and delete an offer; customers see both changes.

- [X] T017 [P] [US3] Tests: list order, get/patch/delete own offer, 404 on another shop's offer, delete detaches reels, type change drops old details, in `backend/tests/test_offers_api.py`
- [X] T018 [US3] Routes `GET /api/shopkeeper/offers`, `GET`/`PATCH`/`DELETE /api/shopkeeper/offers/{id}` in `backend/app/api/routes/offers.py`
- [X] T019 [US3] Offers list with status, edit link and delete confirm dialog in `frontend/src/components/offers/shopkeeper-offers.tsx`; page `frontend/src/app/shopkeeper/offers/page.tsx`
- [X] T020 [US3] Edit page `frontend/src/app/shopkeeper/offers/[id]/page.tsx` (client form, `useParams` inside `Suspense`)
- [X] T021 [US3] Enable the shopkeeper "Offers" nav item and the "Add offer" buttons in `frontend/src/components/app-shell.tsx` and `frontend/src/components/shopkeeper/shopkeeper-dashboard.tsx`

## Phase 6: User Story 4 - Customer filters offers by type (P2)

**Goal**: filter chips for the 16 types with live counts.

**Independent test**: as a customer, the "Group & family" chip leaves only group offers.

- [X] T022 [P] [US4] Tests: only live offers, scheduled and ended hidden, `types` filter, counts for all 16 keys, unknown type 422, in `backend/tests/test_offers_api.py`
- [X] T023 [US4] Route `GET /api/customer/offers?types=` in `backend/app/api/routes/offers.py`
- [X] T024 [US4] Customer offers page with horizontally scrolling filter chips, counts, empty state, clear filters, in `frontend/src/components/offers/customer-offers.tsx` and `frontend/src/app/customer/offers/page.tsx`
- [X] T025 [US4] Enable the customer "Offers" nav item and add "See all offers" on the customer home in `frontend/src/components/app-shell.tsx` and `frontend/src/components/customer/customer-dashboard.tsx`

## Phase 7: User Story 5 - Demo data that looks like real Ahmedabad (P2)

**Goal**: 13 fictional shops in Ahmedabad areas; at least one live offer per type.

**Independent test**: reset + seed; all 16 type chips show a count of at least 1.

- [X] T026 [US5] Rewrite demo data in `backend/scripts/seed.py`: categories `food-cafes`, `gaming-fun`, `salon-spa` (data-model.md `categories`); shopkeepers 5–13 with fictional shops in CG Road, Law Garden, Prahlad Nagar, Bodakdev, SG Highway, Navrangpura, Maninagar, Satellite; typed offers covering all 16 types plus a few ended and one scheduled; sync each demo shop's offers; re-link reels
- [X] T027 [P] [US5] Category icons for `utensils`, `gamepad-2`, `scissors` in `frontend/src/components/dashboard-bits.tsx`
- [X] T028 [US5] Seed test: after seeding the test database every type has a live offer and a second run adds no rows, in `backend/tests/test_seed.py`

## Phase 8: Polish

- [X] T029 [P] Update `docs/SETUP.md` (new logins shopkeeper5–13, offer types) and `specs/README.md` (002 done, renumber roadmap)
- [X] T030 Run the quality gates from quickstart.md: `uv run pytest`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, then the click-through table

## Dependencies & Execution Order

- Phase 1 → Phase 2 → stories. US1 needs only Phase 2. US2 needs Phase 2 (and reuses US1's card for the preview). US3 needs US2's routes file and form. US4 needs Phase 2. US5 needs Phase 2 (and T027 is UI only).
- Within each story: tests → backend routes → frontend.

## Parallel Opportunities

- Phase 2: T002, T008, T009, T010 alongside T003–T007.
- After Phase 2: US1 (frontend card), US4 backend (T022–T023) and US5 seed (T026–T028) can run side by side.
- Test tasks T013, T017, T022 live in one file but different test functions.

## Implementation Strategy

1. **MVP**: Phases 1–3 + T026 → customers see typed offers from demo data.
2. Add US2 + US3 → shopkeepers manage offers themselves.
3. Add US4 → filters. 4. Polish and gates.
