import type { MetadataRoute } from "next";

/**
 * Web app manifest (spec 013), served at /manifest.webmanifest and linked from every page.
 * start_url is /login: the route guard (src/proxy.ts) sends a signed-in user straight to their
 * role's home, and a signed-out user sees the login page with a link to sign up.
 * Icons are made by scripts/generate-icons.mjs.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ShopNear: local shops, reels and offers",
    short_name: "ShopNear",
    description:
      "Find the right product at the right nearby shop with the right offer. Shop details, reels and live offers in one place.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f6f6fb",
    theme_color: "#2d1287",
    lang: "en",
    dir: "ltr",
    categories: ["shopping", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
