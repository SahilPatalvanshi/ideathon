"use client";

import { TicketPercent, X } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorState, PageHeader } from "@/components/dashboard-bits";
import { OfferCard } from "@/components/offer-reel-cards";
import { OfferDetailSheet } from "@/components/offers/offer-detail-sheet";
import { OfferTypeChips } from "@/components/offers/offer-type-chips";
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
        <OfferTypeChips types={types.data} selected={selected} counts={data?.counts} onToggle={toggle} />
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
