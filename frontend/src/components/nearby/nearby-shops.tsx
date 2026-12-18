"use client";

import { useSearchParams } from "next/navigation";
import { Crosshair, Loader2, LocateFixed, MapPinOff, Navigation, RefreshCw, SearchX, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { ErrorState } from "@/components/dashboard-bits";
import { AreaPicker } from "@/components/nearby/area-picker";
import { ShopLogo, ShopPreview } from "@/components/nearby/shop-preview";
import { locationMessage, useLocation } from "@/components/nearby/use-location";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import {
  DEFAULT_RADIUS,
  formatDistance,
  OFFER_FILTERS,
  type OfferFilter,
  RADIUS_OPTIONS,
} from "@/lib/geo";
import type { Category, NearbyShop, NearbyShopPage } from "@/lib/types";
import { cn } from "@/lib/utils";

const ShopsMap = dynamic(() => import("@/components/nearby/shops-map"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

function FilterSelect({
  id,
  label,
  value,
  onChange,
  disabled,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-muted-foreground">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-sm font-semibold shadow-xs outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30"
      >
        {children}
      </select>
    </div>
  );
}

function ShopRow({ shop, selected, onSelect }: { shop: NearbyShop; selected: boolean; onSelect: () => void }) {
  const distance = formatDistance(shop.distance_m);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        selected ? "border-map ring-1 ring-map" : "hover:border-primary/40 hover:bg-accent/40",
      )}
    >
      <ShopLogo name={shop.name} logoUrl={shop.logo_url} icon={shop.category?.icon} className="size-11" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold leading-tight">{shop.name}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {[shop.category?.name, shop.area].filter(Boolean).join(" · ")}
        </span>
        {shop.best_offer ? (
          <span className="mt-1 inline-flex max-w-full items-center rounded-md bg-pink-100 px-1.5 py-0.5 text-[11px] font-bold text-pink-800 dark:bg-pink-500/15 dark:text-pink-200">
            <span className="truncate">
              {shop.max_discount ? `${shop.max_discount}% OFF` : shop.best_offer.headline}
              {shop.active_offer_count > 1 && ` · ${shop.active_offer_count} offers`}
            </span>
          </span>
        ) : (
          <span className="mt-1 block text-[11px] text-muted-foreground">No live offers</span>
        )}
      </span>
      {distance && <span className="shrink-0 text-sm font-semibold tabular-nums text-map">{distance}</span>}
    </button>
  );
}

/** Nearby, opened with an optional ?category=slug (from the category tiles on the customer home). */
export function NearbyShopsFromUrl() {
  const initial = useSearchParams().get("category") ?? "";
  // A new category link starts a fresh view (Next keeps visited pages mounted).
  return <NearbyShops key={initial} initialCategory={initial} />;
}

