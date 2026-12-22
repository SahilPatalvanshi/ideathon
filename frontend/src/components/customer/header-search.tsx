"use client";

import { ArrowLeft, ArrowRight, History, ImageOff, LoaderCircle, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CategoryIcon } from "@/components/dashboard-bits";
import { OfferTypeIcon } from "@/components/offers/offer-type-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApi } from "@/hooks/use-api";
import { useDebounced } from "@/hooks/use-debounced";
import { formatDistance, lastLocation, safeImage } from "@/lib/geo";
import { addRecentSearch, clearRecentSearches, readRecentSearches, SEARCH_EXAMPLES } from "@/lib/recent-searches";
import { NO_FILTERS, searchPaths, searchQuery } from "@/lib/search-filters";
import type { Category, ItemSearchPage, OfferSearchPage } from "@/lib/types";
import { cn } from "@/lib/utils";

const RESULTS_PATH = "/customer/search";
const MAX_ITEMS = 5;
const MAX_OFFERS = 3;

/**
 * The search for products, services and live offers in the top bar, beside the logo (specs 012, 013). On phones a
 * button opens it over the bar. Before typing it offers recent searches, ideas and categories. Starts fresh on every page; on the results page it shows the search.
 */
export function HeaderSearch() {
  const pathname = usePathname();
  const q = useSearchParams().get("q") ?? "";
  const initial = pathname === RESULTS_PATH ? q : "";
  return <SearchBox key={`${pathname}?${initial}`} initial={initial} />;
}

