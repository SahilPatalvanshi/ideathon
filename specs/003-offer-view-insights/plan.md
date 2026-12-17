# Implementation Plan: Offer view insights

**Branch**: `003-offer-view-insights` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

Record a view each time a customer opens an offer (at most once per 10 minutes per customer and
offer). Customers get an offer details panel with shop contact and map. Admins get an **Offer
insights** page with views, unique viewers and full viewer details; shopkeepers see views and
viewers on their own offers, with names and areas only.

## Technical Context

**Language/Version**: Python 3.12+; TypeScript 5 / Node 24

**Primary Dependencies**: FastAPI, SQLAlchemy 2, Alembic; Next.js 16, Tailwind CSS 4, shadcn/ui (Base UI)

**Storage**: PostgreSQL 17, new `offer_views` table ([data-model.md](./data-model.md))

**Testing**: pytest on the test database; `tsc`, ESLint, `next build`

**Target Platform**: Web, mobile-first

**Project Type**: Web application

**Performance Goals**: Insights lists in one query each (aggregates with GROUP BY)

**Constraints**: Shopkeeper responses must never contain customer email or phone

**Scale/Scope**: 1 table, 6 endpoints (+3 extended), 1 new admin page, 2 dialogs, 1 detail sheet

## Constitution Check

| Principle | Status |
|---|---|
| I. Roles | ✅ Customers record, shopkeepers see own offers, admin sees all |
| II. Security on the server | ✅ Role guards; separate response models per role; ownership → 404 |
| III. Fresh information | ✅ Only live offers can be opened by customers |
| IV. Tested | ✅ View rule, privacy (no email/phone for shopkeepers), access, aggregates |
| V. Mobile-first UI | ✅ Detail opens as a sheet; viewer lists as cards on phones, table on desktop |
| VI. Simple | ✅ One table, aggregates computed on read |

No violations; unchanged after design.

## Project Structure

### Documentation

```text
specs/003-offer-view-insights/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md, tasks.md
├── contracts/offer-views-api.md
└── checklists/requirements.md
```

### Source Code

```text
backend/
├── app/models/offer_view.py           # NEW OfferView
├── app/offers/views.py                # NEW: record_view, stats per offer, viewer summaries
├── app/schemas/__init__.py            # OfferOut + views/viewers; OfferDetail; viewer models; AdminOfferPage
├── app/api/routes/offers.py           # customer detail + view; shopkeeper viewers; counts on list
├── app/api/routes/admin.py            # /admin/offers, /admin/offers/{id}/viewers, stats totals
├── app/api/routes/dashboards.py       # shopkeeper totals + per-offer counts
├── alembic/versions/                  # NEW migration
├── scripts/seed.py                    # demo views
└── tests/test_offer_views.py          # NEW
frontend/src/
├── components/offer-reel-cards.tsx            # OfferCard: onOpen overlay, stats line
├── components/offers/offer-detail-sheet.tsx   # NEW customer detail + view recording
├── components/offers/viewers-dialog.tsx       # NEW shopkeeper viewers (name, area)
├── components/admin/offer-insights.tsx        # NEW admin page + full viewers sheet
├── app/admin/offers/page.tsx                  # NEW
├── components/app-shell.tsx                   # admin nav "Offer insights"
└── customer / shopkeeper / admin dashboards   # wire up open, counts and totals
```

## Complexity Tracking

None.
