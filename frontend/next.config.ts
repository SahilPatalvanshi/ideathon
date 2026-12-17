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
  allowedDevOrigins: lanHosts(),
  poweredByHeader: false,
};

export default nextConfig;
