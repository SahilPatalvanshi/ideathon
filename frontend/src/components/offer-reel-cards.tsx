"use client";

import { ChevronDown, Clapperboard, Clock, Copy, Eye, Heart, MapPin, MessageCircle, Play, Store, Users } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { daysLeft, endsLabel, formatDay } from "@/components/dashboard-bits";
import { OfferTypeIcon } from "@/components/offers/offer-type-icon";
import { SaveItemButton } from "@/components/saved/save-item-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDistance, safeImage } from "@/lib/geo";
import type { Offer, OfferStatus, Reel } from "@/lib/types";
import { cn } from "@/lib/utils";

const REEL_GRADIENTS = [
  "from-cover-via via-[#7c3aed] to-cover-to",
  "from-blue-600 via-indigo-500 to-violet-600",
  "from-cover-from via-[#7c4ae8] to-[#b79cff]",
  "from-emerald-500 via-teal-500 to-cyan-600",
  "from-cover-to via-[#c026d3] to-cover-via",
];

const inr = new Intl.NumberFormat("en-IN");

function CouponCode({ code }: { code: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied ${code}`);
    } catch {
      toast.error("Couldn't copy. Long-press the code to copy it.");
    }
  }
  return (
    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-dashed border-primary/40 bg-accent px-3 py-1.5">
      <span className="text-xs text-muted-foreground">
        Code <span className="ml-1 select-all font-mono text-sm font-bold tracking-wider text-foreground">{code}</span>
      </span>
      <Button variant="ghost" size="sm" onClick={copy} aria-label={`Copy coupon code ${code}`}>
        <Copy aria-hidden="true" /> Copy
      </Button>
    </div>
  );
}

const STATUS_BADGE: Record<Exclude<OfferStatus, "live">, { label: string; className: string }> = {
  scheduled: { label: "Scheduled", className: "border-map/30 text-map" },
  ended: { label: "Ended", className: "" },
};

export function OfferCard({
  offer,
  showShop = true,
  actions,
  onOpen,
}: {
  offer: Offer;
  showShop?: boolean;
  actions?: ReactNode;
  /** Makes the whole card tappable (customers open the offer details). */
  onOpen?: () => void;
}) {
  const live = offer.status === "live";
  const urgent = live && daysLeft(offer.end_date) <= 3;
  const price = typeof offer.details.price === "number" ? offer.details.price : null;
  const usual = typeof offer.details.usual_price === "number" ? offer.details.usual_price : null;
  const coupon = typeof offer.details.coupon_code === "string" ? offer.details.coupon_code : null;
  const showSummary = offer.summary && offer.summary.toLowerCase() !== offer.title.toLowerCase();

  return (
    <Card
      className={cn(
        "relative h-full gap-0 p-4",
        offer.status === "ended" && "opacity-70",
        onOpen && "transition-colors hover:border-primary/40 hover:bg-accent/40",
      )}
    >
      {onOpen && (
        // Covers the card; buttons inside the card sit above it (relative z-10).
        <button
          type="button"
          onClick={onOpen}
          className="absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          aria-label={`Open offer: ${offer.headline}, ${offer.title}${offer.shop_name ? ` at ${offer.shop_name}` : ""}`}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "inline-flex max-w-full items-center rounded-lg px-2.5 py-1 text-sm font-extrabold tracking-tight",
            live ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <span className="truncate">{offer.headline}</span>
        </span>
        {offer.status !== "live" && (
          <Badge variant="outline" className={cn("shrink-0", STATUS_BADGE[offer.status].className)}>
            {STATUS_BADGE[offer.status].label}
          </Badge>
        )}
        {typeof offer.is_saved === "boolean" && (
          <SaveItemButton
            path={`/customer/offers/${offer.id}/save`}
            name={offer.title}
            initial={offer.is_saved}
            className="relative z-10 -mr-2 -mt-2"
          />
        )}
      </div>

      <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <OfferTypeIcon name={offer.type_icon} className="size-3.5 text-brand" />
        {offer.type_name}
      </p>
      <p className="mt-1 line-clamp-2 font-semibold leading-snug">{offer.title}</p>
      {showSummary && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{offer.summary}</p>}
      {price !== null && usual !== null && (
        <p className="mt-1 text-sm">
          <span className="font-bold">₹{inr.format(price)}</span>{" "}
          <span className="text-muted-foreground line-through">₹{inr.format(usual)}</span>
          <span className="sr-only"> (usual price)</span>
        </p>
      )}

      {showShop && offer.shop_name && (
        <p className="mt-2 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
          <Store className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{offer.shop_name}</span>
          {offer.shop_area && (
            <>
              <span aria-hidden="true">·</span>
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{offer.shop_area}</span>
            </>
          )}
          {typeof offer.distance_m === "number" && (
            <span className="shrink-0 font-medium text-map">· {formatDistance(offer.distance_m)}</span>
          )}
        </p>
      )}

      {coupon && live && (
        <div className="relative z-10">
          <CouponCode code={coupon} />
        </div>
      )}

      {typeof offer.views === "number" && (
        <p className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Eye className="size-3.5" aria-hidden="true" />
            <span className="font-semibold text-foreground tabular-nums">{inr.format(offer.views)}</span>{" "}
            {offer.views === 1 ? "view" : "views"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" aria-hidden="true" />
            <span className="font-semibold text-foreground tabular-nums">{inr.format(offer.viewers ?? 0)}</span>{" "}
            {offer.viewers === 1 ? "person" : "people"}
          </span>
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-3">
        <p
          className={cn(
            "inline-flex items-center gap-1.5 text-xs font-medium",
            offer.status === "scheduled"
              ? "text-map"
              : !live
                ? "text-muted-foreground"
                : urgent
                  ? "text-warning"
                  : "text-success",
          )}
        >
          <Clock className="size-3.5" aria-hidden="true" />
          {offer.status === "scheduled" ? `Starts ${formatDay(offer.start_date)}` : endsLabel(offer.end_date)}
        </p>
        {actions && <div className="relative z-10">{actions}</div>}
      </div>

      {offer.terms && (
        <details className="group relative z-10 mt-2 w-fit text-sm">
          <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
            Conditions
          </summary>
          <p className="mt-1 whitespace-pre-line text-muted-foreground">{offer.terms}</p>
        </details>
      )}
    </Card>
  );
}

const REEL_STATUS_BADGE: Record<Exclude<Reel["status"], "live">, { label: string; className: string }> = {
  processing: { label: "Processing…", className: "bg-amber-400 text-amber-950" },
  failed: { label: "Failed", className: "bg-destructive text-white" },
  hidden: { label: "Hidden by admin", className: "bg-zinc-900 text-white" },
};

export function ReelCard({ reel, index = 0, showShop = true }: { reel: Reel; index?: number; showShop?: boolean }) {
  const cover = safeImage(reel.thumbnail_url);
  const badge = reel.status !== "live" ? REEL_STATUS_BADGE[reel.status] : null;
  return (
    <article className="group relative aspect-[9/14] overflow-hidden rounded-2xl bg-zinc-900 text-white shadow-sm">
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- streamed by our own API with the session cookie
        <img
          src={cover}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <>
          <div
            className={cn(
              "absolute inset-0 bg-gradient-to-br transition-transform duration-300 group-hover:scale-105",
              REEL_GRADIENTS[index % REEL_GRADIENTS.length],
            )}
            aria-hidden="true"
          />
          <div className="absolute inset-0 bg-dot-grid text-white/10" aria-hidden="true" />
          <Clapperboard className="absolute left-1/2 top-[38%] size-10 -translate-x-1/2 -translate-y-1/2 opacity-80" aria-hidden="true" />
        </>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" aria-hidden="true" />
      {cover && reel.status === "live" && (
        <Play className="absolute left-1/2 top-[42%] size-10 -translate-x-1/2 -translate-y-1/2 fill-white/90 text-white/90 drop-shadow" aria-hidden="true" />
      )}

      {badge ? (
        <span className={cn("absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold shadow", badge.className)}>
          {badge.label}
        </span>
      ) : reel.offer?.status === "live" ? (
        <span className="absolute left-3 right-3 top-3 w-fit max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white px-2.5 py-1 text-xs font-bold text-offer-ink shadow">
          {reel.offer.headline}
        </span>
      ) : null}

      <div className="absolute inset-x-0 bottom-0 p-3">
        {showShop && reel.shop_name && <p className="truncate text-xs font-semibold text-white/85">{reel.shop_name}</p>}
        <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">{reel.caption}</p>
        <div className="mt-2 flex items-center gap-3 text-xs text-white/85">
          <span className="inline-flex items-center gap-1">
            <Eye className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Views:</span>
            {reel.views.toLocaleString("en-IN")}
          </span>
          <span className="inline-flex items-center gap-1">
            <Heart className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Likes:</span>
            {reel.likes.toLocaleString("en-IN")}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Comments:</span>
            {reel.comments.toLocaleString("en-IN")}
          </span>
        </div>
      </div>
    </article>
  );
}
