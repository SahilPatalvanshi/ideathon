import { networkInterfaces } from "node:os";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// One .env for the whole project lives at the repo root (see ../.env.example).
// This loads it into process.env for next.config, the proxy and server code.
loadEnvConfig(path.resolve(process.cwd(), ".."));

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:8000";

/**
 * The LAN run (`npm run dev:lan`) is opened from phones and laptops on the same Wi-Fi as
 * http://<this computer's IP>:3000. The dev server only serves its scripts and live reload to
 * hosts listed here, so allow this computer's own private addresses, plus any in LAN_HOSTS
 * (comma-separated, e.g. a hostname). `npm run dev` listens on localhost only, so this is unused there.
 */
function lanHosts(): string[] {
  const own = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === "IPv4" && !a.internal && /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))
    .map((a) => a!.address);
  const extra = (process.env.LAN_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  return [...new Set([...own, ...extra])];
}

/**
 * HTTPS tunnel addresses (`npm run tunnel`, see docs/PHONE-TESTING.md). Phones need HTTPS for
 * location and for installing the app, and an ngrok address gives that without certificates.
 */
const TUNNEL_HOSTS = ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.app", "*.ngrok.dev", "*.ngrok.io"];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The browser only talks to the Next.js origin. /api/* is forwarded to FastAPI,
  // so the auth cookies are first-party and no CORS is needed.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
  allowedDevOrigins: [...lanHosts(), ...TUNNEL_HOSTS],
  poweredByHeader: false,
  experimental: {
    // Installable app (spec 007): failed navigations, prefetches and Server Actions wait and retry
    // when the connection drops, and `useOffline()` from next/offline drives the offline banner.
    useOffline: true,
    // Reel uploads (spec 006) are up to 50 MB and go through the /api rewrite: allow that body size
    // (the default is 10 MB) and give slow phone uploads and processing checks two minutes.
    proxyClientMaxBodySize: "52mb",
    proxyTimeout: 120_000,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // The service worker itself is never cached, so a new deploy reaches installed apps.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
