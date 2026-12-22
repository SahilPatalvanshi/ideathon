"use client";

import Link from "next/link";
import { Clapperboard, ImageOff, Navigation, Package, Store, TicketPercent } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/dashboard-bits";
import { ShopLogo } from "@/components/nearby/shop-preview";
import { OfferCard, ReelCard } from "@/components/offer-reel-cards";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { ApiError, del } from "@/lib/api";
import { safeImage } from "@/lib/geo";
import type { SavedLists as Lists, SavedShopRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SavedIcon } from "@/components/saved-icon";

type Tab = "shops" | "items" | "reels" | "offers";

const TABS: { key: Tab; label: string; icon: typeof Store; empty: string }[] = [
  { key: "shops", label: "Shops", icon: Store, empty: "Tap Save on a shop page to keep it here." },
  { key: "items", label: "Products", icon: Package, empty: "Tap the heart on any product or service to keep it here." },
  { key: "reels", label: "Reels", icon: Clapperboard, empty: "Tap Save on a reel to watch it again later." },
  { key: "offers", label: "Offers", icon: TicketPercent, empty: "Save offers you don't want to miss." },
];

/** Google Maps directions to the shop: its own link, or one built from its pin (free, no key). */
export function OpenInMaps({ shop, compact = false }: { shop: SavedShopRef; compact?: boolean }) {
  const url =
    shop.directions_url ??
    (shop.latitude !== null && shop.longitude !== null
      ? `https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`
      : null);
  if (!url) return null;
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-9 border-map/30 text-map hover:bg-map/10 hover:text-map"
      render={<a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${shop.name} in Google Maps`} />}
      nativeButton={false}
    >
      <Navigation aria-hidden="true" /> {compact ? "Maps" : "Open in maps"}
    </Button>
  );
}

function UnsaveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button variant="ghost" size="icon" className="size-9 shrink-0 rounded-full text-hot hover:text-hot" onClick={onClick} aria-label={label}>
      <SavedIcon className="size-4.5 fill-current" aria-hidden="true" />
    </Button>
  );
}

/**
 * The customer's saved shops, products, reels and offers (spec 011 US2).
 * `compact` is the map's side panel (no offers tab, smaller cards); otherwise the full Saved page.
 */
export function SavedLists({ compact = false, onShowShop }: { compact?: boolean; onShowShop?: (id: number) => void }) {
  const { data, error, loading, reload } = useApi<Lists>("/customer/saved");
  const [tab, setTab] = useState<Tab>("shops");
  const [gone, setGone] = useState<Set<string>>(new Set());
  const tabs = compact ? TABS.filter((t) => t.key !== "offers") : TABS;

  async function unsave(kind: "shops" | "items" | "reels" | "offers", id: number) {
    const key = `${kind}:${id}`;
    setGone((g) => new Set(g).add(key));
    const path = { shops: `/customer/shops/${id}/save`, items: `/customer/items/${id}/save`, reels: `/customer/reels/${id}/save`, offers: `/customer/offers/${id}/save` }[kind];
    try {
      await del(path);
      toast.success("Removed from Saved");
    } catch (err) {
      setGone((g) => {
        const next = new Set(g);
        next.delete(key);
        return next;
      });
      toast.error(err instanceof ApiError ? err.message : "Couldn't update Saved");
    }
  }

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (!data) {
    return (
      <div className="grid gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    );
  }

  const shops = data.shops.filter((s) => !gone.has(`shops:${s.id}`));
  const items = data.items.filter((i) => !gone.has(`items:${i.id}`));
  const reels = data.reels.filter((r) => !gone.has(`reels:${r.id}`));
  const offers = data.offers.filter((o) => !gone.has(`offers:${o.id}`));
  const counts: Record<Tab, number> = { shops: shops.length, items: items.length, reels: reels.length, offers: offers.length };
  const current = tabs.find((t) => t.key === tab) ?? tabs[0]!;

  return (
    <div className={cn("flex min-h-0 flex-col gap-3", loading && "opacity-70")}>
      <div role="tablist" aria-label="Saved" className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        {tabs.map((t) => {
          const Icon = t.icon;
          const on = t.key === current.key;
          return (
            <button
              key={t.key}
              role="tab"
              type="button"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className={cn(
                "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
                compact && "gap-1 px-2",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {t.label}
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-white/20" : "bg-muted")}>{counts[t.key]}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={current.label} className="min-h-0 overflow-y-auto overflow-x-hidden">
        {counts[current.key] === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-5 py-8 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-hot-soft text-hot">
              <SavedIcon className="size-5" aria-hidden="true" />
            </span>
            <p className="font-semibold">No saved {current.label.toLowerCase()} yet</p>
            <p className="max-w-xs text-sm text-muted-foreground">{current.empty}</p>
          </div>
        ) : current.key === "shops" ? (
          <ul className={cn("grid grid-cols-1 gap-2", !compact && "md:grid-cols-2")}>
            {shops.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                <ShopLogo name={s.name} logoUrl={s.logo_url} icon={s.category?.icon} className="size-11" />
                <div className="min-w-0 flex-1">
                  {onShowShop ? (
                    <button type="button" onClick={() => onShowShop(s.id)} className="block max-w-full truncate text-left font-semibold hover:underline">
                      {s.name}
                    </button>
                  ) : (
                    <Link href={`/customer/shops/${s.id}`} className="block truncate font-semibold hover:underline">
                      {s.name}
                    </Link>
                  )}
                  <p className="truncate text-xs text-muted-foreground">
                    {[s.category?.name, s.area].filter(Boolean).join(" · ")}
                    {s.live_offers > 0 && <span className="font-semibold text-hot"> · {s.live_offers} live {s.live_offers === 1 ? "offer" : "offers"}</span>}
                  </p>
                  <div className="mt-2">
                    <OpenInMaps shop={s} compact={compact} />
                  </div>
                </div>
                <UnsaveButton onClick={() => unsave("shops", s.id)} label={`Remove ${s.name} from Saved`} />
              </li>
            ))}
          </ul>
        ) : current.key === "items" ? (
          <ul className={cn("grid grid-cols-1 gap-2", !compact && "md:grid-cols-2")}>
            {items.map((i) => {
              const img = safeImage(i.image_url);
              return (
                <li key={i.id} className="flex gap-3 rounded-xl border bg-card p-3">
                  <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-gradient-to-br from-secondary to-hot-soft text-muted-foreground">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" className="size-full object-cover" loading="lazy" />
                    ) : (
                      <ImageOff className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/customer/items/${i.id}`} className="block truncate font-semibold hover:underline">{i.name}</Link>
                    <p className="font-heading font-bold text-primary">{i.price_label}</p>
                    <Link href={`/customer/shops/${i.shop.id}`} className="block truncate text-xs text-muted-foreground hover:underline">
                      {[i.shop.name, i.shop.area].filter(Boolean).join(" · ")}
                    </Link>
                    <div className="mt-2">
                      <OpenInMaps shop={i.shop} compact={compact} />
                    </div>
                  </div>
                  <UnsaveButton onClick={() => unsave("items", i.id)} label={`Remove ${i.name} from Saved`} />
                </li>
              );
            })}
          </ul>
        ) : current.key === "reels" ? (
          <ul className={cn("grid grid-cols-2 gap-2", !compact && "sm:grid-cols-3 lg:grid-cols-4")}>
            {reels.map((r, n) => (
              <li key={r.id} className="relative">
                <Link href={`/customer/reels?reel=${r.id}`} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" aria-label={`Watch reel: ${r.caption ?? "reel"}`}>
                  <ReelCard reel={r} index={n} />
                </Link>
                <span className="absolute right-1.5 top-1.5">
                  <Button
                    variant="secondary"
                    size="icon"
                    className="size-8 rounded-full bg-white/90 text-hot shadow hover:bg-white"
                    onClick={() => unsave("reels", r.id)}
                    aria-label="Remove reel from Saved"
                  >
                    <SavedIcon className="size-4 fill-current" aria-hidden="true" />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {offers.map((o) => (
              <li key={o.id}>
                <OfferCard
                  offer={o}
                  actions={
                    <Button variant="ghost" size="sm" className="text-hot" onClick={() => unsave("offers", o.id)}>
                      <SavedIcon className="fill-current" aria-hidden="true" /> Saved
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
