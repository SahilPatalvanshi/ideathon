/**
 * Filters of the search results page, kept in the address so Back brings the same results (spec 013).
 * Keep in step with mobile/src/lib/search-filters.ts.
 */

import type { LatLng } from "@/lib/geo";
import type { OfferTypeKey } from "@/lib/types";

export type SearchTab = "all" | "items" | "offers";
export type SearchSort = "match" | "distance" | "price_low" | "price_high" | "discount" | "ending";

export interface SearchFilters {
  /** Metres, or "" for any distance. */
  radius: string;
  /** Category slug, or "" for all. */
  category: string;
  /** Whole rupees, or "". Only on the Products & services tab. */
  minPrice: string;
  maxPrice: string;
  /** Kinds of offer and least discount. Only on the Offers tab. */
  types: OfferTypeKey[];
  discount: string;
  sort: SearchSort;
}

export const NO_FILTERS: SearchFilters = {
  radius: "", category: "", minPrice: "", maxPrice: "", types: [], discount: "", sort: "match",
};

export const DISCOUNT_OPTIONS = ["10", "20", "30", "50"] as const;

const SORT_LABELS: Record<SearchSort, string> = {
  match: "Best match",
  distance: "Nearest first",
  price_low: "Price: low to high",
  price_high: "Price: high to low",
  discount: "Biggest discount",
  ending: "Ending soon",
};

const TAB_SORTS: Record<SearchTab, SearchSort[]> = {
  all: ["match", "distance"],
  items: ["match", "distance", "price_low", "price_high"],
  offers: ["match", "distance", "discount", "ending"],
};

export function sortOptions(tab: SearchTab): { value: SearchSort; label: string }[] {
  return TAB_SORTS[tab].map((value) => ({ value, label: SORT_LABELS[value] }));
}

/** Digits only, at most 7 of them; "" when there is no number. */
export function cleanPrice(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 7);
  return digits ? String(Number(digits)) : "";
}

/** What still applies on another tab: its own filters go, distance and category stay. */
export function filtersForTab(f: SearchFilters, tab: SearchTab): SearchFilters {
  return {
    ...f,
    minPrice: tab === "items" ? f.minPrice : "",
    maxPrice: tab === "items" ? f.maxPrice : "",
    types: tab === "offers" ? f.types : [],
    discount: tab === "offers" ? f.discount : "",
    sort: TAB_SORTS[tab].includes(f.sort) ? f.sort : "match",
  };
}

/** How many filters are on (sorting is not a filter). */
export function filterCount(f: SearchFilters): number {
  return [f.radius, f.category, f.minPrice || f.maxPrice, f.types.length, f.discount].filter(Boolean).length;
}

function shared(q: string, f: SearchFilters, point: LatLng | null): URLSearchParams {
  const p = new URLSearchParams({ q });
  if (point) {
    p.set("latitude", String(point.latitude));
    p.set("longitude", String(point.longitude));
    if (f.radius) p.set("radius", f.radius);
  }
  if (f.category) p.set("category", f.category);
  // "Nearest" needs a location; without one the best match comes first.
  if (f.sort !== "match" && (point || f.sort !== "distance")) p.set("sort", f.sort);
  return p;
}

/** The API paths of both searches, so every tab can show its count. */
export function searchPaths(q: string, tab: SearchTab, filters: SearchFilters, point: LatLng | null) {
  // A tab that is not open only follows the filters it shares with the open one.
  const forItems = filtersForTab(filters, tab === "items" ? "items" : "all");
  const items = shared(q, forItems, point);
  if (forItems.minPrice) items.set("min_price", forItems.minPrice);
  if (forItems.maxPrice) items.set("max_price", forItems.maxPrice);

  const forOffers = filtersForTab(filters, tab === "offers" ? "offers" : "all");
  const offers = shared(q, forOffers, point);
  if (forOffers.types.length) offers.set("types", forOffers.types.join(","));
  if (forOffers.discount) offers.set("minimum_discount", forOffers.discount);

  return { items: `/customer/search/items?${items}`, offers: `/customer/search/offers?${offers}` };
}

// ---------- the address ----------

interface Params {
  get(name: string): string | null;
}

const RADII = ["500", "1000", "3000", "5000", "10000"];

export function readTab(params: Params): SearchTab {
  const tab = params.get("tab");
  return tab === "items" || tab === "offers" ? tab : "all";
}

/** Filters from the address. Anything odd in a hand-made link is ignored. */
export function readFilters(params: Params, tab: SearchTab, kinds: readonly string[]): SearchFilters {
  const oneOf = (value: string | null, allowed: readonly string[]) => (value && allowed.includes(value) ? value : "");
  let minPrice = cleanPrice(params.get("min") ?? "");
  let maxPrice = cleanPrice(params.get("max") ?? "");
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) [minPrice, maxPrice] = [maxPrice, minPrice];
  const category = params.get("category") ?? "";
  return filtersForTab(
    {
      radius: oneOf(params.get("within"), RADII),
      category: /^[a-z0-9-]{1,60}$/.test(category) ? category : "",
      minPrice,
      maxPrice,
      types: (params.get("kinds") ?? "").split(",").filter((k) => kinds.includes(k)) as OfferTypeKey[],
      discount: oneOf(params.get("off"), DISCOUNT_OPTIONS),
      sort: (params.get("sort") ?? "match") as SearchSort,
    },
    tab,
  );
}

export function searchQuery(q: string, tab: SearchTab, filters: SearchFilters, offerId?: number | null): string {
  const f = filtersForTab(filters, tab);
  const p = new URLSearchParams({ q });
  const set = (name: string, value: string) => {
    if (value) p.set(name, value);
  };
  set("tab", tab === "all" ? "" : tab);
  set("within", f.radius);
  set("category", f.category);
  set("min", f.minPrice);
  set("max", f.maxPrice);
  set("kinds", f.types.join(","));
  set("off", f.discount);
  set("sort", f.sort === "match" ? "" : f.sort);
  set("offer", offerId ? String(offerId) : "");
  return p.toString();
}
