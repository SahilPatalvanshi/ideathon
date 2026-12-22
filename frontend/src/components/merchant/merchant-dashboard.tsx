"use client";

import Link from "next/link";
import {
  ArrowRight,
  Clapperboard,
  Clock,
  Eye,
  Heart,
  MessageCircle,
  Send,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Store,
  TicketPercent,
  Upload,
  Users,
} from "lucide-react";
import { CategoryIcon, EmptyState, ErrorState, PageHeader, SectionTitle, StatCard, StatGridSkeleton } from "@/components/dashboard-bits";
import { OfferCard, ReelCard } from "@/components/offer-reel-cards";
import { Rating } from "@/components/shops/rating";
import { ShopAudienceInsights } from "@/components/insights/audience-insights";
import { useUser } from "@/components/user-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { safeImage } from "@/lib/geo";
import type { Shop, MerchantDashboard as Dashboard } from "@/lib/types";
import { SavedIcon } from "@/components/saved-icon";

function ShopCard({ shop, rating, ratingCount }: { shop: Shop; rating: number | null; ratingCount: number }) {
  return (
    <Card className="relative gap-0 overflow-hidden p-0">
      <div className="bg-market-glow relative border-b p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-cover-via to-cover-from text-white shadow-md shadow-indigo-900/25">
            {safeImage(shop.logo_url) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={safeImage(shop.logo_url)!} alt={`${shop.name} photo`} className="size-full object-cover" />
            ) : shop.category ? (
              <CategoryIcon name={shop.category.icon} className="size-8" />
            ) : (
              <Store className="size-8" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight">{shop.name}</h2>
              {shop.category && <Badge variant="secondary">{shop.category.name}</Badge>}
            </div>
            <Link href="/merchant/shop#reviews" className="mt-1 inline-flex min-h-6 items-center gap-2 text-sm underline-offset-4 hover:underline">
              <Rating value={rating} count={ratingCount} />
              {ratingCount > 0 && <span className="font-semibold text-primary">See reviews</span>}
            </Link>
            {shop.description && <p className="mt-1.5 max-w-2xl text-muted-foreground">{shop.description}</p>}
          </div>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-4 p-6 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex gap-2.5">
          <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <dt className="font-semibold">Address</dt>
            <dd className="text-muted-foreground">{shop.address}</dd>
          </div>
        </div>
        <div className="flex gap-2.5">
          <Clock className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <dt className="font-semibold">Opening hours</dt>
            <dd className="text-muted-foreground">{shop.opening_hours ?? "Not set"}</dd>
          </div>
        </div>
        <div className="flex gap-2.5">
          <Phone className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <dt className="font-semibold">Phone</dt>
            <dd className="text-muted-foreground">{shop.phone ?? "Not set"}</dd>
          </div>
        </div>
      </dl>
      <div className="flex flex-wrap gap-2 border-t px-6 py-4">
        {shop.google_maps_url && (
          <Button
            variant="outline"
            className="border-map/30 text-map hover:bg-map/10 hover:text-map"
            render={<a href={shop.google_maps_url} target="_blank" rel="noopener noreferrer" />}
            nativeButton={false}
          >
            <Navigation aria-hidden="true" /> Open in Google Maps
          </Button>
        )}
        <Button variant="outline" render={<Link href="/merchant/shop" />} nativeButton={false}>
          <Pencil aria-hidden="true" /> Edit shop
        </Button>
      </div>
    </Card>
  );
}

export function MerchantDashboard() {
  const { user } = useUser();
  const { data, error, loading, reload } = useApi<Dashboard>("/merchant/dashboard");

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title={user ? `Hi ${user.full_name.split(" ")[0]}, here's your shop` : "Your shop"}
        description="Who your customers are, what they open and save, and how every reel and offer is doing."
        actions={
          <>
            <Button render={<Link href="/merchant/reels/new" />} nativeButton={false}>
              <Upload aria-hidden="true" /> Upload reel
            </Button>
            <Button variant="outline" render={<Link href="/merchant/offers/new" />} nativeButton={false}>
              <Plus aria-hidden="true" /> Add offer
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading || !data ? (
        <div className="grid grid-cols-1 gap-6">
          <Skeleton className="h-64 rounded-xl" />
          <StatGridSkeleton />
        </div>
      ) : !data.shop ? (
        <EmptyState
          icon={Store}
          title="Your shop isn't set up yet"
          description="Add your shop name, category and location so customers can find you."
          action={<Button render={<Link href="/merchant/setup" />} nativeButton={false}>Set up your shop</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-8">
          <ShopCard shop={data.shop} rating={data.rating} ratingCount={data.rating_count} />

          <ShopAudienceInsights />

          <section aria-labelledby="totals" className="grid gap-4">
            <h2 id="totals" className="font-heading text-xl font-bold tracking-tight">All-time totals</h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard label="Reel views" value={data.totals.views} icon={Eye} tone="blue" />
              <StatCard label="Reel likes" value={data.totals.likes} icon={Heart} tone="pink" />
              <StatCard label="Reel saves" value={data.totals.reel_saves} icon={SavedIcon} tone="purple" />
              <StatCard label="Reel comments" value={data.totals.reel_comments} icon={MessageCircle} tone="green" />
              <StatCard label="Reel shares" value={data.totals.reel_shares} icon={Send} tone="blue" />
              <StatCard label="Saved your shop" value={data.totals.shop_saves} icon={Store} tone="orange" hint="Customers who saved your shop" />
              <StatCard label="Offer views" value={data.totals.offer_views} icon={TicketPercent} tone="green" hint="Times customers opened your offers" />
              <StatCard label="People who viewed offers" value={data.totals.offer_viewers} icon={Users} tone="stone" />
            </div>
          </section>

          <Card className="flex-row flex-wrap items-center gap-4 p-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-brand">
              <Eye className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 basis-56">
              <p className="font-semibold">Who viewed your offers?</p>
              <p className="text-sm text-muted-foreground">
                {data.totals.offer_viewers} {data.totals.offer_viewers === 1 ? "person" : "people"} opened your offers{" "}
                {data.totals.offer_views} times. See their names and areas.
              </p>
            </div>
            <Button render={<Link href="/merchant/offer-insights" />} nativeButton={false}>
              Offer insights <ArrowRight aria-hidden="true" />
            </Button>
          </Card>

          <section>
            <SectionTitle
              title="Your reels"
              action={<Link href="/merchant/reels" className="text-sm font-semibold text-primary hover:underline">Manage {data.totals.reels} reels</Link>}
            />
            {data.reels.length ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {data.reels.map((reel, i) => (
                  <div key={reel.id} className="grid gap-2">
                    <Link href={`/merchant/reels/${reel.id}`} aria-label={`Manage reel: ${reel.caption ?? "reel"}`} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                      <ReelCard reel={reel} index={i} showShop={false} />
                    </Link>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <SavedIcon className="size-3.5" aria-hidden="true" /> {reel.saves} {reel.saves === 1 ? "save" : "saves"}
                      {reel.offer && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={reel.offer.is_active ? "text-success" : ""}>
                            {reel.offer.is_active ? "Offer live" : "Offer ended"}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={Clapperboard} title="No reels yet" description="Short product videos help customers find you." />
            )}
          </section>

          <section>
            <SectionTitle
              title="Offers"
              action={
                <span className="flex items-center gap-2 text-sm">
                  <Badge className="bg-success-soft text-success">{data.totals.active_offers} live</Badge>
                  <Badge variant="outline">{data.totals.expired_offers} ended</Badge>
                  <Button variant="ghost" size="sm" render={<Link href="/merchant/offers" />} nativeButton={false}>
                    Manage <ArrowRight aria-hidden="true" />
                  </Button>
                </span>
              }
            />
            {data.offers.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {data.offers.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} showShop={false} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={TicketPercent}
                title="No offers yet"
                description="Offers with an end date bring customers in."
                action={
                  <Button render={<Link href="/merchant/offers/new" />} nativeButton={false}>
                    <Plus aria-hidden="true" /> Add your first offer
                  </Button>
                }
              />
            )}
          </section>
        </div>
      )}
    </>
  );
}
