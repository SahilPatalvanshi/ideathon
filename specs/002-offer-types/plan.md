# Implementation Plan: Offer types beyond percentage discounts

**Branch**: `002-offer-types` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

Turn the single "N% off" offer into 16 typed offers. Each type is defined once on the backend
(fields, validation, headline and summary rules) in a registry; the API serves that registry so the
shopkeeper form renders fields generically and previews the badge from the server. Customers get a
filterable Offers page with counts per type. The seed adds 9 fictional Ahmedabad shops so every type
has a live demo offer.

## Technical Context

**Language/Version**: Python 3.12+; TypeScript 5 / Node 24

**Primary Dependencies**: FastAPI, SQLAlchemy 2, Alembic, Pydantic 2; Next.js 16, React 19, Tailwind CSS 4, shadcn/ui (Base UI), sonner

**Storage**: PostgreSQL 17: `offers` gains `offer_type` enum, `details` JSONB, `terms`, `badge_text`; `discount_percent` removed ([data-model.md](./data-model.md))

**Testing**: pytest on the test database; `tsc`, ESLint, `next build`

**Target Platform**: Web, mobile-first

**Project Type**: Web application (backend + frontend)

**Performance Goals**: Offers page in one request; preview responds while typing (debounced 300 ms)

**Constraints**: One source of truth for badge rules (server); no breaking change for reels and saves

**Scale/Scope**: 16 types, ~6 new endpoints, 4 new pages, 9 new demo shops

## Constitution Check

| Principle | Status |
|---|---|
| I. Two sides, three roles | ✅ Shopkeeper CRUD under `/api/shopkeeper/offers`; customer list under `/api/customer/offers`; type list public |
| II. Security on the server | ✅ `require_roles` on every route; offers looked up by owner (404 otherwise); strict per-type validation, unknown detail keys rejected |
| III. Fresh information only | ✅ Customers only get `live` offers; status computed from dates; scheduled offers hidden |
| IV. Tested | ✅ Tests for all 16 badge rules, validation, ownership, filters, status; quality gates in [quickstart.md](./quickstart.md) |
| V. Mobile-first UI | ✅ Type picker as a 2-column grid on phones; filter chips scroll horizontally; 44px targets; labelled fields with inline errors |
| VI. Simple, MVP only | ✅ No media upload, no comparison view (later features) |

No violations. Re-checked after Phase 1 design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/002-offer-types/
├── spec.md
├── plan.md            # this file
├── research.md        # decisions
├── data-model.md      # table changes and the 16 types
├── quickstart.md      # how to validate
├── contracts/
│   └── offers-api.md
├── checklists/
│   └── requirements.md
└── tasks.md           # /speckit-tasks
```

### Source Code

```text
backend/
├── app/offers/
│   ├── types.py          # NEW: OFFER_TYPES registry: details models, field metadata, headline/summary
│   └── money.py          # NEW: Indian rupee formatting
├── app/models/shop.py    # Offer: offer_type, details, terms, badge_text; status helper
├── app/schemas/          # OfferIn, OfferOut (+headline, summary, status), OfferTypeOut, CustomerOfferPage
├── app/api/routes/
│   ├── offers.py         # NEW: /offer-types, /shopkeeper/offers CRUD + preview, /customer/offers
│   └── dashboards.py     # uses the new OfferOut builder
├── alembic/versions/     # NEW migration: typed offers
├── scripts/seed.py       # 13 shops, offers of all 16 types
└── tests/
    ├── test_offer_types.py   # NEW: headline/summary per type, validation
    └── test_offers_api.py    # NEW: CRUD, ownership, preview, customer filter, status
frontend/src/
├── lib/types.ts                         # Offer + OfferType types
├── components/offer-reel-cards.tsx      # OfferCard shows headline, type, coupon copy, terms
├── components/offers/offer-type-icon.tsx        # NEW
├── components/offers/offer-form.tsx             # NEW: type picker, generic fields, live preview
├── components/offers/shopkeeper-offers.tsx      # NEW: list with status, edit, delete
├── components/offers/customer-offers.tsx        # NEW: filter chips with counts
├── app/shopkeeper/offers/page.tsx, new/page.tsx, [id]/page.tsx   # NEW
├── app/customer/offers/page.tsx                 # NEW
└── components/app-shell.tsx             # "Offers" nav enabled for shopkeeper and customer
```

**Structure Decision**: Same web-app layout as feature 001; the offer type registry gets its own
`app/offers/` package so routes stay thin.

## Phase 0: Research

See [research.md](./research.md). Key choices: one table + JSONB details validated by per-type
Pydantic models; server-built headlines with a preview endpoint; form driven by `/api/offer-types`.

## Phase 1: Design

- [data-model.md](./data-model.md): columns, the 16 types with fields and headline rules, migration.
- [contracts/offers-api.md](./contracts/offers-api.md): endpoints and payloads.
- [quickstart.md](./quickstart.md): migrate, seed, test and click-through checks.

## Complexity Tracking

None.
