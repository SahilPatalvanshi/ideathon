"use client";

import { ArrowDownUp, LayoutGrid, Navigation, Percent, X } from "lucide-react";
import { useState } from "react";
import { PillSelect } from "@/components/pill-select";
import { Button } from "@/components/ui/button";
import { formatDistance, RADIUS_OPTIONS } from "@/lib/geo";
import { cleanPrice, DISCOUNT_OPTIONS, type SearchFilters, type SearchSort, type SearchTab, sortOptions } from "@/lib/search-filters";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

/** From and to in rupees; applied with Enter or when leaving the two boxes. */
function PriceRange({ min, max, onChange }: { min: string; max: string; onChange: (min: string, max: string) => void }) {
  const [seen, setSeen] = useState({ min, max });
  const [low, setLow] = useState(min);
  const [high, setHigh] = useState(max);
  if (seen.min !== min || seen.max !== max) {
    // Changed from outside (Reset, Back): show the new values.
    setSeen({ min, max });
    setLow(min);
    setHigh(max);
  }

  function apply() {
    const swap = low !== "" && high !== "" && Number(low) > Number(high);
    const from = swap ? high : low;
    const to = swap ? low : high;
    if (from !== min || to !== max) {
      // The boxes follow once the address has the new prices. Setting them here too would
      // undo a Reset pressed right after typing.
      onChange(from, to);
    } else if (swap) {
      setLow(from);
      setHigh(to);
    }
  }

  const box =
    "h-full w-full min-w-0 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground md:text-sm";
  return (
    <form
      aria-label="Price in rupees"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) apply();
      }}
      className={cn(
        "flex h-11 min-w-0 items-center gap-1.5 rounded-full border bg-card px-3.5 sm:w-52 text-sm focus-within:ring-3 focus-within:ring-ring/50",
        (min || max) && "border-primary",
      )}
    >
      <span className="font-semibold text-primary" aria-hidden="true">₹</span>
      <input inputMode="numeric" aria-label="Lowest price in rupees" placeholder="From" value={low} onChange={(e) => setLow(cleanPrice(e.target.value))} className={box} />
      <span className="text-muted-foreground" aria-hidden="true">–</span>
      <input inputMode="numeric" aria-label="Highest price in rupees" placeholder="To" value={high} onChange={(e) => setHigh(cleanPrice(e.target.value))} className={box} />
      <button type="submit" tabIndex={-1} className="sr-only">Apply price</button>
    </form>
  );
}

/** Distance, category, the open tab's own filters and sorting (spec 013 US2). */
export function SearchFilterBar({
  tab,
  filters,
  located,
  categories,
  active,
  onChange,
  onReset,
}: {
  tab: SearchTab;
  filters: SearchFilters;
  /** Distance and "nearest" need a location. */
  located: boolean;
  categories: Category[] | null;
  /** How many filters are on. */
  active: number;
  onChange: (part: Partial<SearchFilters>) => void;
  onReset: () => void;
}) {
  const on = "border-primary text-primary";
  // Two in a row on phones.
  const select = "w-full shadow-none sm:w-auto";
  return (
    <div role="group" aria-label="Filters" className="mb-3 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
      <PillSelect
        id="search-distance"
        label="Distance"
        icon={Navigation}
        disabled={!located}
        value={located ? filters.radius : ""}
        onChange={(radius) => onChange({ radius })}
        className={cn(select, located && filters.radius && on)}
      >
        <option value="">Any distance</option>
        {RADIUS_OPTIONS.map((r) => (
          <option key={r.value} value={String(r.value)}>
            Within {r.label}
          </option>
        ))}
        {filters.radius && !RADIUS_OPTIONS.some((r) => String(r.value) === filters.radius) && (
          <option value={filters.radius}>Within {formatDistance(Number(filters.radius))}</option>
        )}
      </PillSelect>
      <PillSelect
        id="search-category"
        label="Category"
        icon={LayoutGrid}
        value={filters.category}
        onChange={(category) => onChange({ category })}
        className={cn(select, filters.category && on)}
      >
        <option value="">All categories</option>
        {categories?.map((c) => (
          <option key={c.id} value={c.slug}>
            {c.name}
          </option>
        ))}
      </PillSelect>
      {tab === "items" && (
        <PriceRange min={filters.minPrice} max={filters.maxPrice} onChange={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })} />
      )}
      {tab === "offers" && (
        <PillSelect
          id="search-discount"
          label="Discount"
          icon={Percent}
          value={filters.discount}
          onChange={(discount) => onChange({ discount })}
          className={cn(select, filters.discount && on)}
        >
          <option value="">Any discount</option>
          {DISCOUNT_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {d}% or more off
            </option>
          ))}
          {filters.discount && !DISCOUNT_OPTIONS.some((d) => d === filters.discount) && (
            <option value={filters.discount}>{filters.discount}% or more off</option>
          )}
        </PillSelect>
      )}
      <PillSelect
        id="search-sort"
        label="Sort by"
        icon={ArrowDownUp}
        value={!located && filters.sort === "distance" ? "match" : filters.sort}
        onChange={(sort) => onChange({ sort: sort as SearchSort })}
        className={select}
      >
        {sortOptions(tab).map((s) => (
          <option key={s.value} value={s.value} disabled={s.value === "distance" && !located}>
            {s.label}
          </option>
        ))}
      </PillSelect>
      {/* Set by the chat's "See all"; here they can only be taken off. */}
      {filters.place && (
        <Button variant="outline" className={cn("h-11 min-w-0 rounded-full", on)} aria-label={`Stop searching near ${filters.place.label}`} onClick={() => onChange({ place: null })}>
          <span className="truncate">Near {filters.place.label}</span> <X aria-hidden="true" />
        </Button>
      )}
      {tab === "items" && filters.exact && (
        <Button variant="outline" className={cn("h-11 rounded-full", on)} aria-label="Exact matches only. Show similar results too" onClick={() => onChange({ exact: false })}>
          Exact matches <X aria-hidden="true" />
        </Button>
      )}
      {active > 0 && (
        <Button variant="ghost" className="h-11 rounded-full" onClick={onReset}>
          <X aria-hidden="true" /> Reset filters
        </Button>
      )}
    </div>
  );
}
