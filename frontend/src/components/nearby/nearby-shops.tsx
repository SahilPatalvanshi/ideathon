"use client";

import { useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPinOff,
  Navigation,
  MessageCircleMore,
  PanelRightClose,
  RefreshCw,
  SearchX,
  TicketPercent,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { CategoryIcon, ErrorState } from "@/components/dashboard-bits";
import { openChat } from "@/components/chat/open-chat";
import { SavedLists } from "@/components/saved/saved-lists";
import { useUser } from "@/components/user-provider";
import { AreaPicker } from "@/components/nearby/area-picker";
import { ShopLogo, ShopPreview } from "@/components/nearby/shop-preview";
import { locationMessage, useLocation } from "@/components/nearby/use-location";
import { Rating } from "@/components/shops/rating";
import { PillSelect } from "@/components/pill-select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import {
  catalogLine,
  DEFAULT_RADIUS,
  formatDistance,
  OFFER_FILTERS,
  type OfferFilter,
  RADIUS_OPTIONS,
} from "@/lib/geo";
import { DEFAULT_CITY } from "@/lib/cities";
import type { Category, NearbyShop, NearbyShopPage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SavedIcon } from "@/components/saved-icon";

const ShopsMap = dynamic(() => import("@/components/nearby/shops-map"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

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
          <span className="mt-1 block text-[11px] text-muted-foreground">{catalogLine(shop) ?? "No products listed yet"}</span>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {distance && <span className="text-sm font-semibold tabular-nums text-map">{distance}</span>}
        {shop.rating !== null && <Rating value={shop.rating} count={shop.rating_count} className="text-xs" />}
      </span>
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
  const { user } = useUser();
  const city = user?.city ?? DEFAULT_CITY;
  const [category, setCategory] = useState(initialCategory);
  // A number of metres, or "city" for every shop in the customer's city (spec 011).
  const [distance, setDistance] = useState<string>(String(DEFAULT_RADIUS));
  const [offer, setOffer] = useState<OfferFilter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [recenterKey, setRecenterKey] = useState(0);
  const [panel, setPanel] = useState<"map" | "saved">("map");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(true); // the side panel on computers

  const categories = useApi<Category[]>("/categories");
  const located = (location.status === "gps" || location.status === "manual") && location.point !== null;
  const inCity = distance === "city";
  const radius = inCity ? DEFAULT_RADIUS : Number(distance);

  // Wait for the location answer before the first search, so we don't load twice.
  const path = useMemo(() => {
    if (location.status === "locating" && !location.point) return null;
    const q = new URLSearchParams();
    if (located && location.point) {
      q.set("latitude", String(location.point.latitude));
      q.set("longitude", String(location.point.longitude));
      q.set("radius", String(radius));
    }
    if (inCity) q.set("city", city);
    if (category) q.set("category", category);
    if (offer === "active") q.set("has_active_offers", "true");
    else if (offer !== "all") q.set("minimum_discount", offer);
    return `/customer/shops/nearby?${q}`;
  }, [location.status, location.point, located, radius, inCity, city, category, offer]);

  const { data, error, loading, reload } = useApi<NearbyShopPage>(path);
  const shops = useMemo(() => data?.items ?? [], [data]);
  const selected = shops.find((s) => s.id === selectedId) ?? null;

  const filtered = category !== "" || offer !== "all" || distance !== String(DEFAULT_RADIUS);
  const clearFilters = () => {
    setCategory("");
    setOffer("all");
    setDistance(String(DEFAULT_RADIUS));
  };
  const closePreview = useCallback(() => setSelectedId(null), []);
  const message = locationMessage(location.status);

  const pickFromList = (id: number) => {
    setSelectedId(id);
    setSheetOpen(false); // on phones, show the map with the picked shop
  };

  const listTitle = inCity ? `All of ${city}` : located ? `Within ${formatDistance(radius)}` : "All shops";
  const emptyText = inCity
    ? `No shops on AasPass in ${city} yet.`
    : located
      ? "No shops match here. Try a bigger distance or In the city."
      : "No shops match. Try another category or fewer offer filters.";

  const list = error ? (
    <ErrorState message={error.message} onRetry={reload} />
  ) : !data ? (
    <div className="grid grid-cols-1 gap-2">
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
      <p className="max-w-sm text-sm text-muted-foreground">{emptyText}</p>
      {filtered && (
        <Button variant="outline" className="mt-2" onClick={clearFilters}>
          <RefreshCw aria-hidden="true" /> Reset filters
        </Button>
      )}
    </div>
  ) : (
    <ul className={cn("grid grid-cols-1 gap-2 pb-1", loading && "opacity-60")} aria-busy={loading}>
      {shops.map((shop) => (
        <li key={shop.id}>
          <ShopRow shop={shop} selected={shop.id === selectedId} onSelect={() => pickFromList(shop.id)} />
        </li>
      ))}
    </ul>
  );

  const panelTabs = (
    <div role="tablist" aria-label="Side panel" className="flex gap-1 rounded-full bg-muted p-1">
      {(
        [
          { key: "map", label: `On the map${data ? ` (${data.total})` : ""}`, icon: MapIcon },
          { key: "saved", label: "Saved", icon: SavedIcon },
        ] as const
      ).map((t) => (
        <button
          key={t.key}
          role="tab"
          type="button"
          aria-selected={panel === t.key}
          onClick={() => {
            setPanel(t.key);
            setSheetOpen(true);
          }}
          className={cn(
            "inline-flex min-h-9 flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            panel === t.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <t.icon className={cn("size-4", t.key === "saved" && "text-hot")} aria-hidden="true" />
          {t.label}
        </button>
      ))}
    </div>
  );

  // On computers the assistant opens from here, next to the panel's own controls (spec 014).
  const chatButton = (
    <Button
      variant="ghost"
      size="icon"
      className="size-10 shrink-0 rounded-full bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
      onClick={openChat}
      aria-label="Ask the AasPass assistant"
      title="Ask the AasPass assistant"
    >
      <MessageCircleMore className="size-5" aria-hidden="true" />
    </Button>
  );

  const panelBody =
    panel === "map" ? (
      <div className="grid grid-cols-1 gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-map">
          <Navigation className="size-3.5" aria-hidden="true" />
          {listTitle}
          {located && !inCity ? " · nearest first" : located ? " · nearest first" : ""}
        </p>
        {list}
      </div>
    ) : (
      <SavedLists compact onShowShop={(id) => { setPanel("map"); pickFromList(id); }} />
    );

  return (
    <div
      data-full-bleed
      className="relative isolate h-[calc(100dvh-4rem-3.5rem-env(safe-area-inset-bottom))] min-h-[480px] overflow-hidden lg:h-[calc(100dvh-4rem)]"
    >
      <h1 className="sr-only">Shops near you</h1>

      <div className="absolute inset-0 bg-muted">
        <ShopsMap
          point={located ? location.point : null}
          radius={radius}
          bounds={inCity ? data?.bounds ?? null : null}
          shops={shops}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onMapClick={closePreview}
          recenterKey={recenterKey}
        />
      </div>

      {/* Filters float over the top of the map. */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-[1000] grid gap-2 bg-gradient-to-b from-background/70 via-background/30 to-transparent p-3 pb-6",
          sideOpen ? "lg:right-[24.5rem]" : "lg:right-[10.5rem]",
        )}
      >
        <div role="group" aria-label="Map filters" className="flex flex-wrap items-center gap-2">
          <div className="pointer-events-auto min-w-0 max-w-full flex-1 basis-56 sm:flex-none">
            <AreaPicker
              variant="pill"
              status={location.status}
              point={location.point}
              label={location.label}
              onChoose={location.chooseArea}
              onLocateMe={location.locateMe}
            />
          </div>
          <PillSelect id="filter-distance" label="Distance" value={distance} onChange={setDistance} icon={Navigation}>
            {RADIUS_OPTIONS.map((r) => (
              <option key={r.value} value={r.value} disabled={!located}>
                Within {r.label}{located ? "" : " (set your area)"}
              </option>
            ))}
            <option value="city">In the city: {city}</option>
          </PillSelect>
          <PillSelect id="filter-offer" label="Offers" value={offer} onChange={(v) => setOffer(v as OfferFilter)} icon={TicketPercent}>
            {OFFER_FILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </PillSelect>
          <span className="pointer-events-auto ml-auto flex items-center gap-2">
            {(loading || location.status === "locating") && (
              <span className="inline-flex h-11 items-center gap-2 rounded-full bg-card/95 px-3 text-sm font-semibold shadow-md">
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span className="hidden sm:inline">{location.status === "locating" ? "Finding you…" : "Loading…"}</span>
              </span>
            )}
            <Button
              variant="outline"
              size="icon"
              className="size-11 rounded-full bg-card/95 shadow-md"
              aria-label={inCity ? `Show all of ${city}` : located ? "Back to my area" : "Show all shops"}
              title={inCity ? `Show all of ${city}` : located ? "Back to my area" : "Show all shops"}
              onClick={() => setRecenterKey((k) => k + 1)}
            >
              <Crosshair aria-hidden="true" />
            </Button>
          </span>
        </div>

        <div role="radiogroup" aria-label="Category" className="pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
          {[{ slug: "", name: "All", icon: "store" }, ...(categories.data ?? [])].map((c, i) => {
            const on = category === c.slug;
            return (
              <button
                key={c.slug || "all"}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCategory(c.slug)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border pl-1.5 pr-3.5 text-sm font-semibold shadow-md transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card/95 backdrop-blur hover:bg-card",
                )}
              >
                <span className={cn("grid size-7 place-items-center rounded-full text-white", CHIP_COLOURS[i % CHIP_COLOURS.length])}>
                  <CategoryIcon name={c.icon} className="size-3.5" />
                </span>
                {c.name}
              </button>
            );
          })}
          {filtered && (
            <Button variant="ghost" className="h-10 shrink-0 rounded-full bg-card/95 shadow-md" onClick={clearFilters}>
              <X aria-hidden="true" /> Clear
            </Button>
          )}
        </div>

        {message && (
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50/95 p-2.5 text-sm text-amber-900 shadow-md dark:border-amber-500/30 dark:bg-amber-950/90 dark:text-amber-100"
          >
            <MapPinOff className="size-5 shrink-0" aria-hidden="true" />
            <p className="flex-1">{message} Tap your area above to pick one.</p>
            {location.status !== "unsupported" && location.status !== "insecure" && (
              <Button variant="outline" size="sm" className="h-9 shrink-0 bg-card" onClick={location.locateMe}>
                <LocateFixed aria-hidden="true" /> Try again
              </Button>
            )}
          </div>
        )}
      </div>

      {selected && (
        <div data-shop-preview className="pointer-events-none absolute inset-x-3 bottom-[4.75rem] z-[1001] sm:left-3 sm:right-auto sm:w-96 lg:bottom-3 lg:left-14">
          <ShopPreview shop={selected} onClose={closePreview} />
        </div>
      )}

      {/* Desktop: a side panel on the right that closes to two small buttons. */}
      {sideOpen ? (
        <aside
          aria-label="Shops and saved"
          className="absolute bottom-3 right-3 top-3 z-[1000] hidden w-[23rem] flex-col gap-3 rounded-2xl border bg-card/95 p-3 shadow-xl backdrop-blur lg:flex"
        >
          <div className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">{panelTabs}</div>
            {chatButton}
            <Button
              variant="ghost"
              size="icon"
              className="size-10 shrink-0 rounded-full text-muted-foreground"
              onClick={() => setSideOpen(false)}
              aria-label="Close the side panel"
              title="Close the side panel"
            >
              <PanelRightClose className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">{panelBody}</div>
        </aside>
      ) : (
        <div
          role="group"
          aria-label="Open the side panel"
          className="absolute right-3 top-3 z-[1000] hidden items-center gap-1 rounded-full border bg-card/95 p-1 shadow-md backdrop-blur lg:flex"
        >
          <Button
            variant="ghost"
            className="h-9 rounded-full px-3 font-semibold"
            onClick={() => {
              setPanel("map");
              setSideOpen(true);
            }}
            aria-label={`Open the shops on the map${data ? ` (${data.total})` : ""}`}
            title="On the map"
          >
            <MapIcon aria-hidden="true" />
            {data?.total}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-full"
            onClick={() => {
              setPanel("saved");
              setSideOpen(true);
            }}
            aria-label="Open saved"
            title="Saved"
          >
            <SavedIcon className="size-4 text-hot" aria-hidden="true" />
          </Button>
          {chatButton}
        </div>
      )}

      {/* Phones and tablets: a bottom sheet. */}
      <section
        aria-label="Shops and saved"
        className={cn(
          "absolute inset-x-0 bottom-0 z-[1000] flex flex-col gap-3 rounded-t-3xl border-t bg-card/97 px-3 pb-3 pt-2 shadow-[0_-8px_30px_rgb(0_0_0/0.15)] backdrop-blur transition-[height] duration-300 lg:hidden",
          sheetOpen ? "h-[65%]" : "h-[4.25rem]",
        )}
      >
        <button
          type="button"
          onClick={() => setSheetOpen((o) => !o)}
          aria-expanded={sheetOpen}
          aria-label={sheetOpen ? "Close the list" : "Open the list"}
          className="mx-auto flex h-3 w-16 items-center justify-center"
        >
          <span className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
          {sheetOpen ? <ChevronDown className="sr-only" /> : <ChevronUp className="sr-only" />}
        </button>
        {panelTabs}
        {sheetOpen && <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">{panelBody}</div>}
      </section>
    </div>
  );
}

const CHIP_COLOURS = ["bg-cover-via", "bg-offer-ink", "bg-[#7b2ff7]", "bg-[#0f9d94]", "bg-[#e08a0f]", "bg-[#2563eb]"];
