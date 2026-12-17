"use client";

import { Clapperboard, Clock, Eye, Heart, MapPin, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { daysLeft, endsLabel } from "@/components/dashboard-bits";
import type { Offer, Reel } from "@/lib/types";
import { cn } from "@/lib/utils";

const REEL_GRADIENTS = [
  "from-orange-500 via-rose-500 to-fuchsia-600",
  "from-blue-600 via-indigo-500 to-violet-600",
  "from-amber-500 via-orange-500 to-red-500",
  "from-emerald-500 via-teal-500 to-cyan-600",
  "from-pink-500 via-rose-500 to-orange-400",
];

export function OfferCard({ offer, showShop = true }: { offer: Offer; showShop?: boolean }) {
  const urgent = offer.is_active && daysLeft(offer.end_date) <= 3;
  return (
    <Card className={cn("relative gap-0 overflow-hidden p-0", !offer.is_active && "opacity-70")}>
      <div className="flex items-stretch">
        <div
          className={cn(
            "flex w-24 shrink-0 flex-col items-center justify-center border-r border-dashed py-5",
            offer.is_active ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <span className="text-3xl font-extrabold leading-none tabular-nums">{offer.discount_percent}%</span>
          <span className="mt-1 text-xs font-bold uppercase tracking-wider">off</span>
        </div>
        <div className="min-w-0 flex-1 p-4">
          <p className="line-clamp-2 font-semibold leading-snug">{offer.title}</p>
          {showShop && offer.shop_name && (
            <p className="mt-1.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
              <Store className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{offer.shop_name}</span>
              {offer.shop_area && (
                <>
                  <span aria-hidden="true">·</span>
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{offer.shop_area}</span>
                </>
              )}
            </p>
          )}
          <p
            className={cn(
              "mt-2 inline-flex items-center gap-1.5 text-xs font-medium",
              !offer.is_active ? "text-muted-foreground" : urgent ? "text-warning" : "text-success",
            )}
          >
            <Clock className="size-3.5" aria-hidden="true" />
            {endsLabel(offer.end_date)}
          </p>
        </div>
      </div>
      {!offer.is_active && (
        <Badge variant="outline" className="absolute right-3 top-3">
          Expired
        </Badge>
      )}
    </Card>
  );
}

export function ReelCard({ reel, index = 0, showShop = true }: { reel: Reel; index?: number; showShop?: boolean }) {
  return (
    <article className="group relative aspect-[9/14] overflow-hidden rounded-2xl text-white shadow-sm">
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-br transition-transform duration-300 group-hover:scale-105",
          REEL_GRADIENTS[index % REEL_GRADIENTS.length],
        )}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-dot-grid text-white/10" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden="true" />
      <Clapperboard className="absolute left-1/2 top-[38%] size-10 -translate-x-1/2 -translate-y-1/2 opacity-80" aria-hidden="true" />

      {reel.offer?.is_active && (
        <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-orange-700 shadow">
          {reel.offer.discount_percent}% OFF
        </span>
      )}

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
        </div>
      </div>
    </article>
  );
}
