# Feature Specification: Installable App (PWA)

**Feature Branch**: `013-installable-pwa`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "Yeh jo website hai usko PWA me convert karo, aur iska spec document bhi banao."

## Clarifications

### Session 2026-12-18

These were decided while writing the spec (no open questions were left for the user):

- Q: How much should work without internet? → A: The app opens, its look (fonts, icons, styles,
  scripts) loads from the phone, and a friendly "You're offline" page appears instead of the
  browser's error. Offers, shops, maps and profiles still need the internet. Showing saved copies
  of offers would break principle III (customers must never see a stale or ended offer).
- Q: Can a signed-in page be kept on the phone for offline use? → A: No. Phones are often shared
  in a family or a shop counter. Nothing personal (API answers, signed-in pages, cookies) is
  stored by the app's offline cache, so logging out leaves nothing behind.
- Q: Push notifications ("new offer near you")? → A: Not in this feature. They need a backend
  subscription store and VAPID keys; a later feature can add them on top of this one.
- Q: Where is the install button? → A: In the top bar of the landing page and of every signed-in
  space (admin, shopkeeper, customer), next to the dark-mode toggle. It only shows when the phone
  or browser can actually install the app.
- Q: Which number? → A: 013. Numbers 006–012 are already reserved for planned features in
  `specs/README.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Customer installs ShopNear on their phone (Priority: P1)

A customer opens ShopNear in Chrome on an Android phone. A **Install app** button appears in the
top bar. They tap it, confirm the browser's prompt, and a ShopNear icon (the indigo map-pin logo)
appears on their home screen. Opening it shows ShopNear full screen, without the browser's
address bar, with the indigo top bar matching the phone's status bar, and lands on their own
home (customer home after sign-in).

**Why this priority**: This is the whole ask: ShopNear should feel like an app on a phone, so
customers come back from the home screen instead of searching for the website.

**Independent Test**: On Android Chrome (or desktop Chrome/Edge), open the site, press Install
app, then open the installed app and check it runs in its own window with the ShopNear name and
icon.

**Acceptance Scenarios**:

1. **Given** a browser that supports installing, **When** the page has loaded, **Then** an "Install app" button is visible in the top bar.
2. **Given** the Install app button, **When** the customer taps it and accepts, **Then** the app is installed and the button disappears.
3. **Given** the customer dismisses the browser prompt, **When** they open the site again on a later visit, **Then** the button is back for another try (the browser decides when it offers the install again).
4. **Given** the app is already installed and opened from the home screen, **When** it loads, **Then** no Install app button is shown.
5. **Given** the installed app, **When** it opens, **Then** it shows the name "ShopNear", the brand icon, a standalone window and the brand theme colour.
6. **Given** a signed-in customer, **When** they open the installed app, **Then** they land on their customer home; a signed-out user lands on the login page (with a link to sign up).

---

### User Story 2 - iPhone user adds ShopNear to the home screen (Priority: P1)

Safari on iPhone has no install prompt. When an iPhone user taps **Install app**, a small dialog
explains the two steps: tap the Share button, then "Add to Home Screen". Once added, the icon is
the ShopNear logo (not a screenshot of the page) and the app opens full screen with the name
"ShopNear".

**Why this priority**: Many customers in Ahmedabad use iPhones; without guidance they won't find
Safari's hidden "Add to Home Screen".

**Independent Test**: On an iPhone (or Safari's responsive mode with an iOS user agent), tap
Install app, read the steps, add to home screen, and open it.

**Acceptance Scenarios**:

1. **Given** Safari on iOS and the site not yet added, **When** the page loads, **Then** the Install app button is visible.
2. **Given** the iOS button, **When** tapped, **Then** a dialog shows the Share → Add to Home Screen steps, and can be closed with a button or Escape.
3. **Given** the app was added to the home screen, **When** it opens from there, **Then** it runs full screen with the ShopNear icon and title, and the Install app button is hidden.

---

### User Story 3 - The app copes with no internet (Priority: P2)

A customer opens the installed app on a bus with no signal. Instead of the browser's dinosaur
page they see a ShopNear page: "You're offline. Offers and shops need the internet so they are
always up to date. We'll reload when you're back." with a **Try again** button. If the network
drops while they are already using the app, a small banner says they are offline; when the
signal returns the banner goes away and the page finishes loading by itself.

**Why this priority**: Phones on mobile data lose signal often. A branded offline page and an
offline banner make the app feel reliable, but the core value (live offers) still needs the
network.

**Independent Test**: In Chrome DevTools → Network → Offline, reload a page: the ShopNear offline
page appears. Switch back online: it reloads to the page that was asked for.

**Acceptance Scenarios**:

1. **Given** the app was opened at least once online, **When** a page is opened with no internet, **Then** the ShopNear offline page is shown (with brand colours and fonts), not a browser error.
2. **Given** the offline page, **When** the internet comes back, **Then** the page reloads by itself; **Try again** also reloads.
3. **Given** a signed-in user moving between pages, **When** the network drops, **Then** an "You're offline" banner appears at the top and disappears when the network returns.
4. **Given** the app is offline, **When** any offer or shop data is needed, **Then** no old copy is shown; the screen waits or shows its normal error.

---

### User Story 4 - New versions reach installed apps (Priority: P2)

When the team ships a new version, people who installed the app get it without reinstalling.
The next time they open the app they see the new version (at most one extra open/refresh later
for assets cached by an older version).

**Why this priority**: A cached old version showing wrong screens or calling removed APIs would
be worse than no app at all.

**Independent Test**: Install the app, change some visible text, rebuild and restart, reopen the
app twice: the new text shows.

**Acceptance Scenarios**:

1. **Given** a new deploy, **When** the installed app is opened, **Then** the browser fetches the new service worker (the worker file itself is never cached).
2. **Given** a new service worker version, **When** it activates, **Then** caches from the old version are deleted.
3. **Given** a page's HTML, **When** online, **Then** it always comes from the server (never a stale cached page).

---

### Edge Cases

- **Opened over plain `http://` on the LAN** (`npm run dev:lan` from a phone): browsers only
  allow installing and service workers on HTTPS or `localhost`. The site keeps working as a
  normal website; the Install app button simply does not appear. The quickstart explains how to
  test on a phone over HTTPS.
