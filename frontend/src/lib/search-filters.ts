/**
 * Filters of the search results page, kept in the address so Back brings the same results (spec 013).
 * Keep in step with mobile/src/lib/search-filters.ts.
 */

import type { LatLng } from "@/lib/geo";
import type { ChatMore, OfferTypeKey } from "@/lib/types";

export type SearchTab = "all" | "items" | "offers";
export type SearchSort = "match" | "distance" | "price_low" | "price_high" | "rating" | "discount" | "ending";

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
  /** Only items with every word of the search. Set by the chat's "See all" button. */
  exact: boolean;
  /** An area to search from instead of the customer's location. Set by the chat's "See all" button. */
  place: (LatLng & { label: string }) | null;
}

export const NO_FILTERS: SearchFilters = {
  radius: "", category: "", minPrice: "", maxPrice: "", types: [], discount: "", sort: "match", exact: false, place: null,
};

export const DISCOUNT_OPTIONS = ["10", "20", "30", "50"] as const;

const SORT_LABELS: Record<SearchSort, string> = {
  match: "Best match",
  distance: "Nearest first",
  price_low: "Price: low to high",
  price_high: "Price: high to low",
  rating: "Best rated shops",
  discount: "Biggest discount",
  ending: "Ending soon",
};

const TAB_SORTS: Record<SearchTab, SearchSort[]> = {
  all: ["match", "distance"],
  items: ["match", "distance", "price_low", "price_high", "rating"],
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
    exact: tab === "items" && f.exact,
    sort: TAB_SORTS[tab].includes(f.sort) ? f.sort : "match",
  };
}

/** The tab and filters that show everything a chat answer found. */
export function filtersFromChat(more: ChatMore): { tab: SearchTab; filters: SearchFilters } {
  const tab: SearchTab = more.kind === "items" ? "items" : "offers";
  const text = (n: number | null) => (n === null ? "" : String(Math.round(n)));
  const filters: SearchFilters = {
    ...NO_FILTERS,
    radius: text(more.radius),
    category: more.category ?? "",
    minPrice: text(more.min_price),
    maxPrice: text(more.max_price),
    discount: text(more.minimum_discount),
    sort: more.sort as SearchSort,
    exact: more.exact,
    place:
      more.place !== null && more.latitude !== null && more.longitude !== null
        ? { label: more.place, latitude: more.latitude, longitude: more.longitude }
        : null,
  };
  return { tab, filters: filtersForTab(filters, tab) };
}

/** How many filters are on (sorting is not a filter). */
export function filterCount(f: SearchFilters): number {
  return [f.radius, f.category, f.minPrice || f.maxPrice, f.types.length, f.discount, f.exact, f.place].filter(Boolean).length;
}

function shared(q: string, f: SearchFilters, point: LatLng | null): URLSearchParams {
  const p = new URLSearchParams({ q });
  point = f.place ?? point;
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
  if (forItems.exact) items.set("exact", "true");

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

/** Whole numbers from `min` to `max`, e.g. a distance from the chat that is not in the list. */
function whole(value: string | null, min: number, max: number): string {
  return value && /^\d{1,6}$/.test(value) && Number(value) >= min && Number(value) <= max ? String(Number(value)) : "";
}

function readPlace(params: Params): SearchFilters["place"] {
  const [latitude, longitude] = (params.get("at") ?? "").split(",").map(Number);
  const label = (params.get("place") ?? "").trim().slice(0, 80);
  return label && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude, label } : null;
}

export function readTab(params: Params): SearchTab {
  const tab = params.get("tab");
  return tab === "items" || tab === "offers" ? tab : "all";
}

/** Filters from the address. Anything odd in a hand-made link is ignored. */
export function readFilters(params: Params, tab: SearchTab, kinds: readonly string[]): SearchFilters {
  let minPrice = cleanPrice(params.get("min") ?? "");
  let maxPrice = cleanPrice(params.get("max") ?? "");
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) [minPrice, maxPrice] = [maxPrice, minPrice];
  const category = params.get("category") ?? "";
  return filtersForTab(
    {
      radius: whole(params.get("within"), 500, 50_000),
      category: /^[a-z0-9-]{1,60}$/.test(category) ? category : "",
      minPrice,
      maxPrice,
      types: (params.get("kinds") ?? "").split(",").filter((k) => kinds.includes(k)) as OfferTypeKey[],
      discount: whole(params.get("off"), 1, 100),
      sort: (params.get("sort") ?? "match") as SearchSort,
      exact: params.get("exact") === "1",
      place: readPlace(params),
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
  set("exact", f.exact ? "1" : "");
  set("at", f.place ? `${f.place.latitude},${f.place.longitude}` : "");
  set("place", f.place?.label ?? "");
  set("offer", offerId ? String(offerId) : "");
  return p.toString();
}