function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initial);
  const [listOpen, setListOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);

  const typed = query.trim();
  const q = useDebounced(typed, 250);
  // Nearest first when a location is already known; it is never asked for here.
  const paths = listOpen && q.length >= 2 ? searchPaths(q, "all", NO_FILTERS, lastLocation()) : null;
  const { data, error } = useApi<ItemSearchPage>(paths?.items ?? null);
  const offerSearch = useApi<OfferSearchPage>(paths?.offers ?? null);
  // Both together, so rows don't move under the pointer; products still show if the offers fail.
  const offerPage = offerSearch.data?.query === typed ? offerSearch.data : null;
  const ready = data !== null && data.query === typed && (offerPage !== null || offerSearch.error !== null);
  const items = ready ? data.items.slice(0, MAX_ITEMS) : [];
  const offers = ready ? (offerPage?.items.slice(0, MAX_OFFERS) ?? []) : [];
  // One list for the arrow keys: products first, then offers.
  const links = [
    ...items.map((i) => `/customer/items/${i.id}`),
    ...offers.map((o) => `${RESULTS_PATH}?${searchQuery(typed, "offers", NO_FILTERS, o.id)}`),
  ];
  const showList = listOpen && typed.length >= 2;
  const showExplore = listOpen && typed.length < 2;
  const categories = useApi<Category[]>(showExplore ? "/categories" : null);

  // Close when something outside is pressed.
  useEffect(() => {
    if (!listOpen && !phoneOpen) return;
    const onDown = (e: PointerEvent) => {
      if (root.current?.contains(e.target as Node)) return;
      setListOpen(false);
      setPhoneOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [listOpen, phoneOpen]);

  useEffect(() => {
    if (phoneOpen) input.current?.focus();
  }, [phoneOpen]);

  function open() {
    setRecent(readRecentSearches());
    setListOpen(true);
  }

  function close() {
    setListOpen(false);
    setPhoneOpen(false);
    setActive(-1);
  }

  function go(href: string) {
    close();
    input.current?.blur();
    router.push(href);
  }

  const resultsFor = (text: string) => `${RESULTS_PATH}?q=${encodeURIComponent(text)}`;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const chosen = showList ? links[active] : undefined;
    if (typed.length < 2) return;
    addRecentSearch(typed);
    go(chosen ?? resultsFor(typed));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && links.length > 0) {
      e.preventDefault();
      setListOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a < 0 ? (step > 0 ? 0 : links.length - 1) : (a + step + links.length) % links.length));
    }
  }

  return (
    <div ref={root} className="ml-auto md:relative md:ml-0 md:max-w-xl md:flex-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn("size-11 rounded-full text-secondary-foreground md:hidden", phoneOpen && "invisible")}
        onClick={() => setPhoneOpen(true)}
        aria-label="Search products, services and offers"
        aria-expanded={phoneOpen}
      >
        <Search className="size-5" aria-hidden="true" />
      </Button>

      <form
        role="search"
        onSubmit={submit}
        className={cn(
          "items-center gap-1 md:static md:flex md:bg-transparent md:p-0",
          phoneOpen ? "absolute inset-0 z-10 flex rounded-full bg-nav px-1.5" : "hidden",
        )}
      >
        <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 rounded-full md:hidden" onClick={close} aria-label="Close search">
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Button>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            ref={input}
            type="search"
            role="combobox"
            aria-label="Search products, services and offers"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 && links[active] ? `${listId}-${active}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={60}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setListOpen(true);
              setActive(-1);
            }}
            onFocus={open}
            onClick={open}
            onKeyDown={onKeyDown}
            placeholder="Search products, services, offers"
            className="h-10 rounded-full bg-card pl-10 pr-11 text-base md:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 size-10 rounded-full"
              onClick={() => {
                setQuery("");
                setActive(-1);
                input.current?.focus();
              }}
              aria-label="Clear search"
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      </form>

      {showExplore && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 grid max-h-[min(32rem,calc(100dvh-10rem))] gap-5 overflow-y-auto rounded-2xl border bg-popover p-4 text-popover-foreground shadow-xl">
          {recent.length > 0 && (
            <section aria-label="Recent searches">
              <div className="mb-1 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent searches</h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearRecentSearches();
                    setRecent([]);
                  }}
                >
                  Clear
                </Button>
              </div>
              <ul>
                {recent.map((text) => (
                  <li key={text}>
                    <Link href={resultsFor(text)} onClick={close} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm hover:bg-accent">
                      <History className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="truncate">{text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-label="Try searching for">
            <h2 className="mb-2 text-sm font-semibold">Try searching for</h2>
            <ul className="flex flex-wrap gap-2">
              {SEARCH_EXAMPLES.map((text) => (
                <li key={text}>
                  <Link href={resultsFor(text)} onClick={close} className="inline-flex min-h-10 items-center rounded-full border bg-card px-3.5 text-sm font-medium hover:border-primary hover:text-primary">
                    {text}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          {categories.data && categories.data.length > 0 && (
            <section aria-label="Explore by category">
              <h2 className="mb-2 text-sm font-semibold">Explore by category</h2>
              <ul className="grid grid-cols-2 gap-2">
                {categories.data.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/customer/nearby?category=${encodeURIComponent(c.slug)}`}
                      onClick={close}
                      className={`cat-tile cat-tile-${c.slug} flex h-full min-h-12 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold leading-tight`}
                    >
                      <CategoryIcon name={c.icon} className="size-5 shrink-0" />
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {showList && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-[min(32rem,calc(100dvh-10rem))] overflow-y-auto rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-xl">
          <div id={listId} role="listbox" aria-label="Matching products, services and offers">
          <ul role="group" aria-label="Products and services">
            {items.map((item, i) => {
              const img = safeImage(item.image_url);
              return (
                <li key={item.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <Link
                    href={`/customer/items/${item.id}`}
                    tabIndex={-1}
                    onClick={() => {
                      addRecentSearch(typed);
                      close();
                    }}
                    onPointerMove={() => setActive(i)}
                    className={cn("flex items-center gap-3 rounded-xl p-2", i === active && "bg-accent")}
                  >
                    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="size-full object-cover" />
                      ) : (
                        <ImageOff className="size-4" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{item.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[item.shop.name, formatDistance(item.distance_m) ?? item.shop.area].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 font-heading text-sm font-bold text-primary">{item.price_label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {offers.length > 0 && (
            <ul role="group" aria-label="Offers" className={cn(items.length > 0 && "mt-1 border-t pt-1")}>
              <li role="presentation" className="px-2 pb-1 pt-1.5 text-xs font-semibold text-muted-foreground">Offers</li>
              {offers.map((offer, n) => {
                const i = items.length + n;
                return (
                  <li key={offer.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                    <Link
                      href={links[i]!}
                      tabIndex={-1}
                      onClick={() => {
                        addRecentSearch(typed);
                        close();
                      }}
                      onPointerMove={() => setActive(i)}
                      className={cn("flex items-center gap-3 rounded-xl p-2", i === active && "bg-accent")}
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                        <OfferTypeIcon name={offer.type_icon} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{offer.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[offer.shop_name, formatDistance(offer.distance_m) ?? offer.shop_area].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="max-w-[40%] shrink-0 truncate rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
                        {offer.headline}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          </div>
          <div role="status">
            {error ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">{error.message}</p>
            ) : !ready ? (
              <p className="flex items-center gap-2 px-3 py-4 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Searching…
              </p>
            ) : links.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                Nothing matches &ldquo;{typed}&rdquo;. Try another word, or the name in Hindi or Gujarati.
              </p>
            ) : null}
          </div>
          {links.length > 0 && (
            <Link
              href={resultsFor(typed)}
              onClick={() => {
                addRecentSearch(typed);
                close();
              }}
              className="mt-1 flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-t text-sm font-semibold text-primary hover:bg-accent"
            >
              See all results <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