- **During `npm run dev`**: the service worker is not registered (it would fight with live reload);
  any worker left from a production run on the same address is removed. The manifest and install
  button still work on `localhost`.
- **Log out**: nothing personal was cached, so there is nothing extra to clear.
- **Map tiles** (OpenFreeMap) and other sites: never touched by the service worker; they behave
  exactly as on the website.
- **`/api/*`** (login, refresh, offers, uploads): always go straight to the server; never cached,
  never answered from the cache.
- **Browser without service worker support**: everything works as a normal website.
- **User already installed on desktop and opens the site in a tab**: the browser does not fire
  the install event, so no button shows.
- **Reduced motion**: the offline banner appears without animation when the user asks for reduced motion.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The site MUST serve a web app manifest with: name "ShopNear: local shops, reels and offers", short name "ShopNear", description, `start_url` `/login` (the route guard sends a signed-in user straight to their role's home), `scope` `/`, `display` `standalone`, portrait-friendly orientation, the brand theme and background colours, categories (shopping, lifestyle), and an `id`.
- **FR-002**: The manifest MUST list PNG icons of 192×192 and 512×512 (purpose `any`) and a 512×512 maskable icon whose logo sits inside the safe zone; the site MUST also provide a 180×180 Apple touch icon.
- **FR-003**: Pages MUST declare iOS web-app metadata: capable, title "ShopNear", status bar style matching the brand band.
- **FR-004**: A service worker at `/sw.js`, scope `/`, MUST be registered in production builds only; in development it MUST unregister any existing worker.
- **FR-005**: The service worker MUST pre-cache an offline page and the app icons on install, and delete caches of older versions on activate.
- **FR-006**: The service worker MUST serve hashed build assets (`/_next/static/*`: scripts, styles, self-hosted fonts) and app icons cache-first, and cache them on first use.
- **FR-007**: For page navigations the service worker MUST go to the network first and, only when the network fails, show the cached offline page. It MUST NOT store any page HTML other than the offline page.
- **FR-008**: The service worker MUST NOT handle `/api/*`, non-GET requests, other origins, or Next.js data (RSC) requests; those go to the network untouched.
- **FR-009**: `/sw.js` MUST be served with `Cache-Control: no-cache, no-store, must-revalidate` and a JavaScript content type so updates are picked up on the next open.
- **FR-010**: An **Install app** button MUST appear in the landing page top bar and in the signed-in top bar when (a) the browser fired its install event, or (b) the device is iOS/iPadOS Safari not yet running from the home screen. It MUST be hidden when the app runs standalone or after a successful install.
- **FR-011**: On iOS the button MUST open an accessible dialog with Share → Add to Home Screen steps.
- **FR-012**: An offline page (`/offline`) MUST use the brand look, explain that offers need the internet to stay current, offer **Try again**, and reload by itself when the browser comes back online.
- **FR-013**: Next.js offline handling (`experimental.useOffline`) MUST be on, and a banner in the root layout MUST say when the app is offline and that pending pages will load when the connection returns.
- **FR-014**: The site MUST send basic security headers on all routes: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and frame protection.

### Key Entities

No data or database changes. Two new static files are served to the browser:

- **Web app manifest** (`/manifest.webmanifest`): app identity, colours, icons.
- **Service worker** (`/sw.js`) with a versioned cache (`shopnear-static-v<N>`): offline page, icons, hashed build assets. Holds nothing personal.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Chrome DevTools → Application → Manifest shows no errors or warnings for the manifest, and Chrome offers to install the app on `localhost` and on the HTTPS deployment.
- **SC-002**: The app can be installed on Android Chrome and added to the home screen on iOS Safari in under 30 seconds from opening the site.
- **SC-003**: With the network off, any page of an installed app shows the ShopNear offline page in under 1 second, 100% of the time after one online visit.
- **SC-004**: The Cache Storage in DevTools contains no `/api/` responses and no HTML other than `/offline` after signing in and using every role's pages.
- **SC-005**: After a new deploy, the new version shows by the second open of the installed app.
- **SC-006**: `npx tsc --noEmit`, `npm run lint` and `npm run build` pass; backend tests are unaffected.

## Assumptions

- Production runs behind HTTPS (required by browsers for service workers and install).
- The existing brand mark (indigo gradient square, white map pin, pink dot) is the app icon.
- The route guard (`src/proxy.ts`) already sends a signed-in user who opens `/login` to their
  role's home, so `start_url: "/login"` works for every role without new code. The landing page
  `/` stays the website's front door.
- No new npm dependency is needed: the service worker is a small hand-written file, and the icons
  are generated once with `sharp` (already installed by Next.js) and committed.

## Out of Scope

- Push notifications, background sync, periodic sync.
- Reading offers, shops or maps offline.
- App store packaging (Trusted Web Activity / Play Store).
- Screenshots in the manifest for the richer install sheet (can be added later).
