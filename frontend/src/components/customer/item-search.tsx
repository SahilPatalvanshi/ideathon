"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin } from "lucide-react";
import { SearchFilterBar } from "@/components/customer/search-filter-bar";
import { SearchResults } from "@/components/customer/search-results";
import { PageHeader } from "@/components/dashboard-bits";
import { useLocation } from "@/components/nearby/use-location";
import { OfferDetailSheet } from "@/components/offers/offer-detail-sheet";
import { OfferTypeChips } from "@/components/offers/offer-type-chips";
import { useApi } from "@/hooks/use-api";
import { SEARCH_EXAMPLES } from "@/lib/recent-searches";
import {
  filterCount,
  NO_FILTERS,
  readFilters,
  readTab,
  searchPaths,
  searchQuery,
  type SearchFilters,
  type SearchTab,
} from "@/lib/search-filters";
import { type Category, type ItemSearchPage, OFFER_TYPE_KEYS, type OfferSearchPage, type OfferType } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Results of a search from the top bar: products, services and live offers, with filters
 * (specs 008, 012 and 013). The search, tab, filters and open offer all live in the address.
 */
export function ItemSearch() {
  const router = useRouter();
  const params = useSearchParams();
  const q = (params.get("q") ?? "").trim().slice(0, 60);
  const tab = readTab(params);
  const filters = readFilters(params, tab, OFFER_TYPE_KEYS);
  const openOffer = Number(params.get("offer")) || null;

  const location = useLocation();
  const located = filters.place !== null || location.point !== null;
  const searching = q.length >= 2;

  // Search at once; when the location arrives the same search re-runs, with distances.
  const paths = searchPaths(q, tab, filters, location.point);
  const items = useApi<ItemSearchPage>(searching ? paths.items : null);
  const offers = useApi<OfferSearchPage>(searching ? paths.offers : null);
  const categories = useApi<Category[]>(searching ? "/categories" : null);
  const types = useApi<OfferType[]>(searching && tab === "offers" ? "/offer-types" : null);
  // Right after a new search the hook still holds the last one's results.
  const itemPage = items.data?.query === q ? items.data : null;
  const offerPage = offers.data?.query === q ? offers.data : null;

  const show = (nextTab: SearchTab, next: SearchFilters, offerId: number | null = null) =>
    router.replace(`?${searchQuery(q, nextTab, next, offerId)}`, { scroll: false });
  const change = (part: Partial<SearchFilters>) => show(tab, { ...filters, ...part });
  const reset = () => show(tab, NO_FILTERS);
  const active = filterCount(filters);

  const tabs: { key: SearchTab; label: string; count: number | null }[] = [
    { key: "all", label: "All", count: null },
    { key: "items", label: "Products & services", count: itemPage?.total ?? null },
    { key: "offers", label: "Offers", count: offerPage?.total ?? null },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Search"
        title={q ? `Results for “${q}”` : "Find it nearby"}
        description="Products, services and live offers. Products can be searched in English, Hindi, Gujarati, Hinglish or Gujlish. Spelling mistakes are fine."
      />

      {!searching ? (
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
      ) : (
        <>
          <div
            role="group"
            aria-label="Kind of result"
            className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0"
          >
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={tab === t.key}
                onClick={() => show(t.key, filters)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  tab === t.key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40",
                )}
              >
                {t.label}
                {t.count !== null && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs tabular-nums",
                      tab === t.key ? "bg-white/20" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <SearchFilterBar
            tab={tab}
            filters={filters}
            located={located}
            categories={categories.data}
            active={active}
            onChange={change}
            onReset={reset}
          />

          {tab === "offers" && (
            <div className="-mx-4 mb-3 sm:mx-0">
              <OfferTypeChips
                types={offerPage ? types.data : null}
                selected={filters.types}
                counts={offerPage?.counts}
                hideEmpty
                onToggle={(key) =>
                  change({
                    types: filters.types.includes(key) ? filters.types.filter((k) => k !== key) : [...filters.types, key],
                  })
                }
              />
            </div>
          )}

          <p className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            {filters.place
              ? `Distances are from ${filters.place.label}`
              : location.status === "locating"
              ? "Finding your location…"
              : located
                ? `Distances are from ${location.label ?? "where you are"}`
                : "Location is off, so the distance filter and nearest first can't be used."}
          </p>

          <SearchResults
            tab={tab}
            q={q}
            items={itemPage}
            offers={offerPage}
            filtered={active > 0}
            itemsError={items.error}
            offersError={offers.error}
            busy={(tab !== "offers" && items.loading) || (tab !== "items" && offers.loading)}
            onRetry={() => {
              items.reload();
              offers.reload();
            }}
            onTab={(next) => show(next, filters)}
            onReset={reset}
            onOffer={(id) => show(tab, filters, id)}
          />
        </>
      )}

      <OfferDetailSheet offerId={openOffer} onClose={() => show(tab, filters)} />
    </>
  );
}
