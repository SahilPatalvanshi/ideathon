/** Map filters, distance formatting and the saved customer location (spec 004). */

import type { NearbyShop } from "@/lib/types";

export interface LatLng {
  latitude: number;
  longitude: number;
}

export const RADIUS_OPTIONS = [
  { value: 500, label: "500 m" },
  { value: 1000, label: "1 km" },
  { value: 3000, label: "3 km" },
  { value: 5000, label: "5 km" },
  { value: 10000, label: "10 km" },
] as const;

export const DEFAULT_RADIUS = 5000;

export type OfferFilter = "all" | "active" | "10" | "20" | "50";

export const OFFER_FILTERS: { value: OfferFilter; label: string }[] = [
  { value: "all", label: "All shops" },
  { value: "active", label: "With active offers" },
  { value: "10", label: "10% or more off" },
  { value: "20", label: "20% or more off" },
  { value: "50", label: "50% or more off" },
];

const km = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** "350 m" under 1 km, else "2.4 km". */
export function formatDistance(metres: number | null | undefined): string | null {
  if (metres === null || metres === undefined) return null;
  if (metres < 1000) return `${Math.max(10, Math.round(metres / 10) * 10)} m`;
  return `${km.format(metres / 1000)} km`;
}

/** ~11 m precision: enough for distances, and a moving phone doesn't refetch on every jitter. */
export function roundCoord(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

const STORAGE_KEY = "shopnear:last-location";

/** The last known location, kept for this browser tab only, so the shop page can show distance without asking again. */
export function rememberLocation(point: LatLng): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(point));
  } catch {
    // Storage can be unavailable (private mode); distance is just not shown then.
  }
}

export function lastLocation(): LatLng | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<LatLng>;
    return typeof p.latitude === "number" && typeof p.longitude === "number"
      ? { latitude: p.latitude, longitude: p.longitude }
      : null;
  } catch {
    return null;
  }
}

/** Only http(s) links or same-site paths are rendered as images (the API checks links too). */
export function safeImage(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) || (url.startsWith("/") && !url.startsWith("//")) ? url : null;
}

/** The still picture the server makes for each product video: same name, .jpg. */
export function videoPoster(url: string): string {
  return url.replace(/\.mp4$/, ".jpg");
}

/** What a shop sells, in one line: "24 products · From ₹199". Null when it lists nothing. */
export function catalogLine(shop: Pick<NearbyShop, "category" | "item_count" | "price_from">): string | null {
  if (!shop.item_count) return null;
  const word = shop.category?.kind === "service" ? "service" : "product";
  const count = `${shop.item_count} ${word}${shop.item_count === 1 ? "" : "s"}`;
  return shop.price_from ? `${count} · ${shop.price_from}` : count;
}
