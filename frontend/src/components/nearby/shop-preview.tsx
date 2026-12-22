"use client";

import { ArrowRight, Clock, MapPin, Navigation, TicketPercent, X } from "lucide-react";
import Link from "next/link";
import { CategoryIcon, endsLabel } from "@/components/dashboard-bits";
import { Rating } from "@/components/shops/rating";
import { Button } from "@/components/ui/button";
import { catalogLine, formatDistance, safeImage } from "@/lib/geo";
import type { NearbyShop } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ShopLogo({
  name,
  logoUrl,
  icon,
  className,
}: {
  name: string;
  logoUrl: string | null | undefined;
  icon: string | undefined;
  className?: string;
}) {
  const src = safeImage(logoUrl);
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-secondary text-secondary-foreground",
        className,
      )}
    >
      {src ? (
        // Shop logos are external links set by the merchant; next/image would need every host configured.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`${name} logo`} className="size-full object-cover" loading="lazy" />
      ) : (
        <CategoryIcon name={icon ?? "store"} className="size-1/2" />
      )}
    </span>
  );
}

/** For a shop without a live offer: what it sells, with a few product photos when it has them. */
function ShopCatalogPeek({ shop }: { shop: NearbyShop }) {
  const line = catalogLine(shop);
  const photos = shop.item_photos.flatMap((p) => {
    const src = safeImage(p.image_url);
    return src ? [{ ...p, src }] : [];
  });
  return (
    <div className="mt-3 rounded-xl bg-muted p-3">
      <p className={cn("text-sm", line ? "font-semibold" : "text-muted-foreground")}>{line ?? "No products listed yet"}</p>
      {photos.length > 0 && (
        <ul className="mt-2 flex gap-2">
          {photos.map((p) => (
            <li key={p.id} className="size-18 overflow-hidden rounded-lg bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.src}
                alt={p.name}
                loading="lazy"
                className="size-full object-cover"
                onError={(e) => e.currentTarget.parentElement?.setAttribute("hidden", "")}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The card shown when a pin (or a list row) is picked. */
export function ShopPreview({ shop, onClose }: { shop: NearbyShop; onClose: () => void }) {
  const distance = formatDistance(shop.distance_m);
  const best = shop.best_offer;
  const titleId = `shop-preview-${shop.id}`;

  return (
    <section
      aria-labelledby={titleId}
      className="pointer-events-auto relative rounded-2xl border bg-card p-4 text-card-foreground shadow-xl animate-in fade-in-0 slide-in-from-bottom-4 duration-200"
    >
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onClose}
        className="absolute right-2 top-2"
        aria-label="Close shop preview"
      >
        <X aria-hidden="true" />
      </Button>

      <div className="flex gap-3 pr-8">
        <ShopLogo name={shop.name} logoUrl={shop.logo_url} icon={shop.category?.icon} className="size-14" />
        <div className="min-w-0">
          <h2 id={titleId} className="truncate text-base font-bold leading-tight">
            {shop.name}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {shop.category && <span>{shop.category.name}</span>}
            <Rating value={shop.rating} count={shop.rating_count} />
            {distance && (
              <span className="inline-flex items-center gap-1 font-semibold text-map">
                <Navigation className="size-3.5" aria-hidden="true" />
                {distance} away
              </span>
            )}
          </p>
          <p className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
            <MapPin className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span className="line-clamp-2">{shop.address}</span>
          </p>
        </div>
      </div>

      {best ? (
        <div className="mt-3 rounded-xl border border-pink-200 bg-pink-50 p-3 dark:border-pink-500/25 dark:bg-pink-500/10">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-pink-800 dark:text-pink-200">
              <TicketPercent className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />
              {shop.active_offer_count} active {shop.active_offer_count === 1 ? "offer" : "offers"}
              {shop.active_offer_count > 1 && " · best one"}
            </p>
            {best.discount_percent !== null && (
              <span className="rounded-md bg-primary px-2 py-0.5 text-sm font-extrabold text-primary-foreground">
                {best.discount_percent}% OFF
              </span>
            )}
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug">{best.title}</p>
          {best.discount_percent === null && (
            <p className="mt-0.5 text-xs font-bold text-pink-700 dark:text-pink-300">{best.headline}</p>
          )}
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            {endsLabel(best.end_date)}
          </p>
        </div>
      ) : (
        <ShopCatalogPeek shop={shop} />
      )}

      <Button
        size="lg"
        className="mt-3 w-full"
        render={<Link href={`/customer/shops/${shop.id}`} />}
        nativeButton={false}
      >
        View shop profile <ArrowRight aria-hidden="true" />
      </Button>
    </section>
  );
}
