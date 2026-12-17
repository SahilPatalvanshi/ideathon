"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Bookmark, Clapperboard, Heart, MapPin, Store, TicketPercent } from "lucide-react";
import {
  CategoryIcon,
  EmptyState,
  ErrorState,
  PageHeader,
  SectionTitle,
  StatGridSkeleton,
} from "@/components/dashboard-bits";
import { OfferCard, ReelCard } from "@/components/offer-reel-cards";
import { OfferDetailSheet } from "@/components/offers/offer-detail-sheet";
import { useUser } from "@/components/user-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { CustomerDashboard as Dashboard } from "@/lib/types";

export function CustomerDashboard() {
  const { user } = useUser();
  const { data, error, loading, reload } = useApi<Dashboard>("/customer/dashboard");
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <>
      <PageHeader
        eyebrow="Discover"
        title={user ? `What are you looking for, ${user.full_name.split(" ")[0]}?` : "Discover local shops"}
        description={
          user?.area ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 text-brand" aria-hidden="true" /> Showing shops and offers around {user.area}
            </span>
          ) : (
            "Shops, reels and live offers from around you."
          )
        }
      />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading || !data ? (
        <div className="grid grid-cols-1 gap-6">
          <StatGridSkeleton count={6} />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10">
          <section>
            <SectionTitle title="Browse by category" />
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {data.categories.map((c) => (
                <li key={c.id}>
                  <Card className="h-full items-center gap-2 p-4 text-center transition-colors hover:border-primary/40 hover:bg-accent">
                    <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                      <CategoryIcon name={c.icon} className="size-6" />
                    </span>
                    <span className="text-sm font-semibold leading-tight">{c.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {c.shop_count} {c.shop_count === 1 ? "shop" : "shops"}
                    </span>
                  </Card>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <SectionTitle
              title="Live offers near you"
              action={
                <Button variant="ghost" size="sm" render={<Link href="/customer/offers" />} nativeButton={false}>
                  See all offers <ArrowRight aria-hidden="true" />
                </Button>
              }
            />
            {data.featured_offers.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {data.featured_offers.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} onOpen={() => setOpenId(offer.id)} />
                ))}
              </div>
            ) : (
              <EmptyState icon={TicketPercent} title="No live offers right now" description="Check back soon. Shops add new offers every week." />
            )}
          </section>

          <section>
            <SectionTitle title="Latest reels" />
            {data.recent_reels.length ? (
              <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
                {data.recent_reels.map((reel, i) => (
                  <div key={reel.id} className="w-40 shrink-0 snap-start sm:w-auto">
                    <ReelCard reel={reel} index={i} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={Clapperboard} title="No reels yet" description="Shops near you haven't posted reels yet." />
            )}
          </section>

          <section>
            <SectionTitle title="Your saved items" />
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Shops", value: data.saved_counts.shops, icon: Store },
                { label: "Reels", value: data.saved_counts.reels, icon: Heart },
                { label: "Offers", value: data.saved_counts.offers, icon: Bookmark },
              ].map(({ label, value, icon: Icon }) => (
                <Card key={label} className="items-center gap-1 p-4 text-center">
                  <Icon className="size-5 text-brand" aria-hidden="true" />
                  <span className="text-2xl font-bold tabular-nums">{value}</span>
                  <span className="text-xs text-muted-foreground">Saved {label.toLowerCase()}</span>
                </Card>
              ))}
            </div>
          </section>
        </div>
      )}
      <OfferDetailSheet offerId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
