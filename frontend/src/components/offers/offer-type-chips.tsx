import { OfferTypeIcon } from "@/components/offers/offer-type-icon";
import { Skeleton } from "@/components/ui/skeleton";
import type { OfferType, OfferTypeKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Toggle chips for the kinds of offer, with how many offers each has (Offers page and search). */
export function OfferTypeChips({
  types,
  selected,
  counts,
  onToggle,
  hideEmpty = false,
}: {
  types: OfferType[] | null;
  selected: OfferTypeKey[];
  counts: Record<OfferTypeKey, number> | undefined;
  onToggle: (key: OfferTypeKey) => void;
  /** Leave out kinds without offers, unless picked. */
  hideEmpty?: boolean;
}) {
  const shown = hideEmpty ? types?.filter((t) => selected.includes(t.key) || (counts?.[t.key] ?? 0) > 0) : types;
  return (
    <div
      className="flex gap-2 overflow-x-auto px-4 pb-2 sm:flex-wrap sm:overflow-visible sm:px-0"
      role="group"
      aria-label="Filter by kind of offer"
    >
      {shown
        ? shown.map((t) => {
            const count = counts?.[t.key] ?? 0;
            const on = selected.includes(t.key);
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(t.key)}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring sm:min-h-10",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40",
                  !on && count === 0 && "text-muted-foreground",
                )}
              >
                <OfferTypeIcon name={t.icon} className={on ? "" : "text-brand"} />
                {t.name}
                <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-white/20" : "bg-muted text-muted-foreground")}>
                  {count}
                </span>
              </button>
            );
          })
        : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-10 w-36 shrink-0 rounded-full" />)}
    </div>
  );
}
