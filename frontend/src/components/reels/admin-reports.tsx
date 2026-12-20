"use client";

import { CheckCircle2, Eye, EyeOff, Flag, Loader2, RotateCcw, Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, PageHeader, StatGridSkeleton } from "@/components/dashboard-bits";
import { REASON_LABEL, timeAgo } from "@/components/reels/reel-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import { ApiError, post } from "@/lib/api";
import { safeImage } from "@/lib/geo";
import type { ReportedReel } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "open" | "closed" | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Reviewed" },
  { value: "all", label: "All" },
];

const STATUS_STYLE = {
  open: "border-amber-500/40 text-amber-700 dark:text-amber-300",
  dismissed: "text-muted-foreground",
  resolved: "border-green-600/40 text-green-700 dark:text-green-300",
} as const;

function ReportCard({ item, onChanged }: { item: ReportedReel; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const { reel } = item;

  async function act(action: "hide" | "restore" | "dismiss") {
    setBusy(action);
    try {
      await post(`/admin/reels/${reel.id}/${action}`);
      toast.success(action === "hide" ? "Reel hidden from customers" : action === "restore" ? "Reel is live again" : "Reports dismissed");
      onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="grid gap-4 p-4 md:grid-cols-[12rem_1fr]">
      <div className="relative aspect-[9/16] overflow-hidden rounded-xl bg-black">
        {reel.video_url ? (
          <video
            src={reel.video_url}
            poster={safeImage(reel.thumbnail_url) ?? undefined}
            controls
            playsInline
            preload="none"
            className="absolute inset-0 size-full object-contain"
          />
        ) : (
          <p className="grid h-full place-items-center p-3 text-center text-xs text-white/70">No video ({reel.status})</p>
        )}
      </div>

      <div className="grid content-start gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold">
              <Store className="size-4 text-primary" aria-hidden="true" /> {reel.shop_name}
              {reel.shop?.area && <span className="font-normal text-muted-foreground">· {reel.shop.area}</span>}
            </p>
            {reel.caption && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{reel.caption}</p>}
            {reel.offer && <p className="mt-1 text-xs font-semibold text-primary">Offer: {reel.offer.headline} · {reel.offer.title}</p>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant={reel.status === "hidden" ? "destructive" : "secondary"}>
              {reel.status === "hidden" ? "Hidden" : reel.status === "live" ? "Live" : reel.status}
            </Badge>
            <Badge variant="outline" className="gap-1">
              <Flag className="size-3" aria-hidden="true" /> {item.open_count} open / {item.total_count}
            </Badge>
          </div>
        </div>

        <ul className="grid gap-2">
          {item.reports.map((r) => (
            <li key={r.id} className="rounded-xl border bg-muted/30 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{REASON_LABEL[r.reason]}</span>
                <Badge variant="outline" className={cn("text-[10px] uppercase", STATUS_STYLE[r.status])}>
                  {r.status}
                </Badge>
                <span className="ml-auto text-xs text-muted-foreground">{timeAgo(r.created_at)}</span>
              </div>
              {r.note && <p className="mt-1 whitespace-pre-line break-words">“{r.note}”</p>}
              <p className="mt-1 text-xs text-muted-foreground">
                By {r.reporter_name} ({r.reporter_email})
                {r.reviewed_by && ` · reviewed by ${r.reviewed_by}`}
              </p>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-2">
          {reel.status === "hidden" ? (
            <Button variant="outline" className="h-10" disabled={!!busy} onClick={() => void act("restore")}>
              {busy === "restore" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RotateCcw aria-hidden="true" />} Restore reel
            </Button>
          ) : (
            <Button variant="destructive" className="h-10" disabled={!!busy || reel.status !== "live"} onClick={() => void act("hide")}>
              {busy === "hide" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <EyeOff aria-hidden="true" />} Hide reel
            </Button>
          )}
          {item.open_count > 0 && (
            <Button variant="outline" className="h-10" disabled={!!busy} onClick={() => void act("dismiss")}>
              {busy === "dismiss" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />} Dismiss reports
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export function AdminReports() {
  const [filter, setFilter] = useState<Filter>("open");
  const { data, error, reload } = useApi<ReportedReel[]>(`/admin/reports?status=${filter}`);

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Reel reports"
        description="Customers report reels here. Nothing is hidden automatically: watch the reel, then hide it or dismiss the reports."
      />
      <div className="flex gap-2" role="group" aria-label="Show reports">
        {FILTERS.map((f) => (
          <Button
            key={f.value}
            variant={filter === f.value ? "default" : "outline"}
            className="h-10 rounded-full"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <StatGridSkeleton count={2} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={filter === "open" ? CheckCircle2 : Eye}
          title={filter === "open" ? "No open reports" : "Nothing here"}
          description={filter === "open" ? "All caught up. New reports show up here." : "No reports match this filter."}
        />
      ) : (
        <div className="grid gap-4">
          {data.map((item) => (
            <ReportCard key={item.reel.id} item={item} onChanged={reload} />
          ))}
        </div>
      )}
    </div>
  );
}
