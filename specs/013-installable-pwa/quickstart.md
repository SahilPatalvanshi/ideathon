# Quickstart: Installable App (PWA)

The service worker only runs in a **production build**. `npm run dev` still shows the Install app
button on `localhost` (Chrome needs only the manifest), but offline caching is off there.

## 1. Try it on this computer

```powershell
cd frontend
npm run build
npm run start -- --port 3100
```

Open `http://localhost:3100` in Chrome or Edge (the backend must be running for sign-in).

- **Install**: the download icon in the top bar (or the install icon in the address bar) → Install.
  The app opens in its own window. Remove it from `chrome://apps` or the app window's ⋮ menu.
- **DevTools → Application → Manifest**: name, icons (including maskable) and no errors.
- **DevTools → Application → Service workers**: `/sw.js` is activated and running.
- **DevTools → Application → Cache storage → `shopnear-static-v1`**: only `/offline`, `/icons/*`
  and `/_next/static/*`. Never `/api/*` or a signed-in page, even after using every role.
- **Offline**: DevTools → Network → **Offline**, then reload any page → the ShopNear "You're
  offline" page, with the same address. Untick Offline → it reloads by itself.
- **Offline banner**: while moving between pages, switch to Offline → a dark banner appears at the top.

## 2. Try it on a phone

Browsers allow installing and service workers only on **HTTPS** (or `localhost`), so
`npm run dev:lan` over `http://192.168.x.x:3000` works as a website but can't be installed.
Options:

- **Android + USB**: `chrome://inspect/#devices` on the computer → Port forwarding `3100 →
  localhost:3100`, then open `http://localhost:3100` on the phone.
- **Any phone**: put the production build behind an HTTPS tunnel (for example Cloudflare Tunnel
  or ngrok) and open the HTTPS address. Make sure `BACKEND_URL` still points at the backend.
- **Deployed site**: any host with HTTPS works as is.

On **iPhone (Safari)**: tap the download icon → follow Share → Add to Home Screen.

## 3. Shipping a change

- Changing the logo: edit `frontend/scripts/generate-icons.mjs`, run `node scripts/generate-icons.mjs`
  from `frontend/`, commit the PNGs in `public/icons/`.
- Changing what `public/sw.js` caches: bump `VERSION` in it. Old caches are deleted when the new
  worker activates. Pages and build files need no version bump (HTML is never cached; build files
  are content-hashed).
