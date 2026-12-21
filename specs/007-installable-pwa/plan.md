# Implementation Plan: Installable App (PWA)

**Branch**: `013-installable-pwa` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/007-installable-pwa/spec.md`

## Summary

Make the ShopNear website installable on phones and desktops and give it a branded offline
experience, without caching anything personal or any offer data. Frontend only; the backend and
database do not change.

Approach, following the Next.js 16 guides bundled in
`frontend/node_modules/next/dist/docs/app/guides/progressive-web-apps.md` and `offline-support.md`:

1. `src/app/manifest.ts` (Next.js metadata file convention) → `/manifest.webmanifest`, linked
   automatically from every page.
2. PNG icons in `public/icons/`, generated once from the brand mark by
   `frontend/scripts/generate-icons.mjs` (uses `sharp`, already installed by Next.js) and committed.
3. A small hand-written service worker `public/sw.js` (no Serwist / Workbox dependency):
   pre-cache `/offline` + icons; cache-first for `/_next/static/*` and `/icons/*`; network-first
   for navigations with the offline page as fallback; everything else untouched.
4. `PwaRegister` client component in the root layout: registers `/sw.js` in production, removes
   it in development.
5. `InstallAppButton` client component (`beforeinstallprompt` on Chromium, a how-to dialog on iOS)
   in the landing page and app-shell top bars.
6. `experimental.useOffline` in `next.config.ts` + `OfflineBanner` (uses `useOffline` from
   `next/offline`) in the root layout; `/offline` page.
7. `headers()` in `next.config.ts`: no-cache for `/sw.js`, basic security headers everywhere.

## Technical Context

**Language/Version**: TypeScript 5 / React 19, plain JavaScript for the service worker
**Primary Dependencies**: Next.js 16.5 (App Router, Cache Components, Partial Prefetching), Tailwind 4, shadcn/ui (Base UI); no new packages
**Storage**: Browser Cache Storage only (static assets); no database change
**Testing**: `npx tsc --noEmit`, `npm run lint`, `npm run build`; browser check with `npm run build && npm start` (DevTools → Application → Manifest / Service workers / Cache storage, Network → Offline)
**Target Platform**: Android Chrome, iOS Safari 16.4+, desktop Chrome / Edge; other browsers get the normal website
**Project Type**: Web application (frontend change only)
**Performance Goals**: Offline page within 1 s offline; repeat visits load scripts, styles and fonts from cache
**Constraints**: HTTPS or `localhost` required by browsers; no personal data or `/api` responses cached; offers never shown from cache
**Scale/Scope**: ~8 new files, 4 edited files

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Two sides, three roles | Install button and offline banner are the same for all roles; `start_url` `/login` lets the existing guard route each role home | Pass |
| II. Security on the server | No auth change. The worker never touches `/api/*` or cookies and stores no signed-in HTML, so a shared phone keeps nothing after logout. Security headers added | Pass |
| III. Fresh information only | Offers, shops and pages always come from the network; only hashed static assets and the offline page are cached | Pass |
| IV. Tested before merged | No access rule changes, so no new backend tests; tsc, lint and build must pass; manual install/offline check in quickstart | Pass |
| V. Mobile-first, accessible | Install button is a 44px icon button with a label; iOS dialog is the shadcn Dialog (focus trap, Escape); offline banner uses `role="status"`; brand colours, both themes | Pass |
| VI. Simple and local first | ~100-line hand-written service worker instead of a library; no push notifications | Pass |

Post-design re-check: still passes.

## Project Structure

### Documentation (this feature)

```text
specs/007-installable-pwa/
├── spec.md
├── plan.md          # this file
├── tasks.md
└── quickstart.md    # how to try install and offline locally and on a phone
```

### Source Code (repository root)

```text
frontend/
├── next.config.ts                     # edit: experimental.useOffline, headers()
├── scripts/generate-icons.mjs         # new: brand mark → PNG icons
├── public/
│   ├── sw.js                          # new: service worker
│   └── icons/                         # new: icon-192.png, icon-512.png, maskable-512.png, apple-touch-icon.png
└── src/
    ├── app/
    │   ├── layout.tsx                 # edit: appleWebApp metadata, icons, PwaRegister, OfflineBanner
    │   ├── manifest.ts                # new
    │   ├── offline/page.tsx           # new
    │   └── page.tsx                   # edit: InstallAppButton in the top bar
    └── components/
        ├── app-shell.tsx              # edit: InstallAppButton in the top bar
        └── pwa/
            ├── pwa-register.tsx       # new
            ├── install-app-button.tsx # new
            ├── offline-banner.tsx     # new
            └── offline-reload.tsx     # new: Try again + auto reload on the offline page
```

**Structure Decision**: Everything lives in the existing `frontend/` app. PWA client pieces are
grouped under `src/components/pwa/`.

## Design Details

### Service worker caching rules (`public/sw.js`)

| Request | Strategy | Why |
|---|---|---|
| Not GET, other origin (map tiles, Google Maps) | not handled | Behave exactly like the website |
| `/api/*` | not handled | Personal data and live offers (principles II, III) |
| RSC / prefetch requests (`RSC` header or `_rsc` param) | not handled | Next.js `useOffline` retries these itself |
| Navigation (`request.mode === "navigate"`) | network first → cached `/offline` | No stale or personal pages |
| `/_next/static/*`, `/icons/*` | cache first, store on first use | File names are content-hashed, safe forever |
| Anything else | not handled | Keep it simple |

Cache name `shopnear-static-v1`; bump `VERSION` in `sw.js` when its rules change. On `activate`,
caches not matching the current name are deleted and `clients.claim()` is called; `install`
calls `skipWaiting()`. Because HTML is never cached, a new deploy is seen on the next open; old
hashed assets are simply unused.

### Install button logic

- Listen for `beforeinstallprompt` (call `preventDefault()`, keep the event) and `appinstalled`.
- Hide when `matchMedia("(display-mode: standalone)")` matches or `navigator.standalone` is true.
- iOS detection: iPhone/iPad/iPod user agent, or `MacIntel` with touch points (iPadOS), and not standalone.
- Rendered as a ghost icon button (Download icon) so it fits both top bars; the label "Install app"
  is in `aria-label` and a tooltip.

### Dev vs production

`next dev` serves unhashed, changing chunks with live reload, so the worker is not registered
there and any old registration on `localhost:3000` is removed. Install still works in dev since
Chromium only needs the manifest.

## Complexity Tracking

None.
