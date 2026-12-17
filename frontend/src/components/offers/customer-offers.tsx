"use client";

import { TicketPercent, X } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorState, PageHeader } from "@/components/dashboard-bits";
import { OfferCard } from "@/components/offer-reel-cards";
import { OfferDetailSheet } from "@/components/offers/offer-detail-sheet";
import { OfferTypeIcon } from "@/components/offers/offer-type-icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { CustomerOfferPage, OfferType, OfferTypeKey } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CustomerOffers() {
  const [selected, setSelected] = useState<OfferTypeKey[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const types = useApi<OfferType[]>("/offer-types");
  const query = selected.length ? `?types=${selected.join(",")}` : "";
  const { data, error, loading, reload } = useApi<CustomerOfferPage>(`/customer/offers${query}`);

  const toggle = (key: OfferTypeKey) =>
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const selectedNames = types.data?.filter((t) => selected.includes(t.key)).map((t) => t.name) ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Offers"
        title="Live offers around you"
        description="Only offers that are running today. Pick one or more kinds of deal to narrow the list."
      />

      <div className="-mx-4 mb-6 sm:mx-0">
        <div
          className="flex gap-2 overflow-x-auto px-4 pb-2 sm:flex-wrap sm:overflow-visible sm:px-0"
          role="group"
          aria-label="Filter by kind of offer"
        >
          {types.data
            ? types.data.map((t) => {
                const count = data?.counts[t.key] ?? 0;
                const on = selected.includes(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(t.key)}
                    className={cn(
                      "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                      on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card hover:border-primary/40",
                      !on && count === 0 && "text-muted-foreground",
                    )}
                  >
                    <OfferTypeIcon name={t.icon} className={on ? "" : "text-brand"} />
                    {t.name}
                    <span
                      className={cn(
                        "rounded-full px-1.5 text-xs tabular-nums",
                        on ? "bg-white/20" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })
            : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-10 w-36 shrink-0 rounded-full" />)}
        </div>
        {selected.length > 0 && (
          <div className="mt-2 flex items-center gap-2 px-4 text-sm text-muted-foreground sm:px-0" aria-live="polite">
            Showing {data?.items.length ?? "…"} offers: {selectedNames.join(", ")}
            <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
              <X aria-hidden="true" /> Clear
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title={selected.length ? "No live offers of this kind right now" : "No live offers right now"}
          description={selected.length ? "Try another kind of offer, or clear the filter." : "Shops add new offers every week."}
          action={
            selected.length ? (
              <Button variant="outline" onClick={() => setSelected([])}>
                Show all offers
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className={cn("grid gap-4 md:grid-cols-2 xl:grid-cols-3 transition-opacity", loading && "opacity-60")} aria-busy={loading}>
          {data.items.map((offer) => (
            <li key={offer.id}>
              <OfferCard offer={offer} onOpen={() => setOpenId(offer.id)} />
            </li>
          ))}
        </ul>
      )}

      <OfferDetailSheet offerId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
