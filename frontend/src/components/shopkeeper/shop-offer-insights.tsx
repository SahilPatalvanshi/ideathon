"use client";

import Link from "next/link";
import { Eye, MapPin, Plus, TicketPercent, Users } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorState, PageHeader, SectionTitle, StatCard, StatGridSkeleton } from "@/components/dashboard-bits";
import { ViewersDialog } from "@/components/offers/viewers-dialog";
import { OfferAudience } from "@/components/shopkeeper/offer-audience";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { Offer, OfferStatus, ShopAudience } from "@/lib/types";

const STATUS: Record<OfferStatus, { label: string; className: string }> = {
  live: { label: "Live", className: "bg-success-soft text-success" },
  scheduled: { label: "Scheduled", className: "bg-map/10 text-map" },
  ended: { label: "Ended", className: "bg-muted text-muted-foreground" },
};

/** Shopkeeper "Offer insights": who viewed the shop's offers (names and areas only) and views per offer. */
export function ShopOfferInsights() {
  const offers = useApi<Offer[]>("/shopkeeper/offers");
  const audience = useApi<ShopAudience>("/shopkeeper/offer-viewers");
  const [viewersOf, setViewersOf] = useState<Offer | null>(null);

  const ranked = [...(offers.data ?? [])].sort(
    (a, b) => (b.views ?? 0) - (a.views ?? 0) || (b.viewers ?? 0) - (a.viewers ?? 0),
  );
  const viewedOffers = ranked.filter((o) => (o.views ?? 0) > 0).length;
  const topArea = audience.data?.by_area[0];

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title="Offer insights"
        description="See who opened your offers and which area they came from. You see names and areas only, never phone numbers or emails."
        actions={
          <Button variant="outline" render={<Link href="/shopkeeper/offers" />} nativeButton={false}>
            <TicketPercent aria-hidden="true" /> Manage offers
          </Button>
        }
      />

      {offers.error?.status === 409 ? (
        <EmptyState
          icon={TicketPercent}
          title="Your shop isn't set up yet"
          description="Once your shop and offers are live, you'll see who viewed them here."
        />
      ) : offers.error ? (
        <ErrorState message={offers.error.message} onRetry={offers.reload} />
      ) : (
        <div className="grid grid-cols-1 gap-8">
          <section aria-labelledby="offer-totals">
            <h2 id="offer-totals" className="sr-only">Totals</h2>
            {!audience.data || !offers.data ? (
              <StatGridSkeleton />
            ) : (
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Offer views" value={audience.data.views} icon={Eye} tone="green" hint="Times customers opened your offers" />
                <StatCard label="People who viewed" value={audience.data.viewers} icon={Users} tone="blue" />
                <StatCard label="Offers viewed" value={`${viewedOffers} / ${ranked.length}`} icon={TicketPercent} tone="orange" />
                <StatCard label="Top area" value={topArea?.area ?? "—"} icon={MapPin} tone="purple" hint={topArea ? `${topArea.views} views` : undefined} />
              </div>
            )}
          </section>

          <OfferAudience />

          <section>
            <SectionTitle title="Views per offer" />
            {!offers.data ? (
              <Skeleton className="h-64 rounded-xl" />
            ) : ranked.length === 0 ? (
              <EmptyState
                icon={TicketPercent}
                title="No offers yet"
                description="Add an offer and you'll see who opens it here."
                action={
                  <Button render={<Link href="/shopkeeper/offers/new" />} nativeButton={false}>
                    <Plus aria-hidden="true" /> Add offer
                  </Button>
                }
              />
            ) : (
              <Card className="gap-0 p-0">
                <ul className="divide-y">
                  {ranked.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-brand">{o.headline}</span>
                          <Badge className={STATUS[o.status].className}>{STATUS[o.status].label}</Badge>
                        </p>
                        <p className="truncate text-sm text-muted-foreground">
                          {o.title} · {o.type_name}
                        </p>
                      </div>
                      <dl className="flex shrink-0 gap-5 text-sm tabular-nums">
                        <div className="text-right">
                          <dt className="text-xs text-muted-foreground">Views</dt>
                          <dd className="font-semibold">{o.views ?? 0}</dd>
                        </div>
                        <div className="text-right">
                          <dt className="text-xs text-muted-foreground">People</dt>
                          <dd className="font-semibold">{o.viewers ?? 0}</dd>
                        </div>
                      </dl>
                      <Button variant="outline" size="sm" onClick={() => setViewersOf(o)} disabled={!o.views}>
                        <Users aria-hidden="true" /> See who viewed
                      </Button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>
        </div>
      )}

      <ViewersDialog offer={viewersOf} onClose={() => setViewersOf(null)} />
    </>
  );
}
