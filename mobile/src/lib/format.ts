/** Dates, distances, counts and prices, as the website shows them. Written by hand so phones and web agree. */

import type { NearbyShop } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 1234567 -> "12,34,567" (Indian grouping). */
export function inr(n: number): string {
  const [whole, frac] = String(Math.round(n * 100) / 100).split(".");
  const neg = whole!.startsWith("-");
  const digits = neg ? whole!.slice(1) : whole!;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${rest ? `${rest},${last3}` : last3}${frac ? `.${frac}` : ""}`;
}

/** 1500 -> "1.5K", like the reel counters. */
export function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 100_000) return `${trim(n / 1000)}K`;
  if (n < 10_000_000) return `${trim(n / 100_000)}L`;
  return `${trim(n / 10_000_000)}Cr`;
}

function trim(v: number): string {
  return (Math.round(v * 10) / 10).toString();
}

function parseDay(iso: string): Date {
  // Dates from the API are plain YYYY-MM-DD; parse as local, not UTC.
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

export function formatDay(iso: string): string {
  const d = parseDay(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function daysLeft(endIso: string): number {
  const end = parseDay(endIso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - today.getTime()) / 86_400_000);
}

export function endsLabel(endIso: string): string {
  const left = daysLeft(endIso);
  if (left < 0) return `Ended ${formatDay(endIso)}`;
  if (left === 0) return "Ends today";
  if (left === 1) return "Ends tomorrow";
  return `Ends ${formatDay(endIso)} · ${left} days left`;
}

/** "350 m" under 1 km, else "2.4 km". */
export function formatDistance(metres: number | null | undefined): string | null {
  if (metres === null || metres === undefined) return null;
  if (metres < 1000) return `${Math.max(10, Math.round(metres / 10) * 10)} m`;
  return `${trim(metres / 1000)} km`;
}

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.floor(minutes)}m`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.floor(hours)}h`;
  const days = hours / 24;
  if (days < 7) return `${Math.floor(days)}d`;
  return formatDay(iso);
}

export function priceLabel(p: { price_type: "fixed" | "from" | "on_request"; price: number | null }): string {
  if (p.price_type === "on_request" || p.price === null) return "Price on request";
  return `${p.price_type === "from" ? "From " : ""}₹${inr(p.price)}`;
}

/** Up to two capital letters from a name, for avatars. */
export function initials(name: string | undefined): string {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/** ~11 m precision: enough for distances. */
export function roundCoord(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/** What a shop sells, in one line: "24 products · From ₹199". Null when it lists nothing. */
export function catalogLine(shop: Pick<NearbyShop, "category" | "item_count" | "price_from">): string | null {
  if (!shop.item_count) return null;
  const word = shop.category?.kind === "service" ? "service" : "product";
  const count = `${shop.item_count} ${word}${shop.item_count === 1 ? "" : "s"}`;
  return shop.price_from ? `${count} · ${shop.price_from}` : count;
}

/** The still picture the server makes for each product video: same name, .jpg. */
export function videoPoster(url: string): string {
  return url.replace(/\.mp4$/, ".jpg");
}
