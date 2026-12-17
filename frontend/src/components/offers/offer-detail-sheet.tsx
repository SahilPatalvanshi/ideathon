"use client";

import { AtSign, CalendarDays, Clock, Info, MapPin, Navigation, Phone, Store } from "lucide-react";
import { useEffect } from "react";
import { endsLabel, ErrorState, formatDay } from "@/components/dashboard-bits";
import { OfferCard } from "@/components/offer-reel-cards";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { post } from "@/lib/api";
import type { OfferDetail } from "@/lib/types";

function Row({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
        <dd className="text-sm">{children}</dd>
      </div>
    </div>
  );
}

/** Full offer details for customers. Opening it records a view (the server ignores repeats within 10 minutes). */
export function OfferDetailSheet({ offerId, onClose }: { offerId: number | null; onClose: () => void }) {
  const { data, error } = useApi<OfferDetail>(offerId ? `/customer/offers/${offerId}` : null);

  useEffect(() => {
    if (offerId) post(`/customer/offers/${offerId}/views`).catch(() => {});
  }, [offerId]);

  const offer = data && data.id === offerId ? data : null;

  return (
    <Sheet open={offerId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{offer?.title ?? "Offer"}</SheetTitle>
          <SheetDescription>{offer ? `${offer.shop.name}${offer.shop.area ? ` · ${offer.shop.area}` : ""}` : "Loading…"}</SheetDescription>
        </SheetHeader>

        <div className="grid gap-5 px-4 pb-6">
          {error ? (
            <ErrorState message={error.status === 404 ? "This offer has ended." : error.message} />
          ) : !offer ? (
            <>
              <Skeleton className="h-44 rounded-xl" />
              <Skeleton className="h-40 rounded-xl" />
            </>
          ) : (
            <>
              <OfferCard offer={offer} showShop={false} />
              {offer.description && <p className="text-sm leading-relaxed">{offer.description}</p>}

              <dl className="grid gap-4 rounded-xl border bg-card p-4">
                <Row icon={CalendarDays} label="Valid">
                  {formatDay(offer.start_date)} to {formatDay(offer.end_date)} · {endsLabel(offer.end_date)}
                </Row>
                <Row icon={Store} label="Shop">
                  {offer.shop.name}
                </Row>
                <Row icon={MapPin} label="Address">
                  {offer.shop.address}
                </Row>
                {offer.shop.opening_hours && (
                  <Row icon={Clock} label="Opening hours">
                    {offer.shop.opening_hours}
                  </Row>
                )}
                {offer.shop.phone && (
                  <Row icon={Phone} label="Phone">
                    <a href={`tel:${offer.shop.phone}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                      {offer.shop.phone}
                    </a>
                  </Row>
                )}
                {offer.shop.instagram_handle && (
                  <Row icon={AtSign} label="Instagram">
                    @{offer.shop.instagram_handle}
                  </Row>
                )}
              </dl>

              {offer.shop.google_maps_url && (
                <Button
                  size="lg"
                  className="w-full bg-map text-map-foreground hover:bg-map/90"
                  render={<a href={offer.shop.google_maps_url} target="_blank" rel="noopener noreferrer" />}
                  nativeButton={false}
                >
                  <Navigation aria-hidden="true" /> Open in Google Maps
                </Button>
              )}

              <p className="flex gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                When you open an offer, the shop can see your name and area, and ShopNear can see your account details.
              </p>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
