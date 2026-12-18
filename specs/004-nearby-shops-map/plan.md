# Implementation Plan: Nearby shops map and shop profile

**Branch**: `004-nearby-shops-map` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

A customer **Nearby** page with an OpenStreetMap map (Leaflet + React Leaflet), the customer's
location, shop pins filtered on the server by category, radius and discount, and a preview card per
shop. A customer **Shop profile** page with details, live offers, reels, Save and an Open in Google
Maps link. Backend adds four read endpoints and a save toggle under `/api/customer/shops`, a derived
discount % for offers, and three optional image columns.

## Technical Context

**Language/Version**: Python 3.12+; TypeScript 5 / Node 24

**Primary Dependencies**: FastAPI, SQLAlchemy 2, Alembic; Next.js 16, Tailwind CSS 4, shadcn/ui (Base UI); **new:** `leaflet`, `react-leaflet` 5, `@types/leaflet`

**Storage**: PostgreSQL 17; `shops.logo_url`, `shops.cover_url`, `offers.image_url` (all nullable)

**Testing**: pytest on the test database; `tsc`, ESLint, `next build`

**Target Platform**: Web, mobile-first

**Performance Goals**: Nearby search in 2 queries (shops in a bounding box, then their live offers); haversine in Python on the small candidate set

**Constraints**: No paid map APIs or keys; Leaflet loads only in the browser (`next/dynamic` with `ssr: false`)

**Scale/Scope**: 1 migration, 6 endpoints, 2 pages, ~6 components

## Constitution Check

| Principle | Status |
|---|---|
| I. Roles | ✅ Customer-only feature; routes under `/api/customer/shops/*`, pages under `/customer/*` |
| II. Security on the server | ✅ `CustomerUser` guard on every endpoint; image URLs validated as http(s) |
| III. Fresh information | ✅ Live = `start_date <= today <= end_date` in every query; reel offers hidden once ended |
| IV. Tested | ✅ Distance, radius, filters, live-only offers, best offer, save toggle, role checks |
| V. Mobile-first UI | ✅ Full-height map, bottom preview card on phones, 44px targets, reduced motion respected |
| VI. Simple | ✅ Discount % derived from existing offer details; no PostGIS |

No violations.

## Key decisions

See [research.md](./research.md).

1. **Routes**: `/api/customer/shops/nearby`, `/{id}`, `/{id}/offers`, `/{id}/reels`, `POST|DELETE /{id}/save` (constitution I). Query names as requested: `latitude`, `longitude`, `radius` (metres), `category` (slug), `minimum_discount`, `has_active_offers`.
2. **Distance**: haversine with mean Earth radius 6,371,008.8 m; a lat/lng bounding box narrows rows in SQL first.
3. **Discount %**: `discount_percent(offer_type, details)` in `app/offers/types.py` (FR-007), exposed as `OfferOut.discount_percent`.
4. **No location**: `latitude`/`longitude` are optional together; without them radius is ignored and `distance_m` is `null`.
5. **Directions**: `directions_url` = shop's `google_maps_url`, else `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`.
6. **Map UI**: Leaflet `divIcon` pins (no image assets to bundle), standard OpenStreetMap tiles with the required attribution.

## Project Structure

### Documentation

```text
specs/004-nearby-shops-map/
├── spec.md, plan.md, research.md, data-model.md, tasks.md
├── contracts/nearby-shops-api.md
└── checklists/requirements.md
```

### Source Code

```text
backend/
├── alembic/versions/…_shop_and_offer_images.py   # NEW migration
├── app/models/shop.py                             # + logo_url, cover_url, image_url
├── app/offers/types.py                            # + discount_percent()
├── app/offers/serialize.py                        # + image_url, discount_percent in OfferOut
├── app/geo.py                                     # NEW haversine + bounding box
├── app/schemas/__init__.py                        # + NearbyShop, NearbyShopPage, ShopProfile, SaveState
├── app/api/routes/shops.py                        # NEW customer shop endpoints
├── app/main.py                                    # register router
└── tests/test_nearby_shops.py                     # NEW

frontend/src/
├── app/customer/nearby/page.tsx                   # NEW
├── app/customer/shops/[id]/page.tsx               # NEW
├── components/nearby/nearby-shops.tsx             # filters, list, state, preview
├── components/nearby/shops-map.tsx                # Leaflet map (browser only)
├── components/nearby/shop-preview.tsx             # preview card
├── components/nearby/use-location.ts              # geolocation hook
├── components/shops/shop-profile.tsx              # profile page and reel player
├── components/app-shell.tsx                       # + Nearby nav item
└── lib/types.ts, lib/geo.ts                       # types, distance formatting, directions
```
