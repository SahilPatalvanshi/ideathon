"use client";

import { Eye, MapPin, Users } from "lucide-react";
import { initials } from "@/components/app-shell";
import { EmptyState, ErrorState } from "@/components/dashboard-bits";
import { AreaBars } from "@/components/shopkeeper/offer-audience";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { Offer, ShopViewer, ViewerPage } from "@/lib/types";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Who opened one of the shopkeeper's offers: name and area only (no contact details). */
export function ViewersDialog({ offer, onClose }: { offer: Offer | null; onClose: () => void }) {
  const { data, error } = useApi<ViewerPage<ShopViewer>>(offer ? `/shopkeeper/offers/${offer.id}/viewers` : null);

  return (
    <Dialog open={offer !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Who viewed this offer</DialogTitle>
          <DialogDescription>
            {offer?.headline} · {offer?.title}
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <ErrorState message={error.message} />
        ) : !data ? (
          <div className="grid gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Eye className="size-3.5" aria-hidden="true" /> Total views
                </p>
                <p className="text-2xl font-bold tabular-nums">{data.views}</p>
              </div>
              <div className="rounded-xl bg-muted p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="size-3.5" aria-hidden="true" /> People
                </p>
                <p className="text-2xl font-bold tabular-nums">{data.viewers}</p>
              </div>
            </div>
            {data.by_area && data.by_area.length > 0 && (
              <div className="rounded-xl border p-3">
                <p className="mb-2 text-sm font-semibold">Viewed from</p>
                <AreaBars areas={data.by_area} total={data.views} />
              </div>
            )}
            {data.items.length === 0 ? (
              <EmptyState icon={Eye} title="No views yet" description="When customers open this offer, they'll appear here." />
            ) : (
              <ul className="divide-y">
                {data.items.map((v, i) => (
                  <li key={`${v.full_name}-${i}`} className="flex items-center gap-3 py-2.5">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
                        {initials(v.full_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{v.full_name}</p>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="size-3" aria-hidden="true" /> {v.area ?? "Area not given"}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-semibold tabular-nums">
                        {v.views} {v.views === 1 ? "view" : "views"}
                      </p>
                      <p className="text-muted-foreground">{when.format(new Date(v.last_viewed))}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              For privacy, shops see only customers&apos; names and areas.
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
