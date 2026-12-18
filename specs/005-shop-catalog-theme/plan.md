# Implementation Plan: Shop Setup, Catalog, Ahmedabad Data and New Theme

**Branch**: `005-shop-catalog-theme` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/005-shop-catalog-theme/spec.md`

## Summary

Shopkeepers get their first write access to their own shop: a setup page after signup, an edit
page, and a catalog of products or services with prices and free-form detail rows. Categories
shrink to five, each with a kind (products or services), examples, offer ideas and suggested row
titles. Customers see the catalog on the shop profile. The demo seed grows to about 80 invented
shops across Ahmedabad. The whole UI moves to an indigo + pink palette with Poppins headings.

Approach: one Alembic migration (category `kind` + `sort_order`, new `catalog_items` table with
detail rows stored as an ordered JSONB list, and a data step that maps old categories to new
ones). Category descriptions live in one Python module that both the API and the seed read. New
routes under `/api/shopkeeper/shop` and `/api/shopkeeper/catalog`, one new customer route
`/api/customer/shops/{id}/catalog`. Frontend: shopkeeper layout guard → `/shopkeeper/setup`,
pages `/shopkeeper/shop` and `/shopkeeper/catalog`, a MapLibre pin picker, a Products/Services
section on the shop profile, offer-idea chips in the offer form, and new theme tokens.

## Technical Context

**Language/Version**: Python 3.12 (backend), TypeScript 5 / React 19 (frontend)
**Primary Dependencies**: FastAPI, SQLAlchemy 2, Alembic, Pydantic 2; Next.js 16, Tailwind 4, shadcn/ui (Base UI), MapLibre GL 5 (already installed)
**Storage**: PostgreSQL 17 (JSONB for detail rows, as offers already use for `details`)
**Testing**: pytest against the test database; `tsc --noEmit`, `npm run lint`, `npm run build`; browser check
**Target Platform**: Web, mobile-first (375px), desktop
**Project Type**: Web application (backend + frontend)
**Performance Goals**: Shop profile and catalog load in under 1 s locally with 80 shops × 8 items
**Constraints**: Ahmedabad only (bounding box check); no uploads (photo links only); no orders/payments
**Scale/Scope**: ~80 demo shops, ~500 catalog items, 5 categories; 3 new shopkeeper pages, 1 customer section

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Two sides, three roles | Shop setup and catalog are shopkeeper-only (`/shopkeeper/*`, `/api/shopkeeper/*`); customer reads via `/api/customer/*` | Pass |
| II. Security on the server | Every new route uses `ShopkeeperUser` / `CustomerUser`; ownership checked by `owner_id`; another owner's item returns 404 | Pass |
| III. Fresh information only | Catalog has no dates; offers logic unchanged | Pass |
| IV. Tested before merged | New tests for shop create/edit, bounds, catalog CRUD + ownership, customer visibility, category mapping, seed | Pass |
| V. Mobile-first, accessible | Forms labelled, row errors beside the row, 44px targets, contrast checked. **Visual direction changes** from "market orange + map blue, Plus Jakarta Sans" to "indigo + pink, Poppins headings" → constitution amended (MINOR, 1.1.0) | Pass with amendment |
| VI. Simple and local first | Catalog is a showcase, no cart/stock/orders; detail rows are a JSONB list, not a new table | Pass |

Post-design re-check: still passes; no extra projects or abstractions were added.

## Project Structure

### Documentation (this feature)

```text
specs/005-shop-catalog-theme/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── alembic/versions/<new>_categories_v2_catalog_items.py
├── app/
│   ├── catalog/            # NEW: categories.py (the five categories), service_area.py
│   ├── models/shop.py      # Category.kind/sort_order, CatalogItem
│   ├── schemas/__init__.py # CategoryOut extended, ShopIn, CatalogItemIn/Out
│   └── api/routes/
│       ├── my_shop.py      # NEW: /shopkeeper/shop + /shopkeeper/catalog
│       ├── shops.py        # + /customer/shops/{id}/catalog, catalog_count
│       ├── places.py       # + shopkeeper copy of search/reverse
│       └── dashboards.py   # /categories returns kind, examples, ideas
├── scripts/seed.py         # 5 categories, ~80 shops, catalog items
└── tests/test_my_shop.py, test_catalog.py, test_seed.py (updated)

frontend/src/
├── app/shopkeeper/{setup,shop,catalog}/page.tsx
├── app/globals.css, app/layout.tsx           # theme tokens, Poppins
├── components/app-shell.tsx, brand.tsx         # indigo header band
├── components/shopkeeper/{shop-form,location-picker,catalog-manager,catalog-item-form,shop-guard}.tsx
├── components/shops/{shop-profile,catalog-list}.tsx
├── components/offers/offer-form.tsx            # offer-idea chips
└── components/customer/customer-dashboard.tsx  # category tiles
```

**Structure Decision**: Keep the existing backend/frontend split. New backend code goes in one
new route module for the owner's shop and catalog, and one small `app/catalog` package for the
category definitions and service area, read by API and seed alike.

## Complexity Tracking

No constitution violations need justifying. The visual-direction note is amended, not violated.
