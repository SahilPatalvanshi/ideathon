"use client";

import { ArrowLeft, AtSign, CalendarDays, Clapperboard, Clock, Heart, MapPin, Navigation, Phone, Store, TicketPercent } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, formatDay, endsLabel, SectionTitle } from "@/components/dashboard-bits";
import { ShopLogo } from "@/components/nearby/shop-preview";
import { ReelCard } from "@/components/offer-reel-cards";
import { CatalogList } from "@/components/shops/catalog-list";
import { OfferDetailSheet } from "@/components/offers/offer-detail-sheet";
import { OfferTypeIcon } from "@/components/offers/offer-type-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { api, post } from "@/lib/api";
import { formatDistance, lastLocation, safeImage } from "@/lib/geo";
import type { Offer, Reel, ShopProfile } from "@/lib/types";

function ShopOfferCard({ offer, onOpen }: { offer: Offer; onOpen: () => void }) {
  const img = safeImage(offer.image_url);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="relative grid aspect-[16/9] w-full place-items-center bg-gradient-to-br from-[#431cc9] via-[#7b2ff7] to-[#ef1c74] text-white">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
        ) : (
          <OfferTypeIcon name={offer.type_icon} className="size-10 opacity-80" />
        )}
        <span className="absolute left-3 top-3 rounded-lg bg-white px-2.5 py-1 text-sm font-extrabold text-[#d6145f] shadow">
          {offer.discount_percent ? `${offer.discount_percent}% OFF` : offer.headline}
        </span>
        <Badge className="absolute right-3 top-3 bg-green-600 text-white">Active offer</Badge>
      </span>
      <span className="flex flex-1 flex-col gap-1 p-4">
        <span className="font-semibold leading-snug">{offer.title}</span>
        {(offer.description || offer.summary) && (
          <span className="line-clamp-2 text-sm text-muted-foreground">{offer.description || offer.summary}</span>
        )}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs text-muted-foreground">
          <CalendarDays className="size-3.5" aria-hidden="true" />
          {formatDay(offer.start_date)} – {formatDay(offer.end_date)} · {endsLabel(offer.end_date)}
        </span>
      </span>
    </button>
  );
}

