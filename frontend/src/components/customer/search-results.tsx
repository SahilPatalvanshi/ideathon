"use client";

import Link from "next/link";
import { ImageOff, MapPin, SearchX, Store } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState, ErrorState, SectionTitle } from "@/components/dashboard-bits";
import { OfferCard } from "@/components/offer-reel-cards";
import { SaveItemButton } from "@/components/saved/save-item-button";
import { Rating } from "@/components/shops/rating";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistance, safeImage } from "@/lib/geo";
import type { SearchTab } from "@/lib/search-filters";
import type { ItemSearchPage, ItemSearchResult, OfferSearchPage, OfferSearchResult } from "@/lib/types";
import { cn } from "@/lib/utils";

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
          {item.shop_rating_count > 0 && <Rating value={item.shop_rating} count={item.shop_rating_count} />}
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

function ItemGrid({ items }: { items: ItemSearchResult[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.id}>
          <ResultCard item={item} />
        </li>
      ))}
    </ul>
  );
}

function OfferGrid({ offers, onOpen }: { offers: OfferSearchResult[]; onOpen: (id: number) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {offers.map((offer) => (
        <li key={offer.id}>
          <OfferCard offer={offer} onOpen={() => onOpen(offer.id)} />
        </li>
      ))}
    </ul>
  );
}

function countLabel(shown: number, total: number): string {
  if (shown < total) return `First ${shown} of ${total} results`;
  return `${total} ${total === 1 ? "result" : "results"}`;
}

function SectionCount({ shown, total }: { shown: number; total: number }) {
  return <span className="text-sm text-muted-foreground">{countLabel(shown, total)}</span>;
}

/** On All, when one search fails and the other still has results to show. */
function PartFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-2 text-sm">
      Couldn&apos;t load {what}.
      <Button variant="outline" className="h-11" onClick={onRetry}>Try again</Button>
    </div>
  );
}

/** The list of the open tab, or why it is empty (spec 013 US1). */
export function SearchResults({
  tab,
  q,
  items: itemPage,
  offers: offerPage,
  itemsError,
  offersError,
  filtered,
  busy,
  onRetry,
  onTab,
  onReset,
  onOffer,
}: {
  tab: SearchTab;
  q: string;
  /** Null until this search has answered. */
  items: ItemSearchPage | null;
  offers: OfferSearchPage | null;
  filtered: boolean;
  itemsError: { message: string } | null;
  offersError: { message: string } | null;
  busy: boolean;
  onRetry: () => void;
  onTab: (tab: SearchTab) => void;
  onReset: () => void;
  onOffer: (id: number) => void;
}) {
  const items = itemsError ? null : itemPage;
  const offers = offersError ? null : offerPage;
  const needItems = tab !== "offers";
  const needOffers = tab !== "items";
  if ((needItems && !items && !itemsError) || (needOffers && !offers && !offersError)) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy="true">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
    );
  }

  const itemCount = tab === "offers" ? 0 : (items?.total ?? 0);
  const offerCount = tab === "items" ? 0 : (offers?.total ?? 0);

  if (itemCount + offerCount === 0) {
    // On All, one failed search must not hide what the other found; with nothing found it is an error.
    const error = (needItems && itemsError) || (needOffers && offersError);
    if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
    const what = tab === "offers" ? "offers" : tab === "items" ? "products or services" : "results";
    const other = tab === "offers" ? items : tab === "items" ? offers : null;
    let action: ReactNode;
    if (filtered) {
      action = <Button variant="outline" className="h-11" onClick={onReset}>Reset filters</Button>;
    } else if (other && other.total > 0) {
      action = (
        <Button variant="outline" className="h-11" onClick={() => onTab(tab === "offers" ? "items" : "offers")}>
          See {other.total} {tab === "offers" ? "in products & services" : other.total === 1 ? "offer" : "offers"}
        </Button>
      );
    }
    return (
      <EmptyState
        icon={SearchX}
        title={`No ${what} found`}
        description={
          filtered
            ? `Nothing matches "${q}" with these filters.`
            : tab === "offers"
              ? `No live offer mentions "${q}". Try an English word, a shop name or a kind of offer like "combo".`
              : `Nothing matches "${q}". Try another word, or the name in Hindi or Gujarati.`
        }
        action={action}
      />
    );
  }

  const open = tab === "offers" ? offers : items;

  return (
    <div className={cn("grid grid-cols-1 gap-8 transition-opacity", busy && "opacity-60")} aria-busy={busy}>
      {tab === "all" ? (
        <>
          {itemsError && <PartFailed what="products and services" onRetry={onRetry} />}
          {items && itemCount > 0 && (
            <section aria-labelledby="items-heading">
              <SectionTitle id="items-heading" title="Products & services" action={<SectionCount shown={items.items.length} total={itemCount} />} />
              <ItemGrid items={items.items} />
            </section>
          )}
          {offersError && <PartFailed what="offers" onRetry={onRetry} />}
          {offers && offerCount > 0 && (
            <section aria-labelledby="offers-heading">
              <SectionTitle id="offers-heading" title="Offers" action={<SectionCount shown={offers.items.length} total={offerCount} />} />
              <OfferGrid offers={offers.items} onOpen={onOffer} />
            </section>
          )}
        </>
      ) : (
        <section aria-labelledby="results-heading">
          <h2 id="results-heading" className="sr-only">Results</h2>
          <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
            {countLabel(open?.items.length ?? 0, itemCount + offerCount)} for &ldquo;{q}&rdquo;
          </p>
          {tab === "offers" && offers && <OfferGrid offers={offers.items} onOpen={onOffer} />}
          {tab === "items" && items && <ItemGrid items={items.items} />}
        </section>
      )}
    </div>
  );
}