export function NearbyShops({ initialCategory = "" }: { initialCategory?: string }) {
  const location = useLocation();
  const [category, setCategory] = useState(initialCategory);
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [offer, setOffer] = useState<OfferFilter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [recenterKey, setRecenterKey] = useState(0);
  const mapBox = useRef<HTMLDivElement>(null);

  const categories = useApi<Category[]>("/categories");
  const located = (location.status === "gps" || location.status === "manual") && location.point !== null;

  // Wait for the location answer before the first search, so we don't load twice.
  const path = useMemo(() => {
    if (location.status === "locating" && !location.point) return null;
    const q = new URLSearchParams();
    if (located && location.point) {
      q.set("latitude", String(location.point.latitude));
      q.set("longitude", String(location.point.longitude));
      q.set("radius", String(radius));
    }
    if (category) q.set("category", category);
    if (offer === "active") q.set("has_active_offers", "true");
    else if (offer !== "all") q.set("minimum_discount", offer);
    return `/customer/shops/nearby?${q}`;
  }, [location.status, location.point, located, radius, category, offer]);

  const { data, error, loading, reload } = useApi<NearbyShopPage>(path);
  const shops = useMemo(() => data?.items ?? [], [data]);
  const selected = shops.find((s) => s.id === selectedId) ?? null;

  const filtered = category !== "" || offer !== "all" || radius !== DEFAULT_RADIUS;
  const clearFilters = () => {
    setCategory("");
    setOffer("all");
    setRadius(DEFAULT_RADIUS);
  };
  const closePreview = useCallback(() => setSelectedId(null), []);
  const message = locationMessage(location.status);

  // Picking from the list on a phone: bring the map (and its preview card) into view.
  const pickFromList = (id: number) => {
    setSelectedId(id);
    const box = mapBox.current;
    if (box && box.getBoundingClientRect().top < 0) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      box.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-brand">Nearby</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Shops around you</h1>
      </div>

      <AreaPicker
        status={location.status}
        point={location.point}
        label={location.label}
        onChoose={location.chooseArea}
        onLocateMe={location.locateMe}
      />

      <div
        role="group"
        aria-label="Map filters"
        className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end sm:gap-3"
      >
        <FilterSelect id="filter-category" label="Category" value={category} onChange={setCategory}>
          <option value="">All categories</option>
          {categories.data?.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id="filter-distance"
          label={located ? "Distance" : "Distance (needs location)"}
          value={String(radius)}
          onChange={(v) => setRadius(Number(v))}
          disabled={!located}
        >
          {RADIUS_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              Within {r.label}
            </option>
          ))}
        </FilterSelect>
        <div className="col-span-2 sm:col-span-1">
          <FilterSelect id="filter-offer" label="Offers" value={offer} onChange={(v) => setOffer(v as OfferFilter)}>
            {OFFER_FILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FilterSelect>
        </div>
        {filtered && (
          <Button variant="ghost" className="col-span-2 h-11 sm:col-span-1" onClick={clearFilters}>
            <X aria-hidden="true" /> Clear
          </Button>
        )}
      </div>

      {message && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 sm:flex-row sm:items-center dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
        >
          <MapPinOff className="size-5 shrink-0" aria-hidden="true" />
          <p className="flex-1">
            {message} Showing every shop for now. Press <strong>Change</strong> above to pick your area
            {location.status === "denied" ? ", or allow location for this site in your browser settings and try again." : "."}
          </p>
          {location.status !== "unsupported" && location.status !== "insecure" && (
            <Button variant="outline" size="sm" className="h-10 shrink-0 bg-card" onClick={location.locateMe}>
              <LocateFixed aria-hidden="true" /> Try again
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* `isolate` keeps the map's own z-indexes inside it, below the app header and nav. */}
        <div ref={mapBox} className="relative isolate scroll-mt-20 h-[calc(100dvh-20rem)] min-h-[420px] overflow-hidden rounded-2xl border bg-muted shadow-sm xl:h-[calc(100dvh-14rem)] xl:min-h-[520px]">
          <ShopsMap
            point={located ? location.point : null}
            radius={radius}
            shops={shops}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onMapClick={closePreview}
            recenterKey={recenterKey}
          />

          <div className="pointer-events-none absolute inset-x-3 top-3 z-[1000] flex justify-end gap-2">
            {(loading || location.status === "locating") && (
              <span className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full bg-card px-3 text-sm font-semibold shadow-md">
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {location.status === "locating" ? "Finding you…" : "Loading shops…"}
              </span>
            )}
            {data && !loading && (
              <span className="pointer-events-auto inline-flex h-10 items-center rounded-full bg-card px-3 text-sm font-semibold shadow-md" aria-live="polite">
                {data.total} {data.total === 1 ? "shop" : "shops"}
              </span>
            )}
            <Button
              variant="outline"
              size="icon"
              className="pointer-events-auto size-10 rounded-full bg-card shadow-md"
              aria-label={located ? "Back to my area" : "Show all shops"}
              title={located ? "Back to my area" : "Show all shops"}
              onClick={() => setRecenterKey((k) => k + 1)}
            >
              <Crosshair aria-hidden="true" />
            </Button>
          </div>

          {data && shops.length === 0 && !loading && !error && (
            <div className="pointer-events-none absolute inset-x-3 top-16 z-[1000] flex justify-center">
              <p className="pointer-events-auto rounded-xl bg-card px-4 py-2 text-sm font-medium shadow-md">
                No shops match here. Try a bigger distance.
              </p>
            </div>
          )}

          {selected && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[1000] sm:left-auto sm:w-96 sm:max-w-[calc(100%-1.5rem)]">
              <ShopPreview shop={selected} onClose={closePreview} />
            </div>
          )}
        </div>

        <section aria-labelledby="nearby-list-title" className="flex min-h-0 flex-col gap-3 xl:h-[calc(100dvh-14rem)] xl:min-h-[520px]">
          <div className="flex items-center justify-between gap-2">
            <h2 id="nearby-list-title" className="font-bold">
              {located ? "Nearest first" : "All shops"}
            </h2>
            {located && data && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-map">
                <Navigation className="size-3.5" aria-hidden="true" />
                within {formatDistance(radius)}
              </span>
            )}
          </div>

          {error ? (
            <ErrorState message={error.message} onRetry={reload} />
          ) : !data ? (
            <div className="grid gap-2">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-[76px] rounded-xl" />
              ))}
            </div>
          ) : shops.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
                <SearchX className="size-6" aria-hidden="true" />
              </span>
              <p className="font-semibold">No shops match</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {located ? "Try a bigger distance, another category or fewer offer filters." : "Try another category or fewer offer filters."}
              </p>
              {filtered && (
                <Button variant="outline" className="mt-2" onClick={clearFilters}>
                  <RefreshCw aria-hidden="true" /> Reset filters
                </Button>
              )}
            </div>
          ) : (
            <ul className={cn("grid gap-2 overflow-y-auto pb-1 xl:pr-1", loading && "opacity-60")} aria-busy={loading}>
              {shops.map((shop) => (
                <li key={shop.id}>
                  <ShopRow shop={shop} selected={shop.id === selectedId} onSelect={() => pickFromList(shop.id)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
