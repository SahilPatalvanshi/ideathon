"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Clock, MapPin, Navigation, Package, Pencil, Phone, Store } from "lucide-react";
import type { ReactNode } from "react";
import { CategoryIcon } from "@/components/dashboard-bits";
import { MyShopReviews } from "@/components/shops/shop-reviews";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { safeImage } from "@/lib/geo";
import type { MyShop } from "@/lib/types";

const LocationMap = dynamic(() => import("@/components/merchant/location-map"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
        <dd className="mt-0.5 break-words font-medium">{children}</dd>
      </div>
    </div>
  );
}

const missing = <span className="font-normal text-muted-foreground">Not added yet</span>;

/** My shop, read-only (spec 009 US8): what customers see, with an Edit button. */
export function ShopDetails({ shop, onEdit }: { shop: MyShop; onEdit: () => void }) {
  const point = shop.latitude != null && shop.longitude != null ? { latitude: shop.latitude, longitude: shop.longitude } : null;
  const mapsUrl =
    shop.google_maps_url ??
    (point ? `https://www.google.com/maps/search/?api=1&query=${point.latitude},${point.longitude}` : null);
  const logo = safeImage(shop.logo_url);
  const cover = safeImage(shop.cover_url);

  return (
    <div className="grid gap-6">
      <section className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="bg-band relative px-5 pb-6 pt-8 sm:px-8">
          {cover ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover} alt="" className="absolute inset-0 size-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/10" aria-hidden="true" />
            </>
          ) : (
            <div className="absolute inset-0 bg-dot-grid text-white/[0.07]" aria-hidden="true" />
          )}
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end">
            <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-3xl bg-white text-offer-ink shadow-lg">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt={`${shop.name} photo`} className="size-full object-cover" />
              ) : shop.category ? (
                <CategoryIcon name={shop.category.icon} className="size-9" />
              ) : (
                <Store className="size-9" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1 text-white">
              <p className="text-sm font-semibold text-band-accent">{shop.category?.name ?? "Shop"}</p>
              <h2 className="mt-1 break-words font-heading text-3xl font-extrabold tracking-tight">{shop.name}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-white/85">
                <MapPin className="size-4 shrink-0" aria-hidden="true" /> {shop.area ?? "Area not set"}
              </p>
            </div>
            <Button size="lg" onClick={onEdit} className="w-full rounded-full bg-white text-cover-from hover:bg-white/90 sm:w-auto">
              <Pencil aria-hidden="true" /> Edit shop
            </Button>
          </div>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-8">
          <div className="rounded-2xl bg-muted/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Catalog</p>
            <p className="mt-1 font-heading text-2xl font-extrabold">{shop.item_count}</p>
            <Link href="/merchant/catalog" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
              Manage items
            </Link>
          </div>
          <div className="rounded-2xl bg-muted/70 p-4 sm:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">About</p>
            <p className="mt-1 whitespace-pre-line">{shop.description || missing}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="contact-title" className="rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
          <h2 id="contact-title" className="text-lg font-bold">Contact and timings</h2>
          <dl className="mt-2 divide-y">
            <Row icon={<Clock className="size-5" />} label="Opening hours">{shop.opening_hours || missing}</Row>
            <Row icon={<Phone className="size-5" />} label="Phone">
              {shop.phone ? <a href={`tel:${shop.phone}`} className="text-primary underline-offset-4 hover:underline">{shop.phone}</a> : missing}
            </Row>
            <Row icon={<Package className="size-5" />} label="Sells">{shop.category?.name ?? missing}</Row>
          </dl>
        </section>

        <section aria-labelledby="location-title" className="flex flex-col overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div className="p-5 sm:p-6">
            <h2 id="location-title" className="text-lg font-bold">Location</h2>
            <p className="mt-2 break-words">{shop.address}</p>
            {shop.area && <p className="text-sm text-muted-foreground">{shop.area}</p>}
          </div>
          <div className="relative h-56 border-y sm:h-64">
            {point ? (
              <LocationMap point={point} readOnly />
            ) : (
              <p className="grid h-full place-items-center p-6 text-center text-sm text-muted-foreground">No map pin yet. Edit the shop to add one.</p>
            )}
          </div>
          {mapsUrl && (
            <div className="p-4">
              <Button variant="outline" className="w-full rounded-full" render={<a href={mapsUrl} target="_blank" rel="noreferrer" />} nativeButton={false}>
                <Navigation aria-hidden="true" /> Open in Google Maps
              </Button>
            </div>
          )}
        </section>
      </div>

      <MyShopReviews />
    </div>
  );
}
