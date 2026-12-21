"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ImageOff, MapPin, SearchX, Store } from "lucide-react";
import { EmptyState, ErrorState, PageHeader } from "@/components/dashboard-bits";
import { useLocation } from "@/components/nearby/use-location";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { formatDistance, safeImage } from "@/lib/geo";
import { SEARCH_EXAMPLES } from "@/lib/recent-searches";
import type { ItemSearchPage, ItemSearchResult } from "@/lib/types";
import { SaveItemButton } from "@/components/saved/save-item-button";

function ResultCard({ item }: { item: ItemSearchResult }) {
  const img = safeImage(item.image_url);
  const distance = formatDistance(item.distance_m);
  return (
    <Link
      href={`/customer/items/${item.id}`}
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

/**
 * All results of a search from the top bar, read from the address (?q=) (specs 008 and 012). Matches
 * names and the shopkeepers' search tags in English, Hinglish, Gujlish, Hindi and Gujarati, with
 * spelling mistakes.
 */
export function ItemSearch() {
  const q = (useSearchParams().get("q") ?? "").trim().slice(0, 60);
  const location = useLocation();
  const waitingForLocation = location.status === "locating";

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
        title={q ? `Results for “${q}”` : "Find it nearby"}
        description="Search from the top bar, in any language: English, Hindi, Gujarati, Hinglish or Gujlish. Spelling mistakes are fine."
      />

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
            {SEARCH_EXAMPLES.map((ex) => (
              <li key={ex}>
                <Link
                  href={`?q=${encodeURIComponent(ex)}`}
                  className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 text-sm font-medium hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {ex}
                </Link>
              </li>
            ))}
          </ul>
          {q.length === 1 && <p className="mt-4 text-sm text-muted-foreground">Type at least 2 letters.</p>}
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
