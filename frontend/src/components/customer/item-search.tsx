"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ImageOff, MapPin, Search, SearchX, Store, X } from "lucide-react";
import { EmptyState, ErrorState, PageHeader } from "@/components/dashboard-bits";
import { useLocation } from "@/components/nearby/use-location";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { useDebounced } from "@/hooks/use-debounced";
import { formatDistance, safeImage } from "@/lib/geo";
import type { ItemSearchPage, ItemSearchResult } from "@/lib/types";

import { SaveItemButton } from "@/components/saved/save-item-button";

const EXAMPLES = ["kurti", "joota", "chappal", "haircut", "कुर्ती", "ચંપલ", "mithai"];

function ResultCard({ item }: { item: ItemSearchResult }) {
  const img = safeImage(item.image_url);
  const distance = formatDistance(item.distance_m);
  return (
    <Link
      href={`/customer/shops/${item.shop.id}`}
      className="flex h-full gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <ImageOff className="size-5" aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">{item.name}</span>
        <span className="mt-0.5 block font-heading text-lg font-bold text-primary">{item.price_label}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <Store className="size-3.5" aria-hidden="true" /> {item.shop.name}
          </span>
          {(item.shop.area || distance) && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" />
              {[item.shop.area, distance && `${distance} away`].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
      </span>
      <SaveItemButton itemId={item.id} name={item.name} initial={item.is_saved} className="-mr-2 -mt-2" />
    </Link>
  );
}

export function ItemSearchFromUrl() {
  return <ItemSearch initial={useSearchParams().get("q") ?? ""} />;
}

/**
 * Customer search for products and services at nearby shops (spec 014 US2). Matches names and the
 * shopkeepers' search tags in English, Hinglish, Gujlish, Hindi and Gujarati, with spelling mistakes.
 */
export function ItemSearch({ initial }: { initial: string }) {
  const [query, setQuery] = useState(initial);
  const q = useDebounced(query.trim(), 350);
  const location = useLocation();
  const waitingForLocation = location.status === "locating";

  // Keep the address bar in step so Back and sharing keep the search (no navigation needed).
  useEffect(() => {
    const url = q ? `?q=${encodeURIComponent(q)}` : window.location.pathname;
    window.history.replaceState(null, "", url);
  }, [q]);

  // Search at once; when the location arrives the same search re-runs, sorted nearest first.
  // A location never hides results, it only orders them.
  let path: string | null = null;
  if (q.length >= 2) {
    const params = new URLSearchParams({ q });
    if (location.point) {
      params.set("latitude", String(location.point.latitude));
      params.set("longitude", String(location.point.longitude));
    }
    path = `/customer/search/items?${params}`;
  }
  const { data, error, loading, reload } = useApi<ItemSearchPage>(path);

  return (
    <>
      <PageHeader
        eyebrow="Search"
        title="Find it nearby"
        description="Type in any language: English, Hindi, Gujarati, Hinglish or Gujlish. Spelling mistakes are fine."
      />

      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative mb-4 max-w-2xl">
        <label htmlFor="item-search" className="sr-only">Search products and services</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id="item-search"
          type="search"
          autoFocus
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={60}
          placeholder="kurti, joota, बाल कटवाना, ચંપલ…"
          className="h-12 rounded-2xl bg-card pl-12 pr-12 text-base [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <Button type="button" variant="ghost" size="icon" className="absolute right-0.5 top-0.5 size-11" onClick={() => setQuery("")} aria-label="Clear search">
            <X aria-hidden="true" />
          </Button>
        )}
      </form>

      <p className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
        <MapPin className="size-3.5" aria-hidden="true" />
        {waitingForLocation
          ? "Finding your location…"
          : location.point
            ? `Nearest shops first${location.label ? `, from ${location.label}` : ""}`
            : "Location is off, so results are not sorted by distance."}
      </p>

      {q.length < 2 ? (
        <section aria-labelledby="try-heading">
          <h2 id="try-heading" className="mb-3 text-sm font-semibold">Try searching for</h2>
          <ul className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <button
                  type="button"
                  onClick={() => setQuery(ex)}
                  className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 text-sm font-medium hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {ex}
                </button>
              </li>
            ))}
          </ul>
          {query.trim().length === 1 && <p className="mt-4 text-sm text-muted-foreground">Type at least 2 letters.</p>}
        </section>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data || (loading && data.query !== q) ? (
        <div className="grid gap-3 sm:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No products or services found"
          description={`Nothing nearby matches "${data.query}". Try another word, or the name in Hindi or Gujarati.`}
        />
      ) : (
        <section aria-labelledby="results-heading">
          <h2 id="results-heading" className="sr-only">Results</h2>
          <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
            {data.total} {data.total === 1 ? "result" : "results"} for &ldquo;{data.query}&rdquo;
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.items.map((item) => (
              <li key={item.id}>
                <ResultCard item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