function ReelPlayer({ reel, onClose }: { reel: Reel | null; onClose: () => void }) {
  const [failedId, setFailedId] = useState<number | null>(null);
  return (
    <Dialog open={reel !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogTitle>{reel?.caption ?? "Reel"}</DialogTitle>
        <DialogDescription>{reel?.offer ? `${reel.offer.headline} · ${endsLabel(reel.offer.end_date)}` : reel?.shop_name}</DialogDescription>
        {reel &&
          (failedId === reel.id ? (
            <p className="grid aspect-[9/14] place-items-center rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">
              Video not available yet.
            </p>
          ) : (
            <video
              key={reel.id}
              src={reel.video_url}
              poster={safeImage(reel.thumbnail_url) ?? undefined}
              controls
              autoPlay
              playsInline
              onError={() => setFailedId(reel.id)}
              className="aspect-[9/14] w-full rounded-xl bg-black object-contain"
            />
          ))}
      </DialogContent>
    </Dialog>
  );
}

export function ShopProfilePage() {
  const { id } = useParams<{ id: string }>();
  const here = useMemo(() => (typeof window === "undefined" ? null : lastLocation()), []);
  const q = here ? `?latitude=${here.latitude}&longitude=${here.longitude}` : "";
  const profile = useApi<ShopProfile>(`/customer/shops/${id}${q}`);
  const offers = useApi<Offer[]>(`/customer/shops/${id}/offers`);
  const reels = useApi<Reel[]>(`/customer/shops/${id}/reels`);
  const [openOffer, setOpenOffer] = useState<number | null>(null);
  const [openReel, setOpenReel] = useState<Reel | null>(null);
  const [saving, setSaving] = useState(false);

  if (profile.error) {
    return profile.error.status === 404 ? (
      <EmptyState
        icon={Store}
        title="Shop not found"
        description="This shop may have closed or the link is wrong."
        action={<Button render={<Link href="/customer/nearby" />} nativeButton={false}>Back to Nearby</Button>}
      />
    ) : (
      <ErrorState message={profile.error.message} onRetry={profile.reload} />
    );
  }
  const shop = profile.data;
  if (!shop) return <Skeleton className="h-96 rounded-2xl" />;

  const cover = safeImage(shop.cover_url);
  const distance = formatDistance(shop.distance_m);

  async function toggleSave() {
    if (!shop) return;
    setSaving(true);
    try {
      const res = shop.is_saved
        ? await api<{ saved: boolean }>(`/customer/shops/${shop.id}/save`, { method: "DELETE" })
        : await post<{ saved: boolean }>(`/customer/shops/${shop.id}/save`);
      profile.setData((p) => (p ? { ...p, is_saved: res.saved } : p));
      toast.success(res.saved ? "Shop saved" : "Removed from saved");
    } catch {
      toast.error("Couldn't update. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Button variant="ghost" size="sm" className="mb-3" render={<Link href="/customer/nearby" />} nativeButton={false}>
          <ArrowLeft aria-hidden="true" /> Nearby
        </Button>
        <div className="relative h-40 overflow-hidden rounded-2xl bg-gradient-to-br from-[#2d1287] via-[#431cc9] to-[#ef1c74] sm:h-56">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="size-full object-cover" />
          )}
        </div>
        <div className="mt-3 flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:px-4">
          <ShopLogo name={shop.name} logoUrl={shop.logo_url} icon={shop.category?.icon} className="relative -mt-14 size-20 border-4 border-background shadow-md sm:-mt-16" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{shop.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {shop.category && <Badge variant="secondary">{shop.category.name}</Badge>}
              {distance && (
                <span className="inline-flex items-center gap-1 font-semibold text-map">
                  <Navigation className="size-3.5" aria-hidden="true" /> {distance} away
                </span>
              )}
              <span>{shop.active_offer_count} active {shop.active_offer_count === 1 ? "offer" : "offers"}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {shop.directions_url && (
              <Button size="lg" className="bg-map text-map-foreground hover:bg-map/90" render={<a href={shop.directions_url} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>
                <Navigation aria-hidden="true" /> Open in Google Maps
              </Button>
            )}
            <Button size="lg" variant={shop.is_saved ? "secondary" : "outline"} onClick={toggleSave} disabled={saving} aria-pressed={shop.is_saved}>
              <Heart className={shop.is_saved ? "fill-current text-rose-600" : ""} aria-hidden="true" />
              {shop.is_saved ? "Saved" : "Save shop"}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <p className="leading-relaxed text-muted-foreground">{shop.description || "This shop hasn't added a description yet."}</p>
        <dl className="grid gap-3 rounded-2xl border bg-card p-4 text-sm">
          <div className="flex gap-2"><MapPin className="size-4 shrink-0 text-brand" aria-hidden="true" /><div><dt className="sr-only">Address</dt><dd>{shop.address}</dd></div></div>
          {shop.opening_hours && <div className="flex gap-2"><Clock className="size-4 shrink-0 text-brand" aria-hidden="true" /><div><dt className="sr-only">Opening hours</dt><dd>{shop.opening_hours}</dd></div></div>}
          {shop.phone && <div className="flex gap-2"><Phone className="size-4 shrink-0 text-brand" aria-hidden="true" /><div><dt className="sr-only">Phone</dt><dd><a className="font-semibold text-primary hover:underline" href={`tel:${shop.phone}`}>{shop.phone}</a></dd></div></div>}
          {shop.instagram_handle && <div className="flex gap-2"><AtSign className="size-4 shrink-0 text-brand" aria-hidden="true" /><div><dt className="sr-only">Instagram</dt><dd><a className="font-semibold text-primary hover:underline" href={`https://instagram.com/${encodeURIComponent(shop.instagram_handle)}`} target="_blank" rel="noopener noreferrer">@{shop.instagram_handle}</a></dd></div></div>}
        </dl>
      </div>

      <CatalogList shopId={shop.id} kind={shop.category?.kind ?? "product"} />

      <section>
        <SectionTitle title="Active offers" />
        {offers.error ? (
          <ErrorState message={offers.error.message} onRetry={offers.reload} />
        ) : !offers.data ? (
          <Skeleton className="h-56 rounded-2xl" />
        ) : offers.data.length === 0 ? (
          <EmptyState icon={TicketPercent} title="No live offers right now" description="Save the shop to find it again when new offers start." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {offers.data.map((o) => (
              <li key={o.id}><ShopOfferCard offer={o} onOpen={() => setOpenOffer(o.id)} /></li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle title="Reels" />
        {reels.error ? (
          <ErrorState message={reels.error.message} onRetry={reels.reload} />
        ) : !reels.data ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : reels.data.length === 0 ? (
          <EmptyState icon={Clapperboard} title="No reels yet" description="This shop hasn't posted any reels." />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {reels.data.map((r, i) => (
              <li key={r.id}>
                <button type="button" className="block w-full rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={() => setOpenReel(r)} aria-label={`Play reel: ${r.caption ?? "reel"}`}>
                  <ReelCard reel={r} index={i} showShop={false} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <OfferDetailSheet offerId={openOffer} onClose={() => setOpenOffer(null)} />
      <ReelPlayer reel={openReel} onClose={() => setOpenReel(null)} />
    </div>
  );
}
