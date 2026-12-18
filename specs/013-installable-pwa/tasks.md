# Tasks: Installable App (PWA)

**Input**: [plan.md](plan.md), [spec.md](spec.md)
**Tests**: no access rules change, so no new backend tests; tsc, lint, build and the manual checks in [quickstart.md](quickstart.md).

## Phase 1: Foundation (blocks all stories)

- [x] T001 `frontend/scripts/generate-icons.mjs`: draw the brand mark (indigo gradient, white map pin, pink dot) as SVG and write `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png` (logo inside the 80% safe zone, full-bleed background) and `apple-touch-icon.png` (180); run it and commit the PNGs
- [x] T002 `frontend/src/app/manifest.ts`: name, short_name, description, id, start_url `/login`, scope `/`, display `standalone`, orientation, colours, categories, icons

## Phase 2: US1 + US2 Install on Android / desktop / iOS (P1)

- [x] T003 [US1] Root layout metadata: `applicationName`, `appleWebApp` (capable, title, status bar style), Apple touch icon
- [x] T004 [US1] `src/components/pwa/install-app-button.tsx`: `beforeinstallprompt` / `appinstalled`, hidden when standalone
- [x] T005 [US2] Same component: iOS detection and the Share → Add to Home Screen dialog
- [x] T006 [US1] Add the button to the landing page top bar (`src/app/page.tsx`) and the app shell top bar (`src/components/app-shell.tsx`)

## Phase 3: US3 Offline (P2)

- [x] T007 [US3] `frontend/public/sw.js` with the caching rules in plan.md
- [x] T008 [US3] `src/components/pwa/pwa-register.tsx` (production: register; dev: unregister) in the root layout
- [x] T009 [US3] `src/app/offline/page.tsx` + `src/components/pwa/offline-reload.tsx` (Try again, reload on `online`)
- [x] T010 [US3] `experimental.useOffline` in `next.config.ts`; `src/components/pwa/offline-banner.tsx` in the root layout

## Phase 4: US4 Updates and headers (P2)

- [x] T011 [US4] `headers()` in `next.config.ts`: `/sw.js` no-cache + JS content type; nosniff, referrer policy, frame protection on all routes
- [x] T012 [US4] Versioned cache name and old-cache cleanup in `sw.js` (`activate`)

## Phase 5: Polish

- [x] T013 `npx tsc --noEmit`, `npm run lint`, `npm run build` pass
- [x] T014 Browser check (production build, headless Chrome): no installability errors, manifest has no errors, worker active and controlling, offline page shows (styled, hydrated) for any URL, Cache Storage has 29 entries with no `/api` and no HTML except `/offline`
- [ ] T016 Tap the Install app button on a real Android phone and an iPhone (headless Chrome never fires the install prompt, so the button itself was not exercised)
- [x] T015 Add 013 to `specs/README.md`; quickstart for phone testing
