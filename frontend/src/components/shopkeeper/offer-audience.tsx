"use client";

import { Eye, MapPin, ShieldCheck, Users } from "lucide-react";
import { initials } from "@/components/app-shell";
import { EmptyState, SectionTitle } from "@/components/dashboard-bits";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { AreaCount, ShopAudience } from "@/lib/types";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Bars for "which area did the views come from". Also used in the per-offer viewers dialog. */
export function AreaBars({ areas, total }: { areas: AreaCount[]; total: number }) {
  return (
    <ul className="grid gap-3">
      {areas.map((a) => {
        const share = total ? Math.round((a.views / total) * 100) : 0;
        return (
          <li key={a.area}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-1.5 font-medium">
                <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
                <span className="truncate">{a.area}</span>
              </span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                <b className="text-foreground">{a.views}</b> views · {a.viewers} {a.viewers === 1 ? "person" : "people"}
              </span>
            </div>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={`${a.area}: ${share}% of views`}
            >
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(share, 2)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Shopkeeper Insights: who viewed the shop's offers, by name and area (never email or phone). */
export function OfferAudience() {
  const { data, error } = useApi<ShopAudience>("/shopkeeper/offer-viewers");

  return (
    <section>
      <SectionTitle
        title="Who viewed your offers"
        action={
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" aria-hidden="true" /> Names and areas only
          </span>
        }
      />
      {error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : !data ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : data.views === 0 ? (
        <EmptyState
          icon={Eye}
          title="No one has opened your offers yet"
          description="When customers tap your offers, you'll see their names and areas here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Card className="gap-4 p-5">
            <div>
              <p className="font-semibold">Views by area</p>
              <p className="text-sm text-muted-foreground">Where the customers who opened your offers live.</p>
            </div>
            <AreaBars areas={data.by_area} total={data.views} />
          </Card>

          <Card className="gap-0 p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-semibold">Recent viewers</p>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <Users className="size-4" aria-hidden="true" /> {data.viewers} {data.viewers === 1 ? "person" : "people"} ·{" "}
                {data.views} views
              </p>
            </div>
            <ul className="divide-y">
              {data.recent.map((r) => (
                <li key={`${r.full_name}-${r.offer_id}-${r.last_viewed}`} className="flex items-center gap-3 py-2.5">
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
                      {initials(r.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {r.full_name}
                      <span className="font-normal text-muted-foreground"> · {r.area ?? "Area not given"}</span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="font-semibold text-brand">{r.offer_headline}</span> · {r.offer_title}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <p className="font-semibold tabular-nums">
                      {r.views} {r.views === 1 ? "view" : "views"}
                    </p>
                    <p className="text-muted-foreground">{when.format(new Date(r.last_viewed))}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </section>
  );
}
