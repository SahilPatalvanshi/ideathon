# Implementation Plan: AasPass redesign, responsive layout and account cleanup

**Branch**: `015-aaspass-redesign` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

## Summary

Rebrand the app to AasPass with the palette, fonts and animated hero of the reference page; make the
shell responsive with a collapsible sidebar; drop the dev login box; set all seed passwords to
Test@1234; add `users.city`; make both maps follow the theme; turn My shop into a details view with
an Edit mode; and move the catalog item form to its own sectioned page with a live preview.

## Technical Context

**Language/Version**: Python 3.12 (FastAPI, SQLAlchemy 2, Alembic); TypeScript 5 (Next.js 16, React 19)
**Primary Dependencies**: Tailwind 4, shadcn/ui, next-themes, maplibre-gl (OpenFreeMap styles), lucide-react
**Storage**: PostgreSQL 17; one new nullable column `users.city` (backfilled "Ahmedabad")
**Testing**: pytest (backend), `tsc --noEmit`, `npm run lint`, `npm run build`, browser checks at 360/768/1280 px
**Target Platform**: Web and installed PWA, phones to desktops
**Constraints**: WCAG AA contrast in both themes; reduced motion respected; no new paid services

## Constitution Check

- Security first: the new stats endpoint is public but returns only four counts; no user data.
- Simple and testable: one column, one endpoint, frontend-only changes elsewhere.
- Accessibility: focus rings, 44 px targets, tooltips and labels on the icon rail, still scene under reduced motion.
- No principle is broken; no Complexity Tracking entry needed.

## Design decisions

1. **Theme tokens.** Replace the indigo/pink tokens in `globals.css` with the reference palette.
   Light: page `#fff6ef`, ink `#3b1f73`, primary `#e2561a` (orange) with white text, secondary
   lavender `#f4eefb`. Dark: page `#1a0d2e`, card `#2c1858`, primary `#ff7a2b` with dark ink text.
   The `bg-band` header becomes deep purple in both themes. Fonts with `next/font/google`:
   Bricolage Grotesque (`--font-heading`) and Plus Jakarta Sans (`--font-sans`).
2. **Hero scene.** The reference SVG body is copied once into `components/landing/hero-scene-markup.ts`
   (a constant string, our own static asset) and rendered with `dangerouslySetInnerHTML` inside an
   `<svg>` element. Its CSS (variables, animations, reduced motion) moves to `globals.css` scoped to
   `.aas-hero`, keyed on `.dark` instead of `data-theme`. `preserveAspectRatio` switches to
   `xMidYMin slice` under 820 px, as in the reference script, via a tiny client component.
3. **Landing stats.** `GET /api/public/stats` (no auth) returns `{shops, items, live_offers, areas}`
   counted over active shopkeepers' shops. The landing page is a server component and fetches it
   from the backend with a 5-minute revalidate; on failure the numbers section is left out.
4. **Hero search.** The form posts to `/customer/search?q=…`. The existing proxy already sends
   logged-out visitors to `/login?next=…`, so they land on the results after logging in.
5. **Sidebar.** `AppShell` keeps `collapsed` in `localStorage("aaspass-sidebar")`; read after mount
   to avoid a hydration mismatch. Collapsed width 4.5 rem, links show icons with a `Tooltip`. The
   header shows the current nav item's label.
6. **Maps.** `lib/map-style.ts` exports `mapStyleUrl(theme)`: `liberty` (light) or `dark`. Both
   map components read `resolvedTheme` and call `map.setStyle(url)` when it changes; markers are DOM
   elements and survive the style swap.
7. **City.** `app/core/cities.py` holds `CITIES`. `RegisterIn.city` is required and must be in the
   list; `ProfileUpdateIn.city` optional, same check; `UserOut.city`. Alembic migration adds the
   column and backfills. The frontend mirrors the list in `lib/cities.ts` and shows a `<select>`.
8. **Seed password.** `PASSWORDS` in `scripts/seed.py` becomes `Test@1234` for every role; seed
   users get city Ahmedabad. `LoginForm` loses the demo block. Docs updated.
9. **My shop.** `MyShopPage` gets a `mode` state: `view` renders `ShopDetails` (cards plus the
   read-only `LocationMap`) with an Edit button; `edit` renders the existing `ShopForm` with Cancel.
10. **Catalog item page.** New routes `/shopkeeper/catalog/new` and `/shopkeeper/catalog/[id]`
    render `CatalogItemEditor`: the existing form logic regrouped into section cards, plus an
    `ItemPreview` card (sticky on `lg`), and a sticky action bar. The catalog list links to these
    pages instead of opening the dialog. After save it goes back with `?saved=<id>` for the toast.

## Project Structure

### Documentation (this feature)

```text
specs/009-aaspass-redesign/
├── spec.md
├── plan.md
├── tasks.md
├── contracts/api.md
└── checklists/requirements.md
```

### Source Code

```text
backend/
├── alembic/versions/…_user_city.py         # new
├── app/core/cities.py                      # new
├── app/api/routes/public.py                # new: /public/stats
├── app/schemas/__init__.py                 # city on register/profile/out
├── app/models/user.py                      # city column
├── scripts/seed.py                         # Test@1234, city
└── tests/test_city_and_stats.py            # new

frontend/src/
├── app/layout.tsx, app/globals.css, app/manifest.ts
├── app/page.tsx                            # new landing
├── components/landing/*                    # hero scene, stats, sections
├── components/brand.tsx, app-shell.tsx
├── components/auth/login-form.tsx, signup-form.tsx, profile-form.tsx
├── components/nearby/shops-map.tsx, components/shopkeeper/location-map.tsx, lib/map-style.ts
├── components/shopkeeper/shop-pages.tsx, shop-details.tsx (new)
├── app/shopkeeper/catalog/new/page.tsx, app/shopkeeper/catalog/[id]/page.tsx (new)
└── components/shopkeeper/catalog-item-editor.tsx, item-preview.tsx (new)
```
