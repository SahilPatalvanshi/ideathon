# Tasks: AasPass redesign, responsive layout and account cleanup

**Input**: [plan.md](plan.md), [spec.md](spec.md), [contracts/api.md](contracts/api.md)

## Phase 1: Backend foundation

- [x] T001 `app/core/cities.py` with `CITIES`; `users.city` column in `app/models/user.py`; Alembic migration with backfill "Ahmedabad"
- [x] T002 `city` on `RegisterIn` (required, in list), `ProfileUpdateIn` (optional), `UserOut`; register and PATCH /me save it
- [x] T003 `GET /api/public/stats` in `app/api/routes/public.py`, wired in `main.py`
- [x] T004 Seed: every password `Test@1234`, users get city Ahmedabad; print table updated
- [x] T005 Tests `tests/test_city_and_stats.py`; fix existing tests that register without city

## Phase 2: US2 Brand and theme (P1)

- [x] T006 Fonts (Bricolage Grotesque, Plus Jakarta Sans) in `app/layout.tsx`; AasPass metadata and `app/manifest.ts`
- [x] T007 Reference palette tokens (light and dark) in `app/globals.css`
- [x] T008 `components/brand.tsx` AasPass logo; replace every visible "ShopNear"

## Phase 3: US1 Landing page (P1)

- [x] T009 `components/landing/hero-scene-markup.ts` (reference SVG) and scene CSS scoped to `.aas-hero`
- [x] T010 `app/page.tsx`: hero (nav, copy, search), problem, how it works, audiences, live numbers, footer

## Phase 4: US4 + US3 Shell and responsive (P1/P2)

- [x] T011 Collapsible sidebar with remembered state, icon rail tooltips, page name in header
- [x] T012 Responsive pass over every page at 360/768/1280 px

## Phase 5: US5 + US6 Accounts (P1)

- [x] T013 Remove demo accounts from `login-form.tsx`; restyle login/signup layout
- [x] T014 City select (required) and area (optional) in signup and profile forms; `User.city` type

## Phase 6: US7 Maps (P2)

- [x] T015 `mapStyleUrl(theme)`; live style swap in `shops-map.tsx` and `location-map.tsx`

## Phase 7: US8 My shop (P2)

- [x] T016 `shop-details.tsx` view with Edit; `MyShopPage` view/edit modes

## Phase 8: US9 Add-product page (P1)

- [x] T017 `catalog-item-editor.tsx` sectioned page with `item-preview.tsx` and sticky save bar
- [x] T018 Routes `/shopkeeper/catalog/new` and `/shopkeeper/catalog/[id]`; catalog list links there; saved toast

## Phase 9: Polish

- [x] T019 Docs: README, docs/SETUP.md (Test@1234, city), specs/README.md row 009
- [x] T020 Backend tests, tsc, lint, build; browser check at 360/768/1280 in both themes
