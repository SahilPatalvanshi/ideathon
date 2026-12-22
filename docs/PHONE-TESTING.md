# Testing on a phone over HTTPS (ngrok)

Phones block **location** ("Use my current location", the Nearby map) and **Install app** on plain
`http://` addresses such as `http://192.168.1.5:3000`. They allow them only on `https://` (or on
`localhost` on the same computer). ngrok gives this computer a temporary `https://` address that
works from any phone, on any network, with no certificates to set up.

## One-time setup

1. ngrok is installed with winget (already done on this computer):

   ```powershell
   winget install --id Ngrok.Ngrok -e --source winget
   ngrok update
   ```

2. Make a free account at <https://dashboard.ngrok.com/signup>.
3. Copy your authtoken from <https://dashboard.ngrok.com/get-started/your-authtoken> and save it
   (in your own terminal; it is stored in `%LOCALAPPDATA%\ngrok\ngrok.yml`, never in this repo):

   ```powershell
   ngrok config add-authtoken <your-token>
   ```

4. Optional, recommended: claim your free **static domain** at
   <https://dashboard.ngrok.com/domains>. Then the address stays the same every time, so an
   installed app and the phone's location permission keep working.

## Every time

1. Start the backend and the frontend (localhost app, or `npm run dev` in `frontend/`).
2. Start the tunnel: the **HTTPS tunnel for phones (ngrok)** service in the localhost app, or

   ```powershell
   cd frontend
   npm run tunnel
   ```

   With a static domain: `ngrok http 3000 --url=https://<your-domain>.ngrok-free.app`
3. Copy the `https://….ngrok-free.app` address (shown in the ngrok output and at
   <http://localhost:4040>) and open it on the phone.
4. ngrok's free plan first shows a "You are about to visit…" page: tap **Visit Site** (once per
   phone per address).
5. Sign in, open **Nearby** and tap **Use my current location**. Allow location when the phone
   asks.

## Good to know

- `next.config.ts` allows `*.ngrok-free.app`, `*.ngrok-free.dev`, `*.ngrok.app`, `*.ngrok.dev`
  and `*.ngrok.io` for the dev server, so scripts and live reload work through the tunnel.
- Login cookies work as is: the browser only talks to the Next.js address and `/api` is forwarded
  to FastAPI on this computer, so the backend does not need to be tunnelled.
- **A new feature is missing or says "Not Found" through the tunnel:** the backend is still running old
  code. On Windows its auto-reload can get stuck after "Reloading...". Restart the backend service (the
  tunnel can keep running, so the address stays the same) and reload the page on the phone.
- Anyone with the address can open the site while the tunnel runs. Stop the tunnel when done.
- To test the installable app and offline page, run the production build instead
  (`npm run build`, `npm run start`) and tunnel that port, e.g. `ngrok http 3000` while
  `npm start` runs on 3000. See [specs/007-installable-pwa/quickstart.md](../specs/007-installable-pwa/quickstart.md).
