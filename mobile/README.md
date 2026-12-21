# AasPass mobile (Expo)

AasPass as a React Native app for all three roles. It talks to the same FastAPI backend (same APIs) as
the website; after login each role lands on its own tabs:

| Role | Tabs |
| --- | --- |
| **Customer** | Home, Search, Nearby (map), Reels, Offers, shop pages, Profile |
| **Shopkeeper (merchant)** | Dashboard (stats + insights), Offers (create/edit any offer type, live preview, who viewed), Catalog (products/services, detail rows, AI search tags), Reels (upload video, attach offer/products, reply to comments), My shop (set up / edit, pin by GPS or area search) |
| **Admin** | Overview (platform stats + charts), Users (search, change role, activate/deactivate), Offers, Reports (hide / restore / dismiss reported reels) |

Signup lets you pick *I shop* (customer) or *I own a shop* (shopkeeper).

## Run it

Everything runs from the **localhost** app, project *ShopNear (Ideathon)*:

| Service | What it is |
| --- | --- |
| `backend` | API on `localhost:8000` (enough for the browser) |
| `backend-lan` | Same API on `0.0.0.0:8000`, so a phone on your Wi-Fi can reach it. Stop `backend` first: they share the port. |
| `mobile` | Expo dev server on port 8081 (web + Expo Go) |

### In the browser

Start `backend` and `mobile`, then open <http://localhost:8081>.
Demo logins (password `Test@1234`): `customer1@example.com`, `shopkeeper1@example.com`, `admin@example.com`.

### On a phone (Expo Go)

1. Install **Expo Go** from the Play Store / App Store. The phone and this PC must be on the same Wi-Fi.
2. Stop `backend`, then start `mobile` (it starts `backend-lan` first; that one also serves `localhost:8000`, so the website keeps working).
3. In Expo Go, choose *Enter URL manually* and type `exp://<your PC's Wi-Fi IP>:8081`
   (find the IP with `ipconfig`, *IPv4 Address*). Or run `npm start` in a terminal here to get a QR code.
4. If the app can't load or can't log in, allow Node.js and Python through Windows Firewall
   (private networks) for ports 8081 and 8000.

The app finds the API at `http://<the IP Expo Go connected to>:8000`. To point it somewhere else, set
`EXPO_PUBLIC_API_URL` (for example `http://192.168.1.20:8000`) before starting Expo.

### Without the localhost app

```bash
npm install
npm start        # Expo Go + web, prints a QR code
npm run web      # browser only, on http://localhost:8081
```

The backend has to be running (`uv run uvicorn app.main:app --reload --host 0.0.0.0` in `backend/` for phones).

## How it fits together

- `src/app/` - screens (expo-router). `(auth)` is login/signup, `(customer)` the customer tabs, `shops/[id]` the shop page,
  `shopkeeper/` the merchant tabs and forms, `admin/` the admin tabs. The root layout picks the group by role.
- `src/lib/api.ts` - fetch wrapper with the same cookie auth as the website. Refresh is single-flight
  because the backend logs out every session when a refresh token is reused. On phones the access token
  is also sent as a `Cookie` header for videos and images, which are behind login.
- `src/components/map/` - the website's MapLibre map (OpenFreeMap tiles, no key) as one HTML page,
  shown in a WebView on phones and an iframe on web.
- `src/lib/theme.tsx` - the website's colours, fonts and light/dark mode.

## Checks

```bash
npm run typecheck
npm run lint
```
