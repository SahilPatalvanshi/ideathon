"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Clapperboard,
  EyeOff,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, PageHeader, StatCard } from "@/components/dashboard-bits";
import { ReelCard } from "@/components/offer-reel-cards";
import { CommentsPanel } from "@/components/reels/comments-sheet";
import { EditReelDetails, NewReelForm } from "@/components/reels/reel-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { ApiError, del } from "@/lib/api";
import { safeImage } from "@/lib/geo";
import type { Reel } from "@/lib/types";
import { SavedIcon } from "@/components/saved-icon";

/** Re-fetch every 3 seconds while something is still processing. */
function usePollWhileProcessing(processing: boolean, reload: () => void) {
  useEffect(() => {
    if (!processing) return;
    const timer = window.setInterval(reload, 3000);
    return () => window.clearInterval(timer);
  }, [processing, reload]);
}

export function ShopkeeperReels() {
  const { data, error, reload } = useApi<Reel[]>("/shopkeeper/reels");
  usePollWhileProcessing(!!data?.some((r) => r.status === "processing"), reload);

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Your reels"
        description="Short videos of your products. Attach a live offer and products so customers know what to buy."
        actions={
          <Button className="h-11" render={<Link href="/shopkeeper/reels/new" />} nativeButton={false}>
            <Plus aria-hidden="true" /> New reel
          </Button>
        }
      />
      {error ? (
        error.status === 400 ? (
          <ErrorState message="Set up your shop before posting reels." />
        ) : (
          <ErrorState message={error.message} onRetry={reload} />
        )
      ) : !data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="aspect-[9/14] rounded-2xl" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="No reels yet"
          description="Post your first reel: a 15–60 second video of your best products works great."
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.map((reel, i) => (
            <li key={reel.id} className="grid gap-1.5">
              <Link
                href={`/shopkeeper/reels/${reel.id}`}
                className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                aria-label={`Manage reel: ${reel.caption ?? "reel"}`}
              >
                <ReelCard reel={reel} index={i} showShop={false} />
              </Link>
              <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><SavedIcon className="size-3.5" aria-hidden="true" /> {reel.saves}</span>
                <span className="inline-flex items-center gap-1"><Send className="size-3.5" aria-hidden="true" /> {reel.shares}</span>
                {reel.open_reports > 0 && (
                  <span className="inline-flex items-center gap-1 text-warning">
                    <AlertTriangle className="size-3.5" aria-hidden="true" /> {reel.open_reports} report{reel.open_reports > 1 ? "s" : ""}
                  </span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function NewReelPage() {
  return (
    <div className="grid gap-6">
      <PageHeader title="New reel" description="Up to 90 seconds and 50 MB. We compress it on our server so it plays fast on phones." />
      <NewReelForm />
    </div>
  );
}

export function ManageReel() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, reload, setData } = useApi<Reel>(`/shopkeeper/reels/${id}`);
  const [deleting, setDeleting] = useState(false);
  usePollWhileProcessing(data?.status === "processing", reload);

  async function remove() {
    if (!window.confirm("Delete this reel? The video is removed for good.")) return;
    setDeleting(true);
    try {
      await del(`/shopkeeper/reels/${id}`);
      toast.success("Reel deleted");
      router.push("/shopkeeper/reels");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete");
      setDeleting(false);
    }
  }

  if (error) {
    return error.status === 404 ? (
      <EmptyState icon={Clapperboard} title="Reel not found" description="It may have been deleted." />
    ) : (
      <ErrorState message={error.message} onRetry={reload} />
    );
  }
  if (!data) return <Skeleton className="h-[70dvh] rounded-2xl" />;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" className="h-10" render={<Link href="/shopkeeper/reels" />} nativeButton={false}>
          <ArrowLeft aria-hidden="true" /> All reels
        </Button>
        <Button variant="outline" className="h-10 text-destructive hover:text-destructive" onClick={() => void remove()} disabled={deleting}>
          {deleting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />} Delete reel
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <div className="grid content-start gap-3">
          <div className="relative grid aspect-[9/16] place-items-center overflow-hidden rounded-2xl bg-black text-white">
            {data.status === "processing" ? (
              <p className="grid justify-items-center gap-2 p-6 text-center text-sm">
                <Loader2 className="size-8 animate-spin" aria-hidden="true" />
                Processing your video… this usually takes under a minute.
              </p>
            ) : data.status === "failed" ? (
              <p className="grid justify-items-center gap-2 p-6 text-center text-sm">
                <AlertTriangle className="size-8 text-amber-400" aria-hidden="true" />
                {data.error ?? "Processing failed."} Delete this reel and upload the video again.
              </p>
            ) : data.video_url ? (
              <video
                src={data.video_url}
                poster={safeImage(data.thumbnail_url) ?? undefined}
                controls
                playsInline
                className="absolute inset-0 size-full object-contain"
              />
            ) : null}
          </div>
          {data.status === "hidden" && (
            <p className="flex items-start gap-2 rounded-xl bg-zinc-900 p-3 text-sm text-white">
              <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Hidden by admin after a report. Customers can&apos;t see it. Contact support if you think this is a mistake.
            </p>
          )}
          {data.status === "live" && (
            <p className="text-xs text-muted-foreground">Live · customers see it in Reels and on your shop page.</p>
          )}
        </div>

        <div className="grid content-start gap-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="Views" value={data.views} icon={Eye} tone="blue" />
            <StatCard label="Likes" value={data.likes} icon={Heart} tone="pink" />
            <StatCard label="Saves" value={data.saves} icon={SavedIcon} tone="purple" />
            <StatCard label="Comments" value={data.comments} icon={MessageCircle} tone="green" />
            <StatCard label="Shares" value={data.shares} icon={Send} tone="orange" />
          </div>

          <Card className="p-5">
            <h2 className="mb-4 font-heading text-lg font-semibold">Details</h2>
            <EditReelDetails key={data.id} reel={data} onSaved={setData} />
          </Card>

          <Card className="flex max-h-[32rem] flex-col gap-0 p-0">
            <h2 className="border-b p-4 font-heading text-lg font-semibold">
              Comments <span className="text-sm font-normal text-muted-foreground">· reply or delete</span>
            </h2>
            <CommentsPanel
              reelId={data.id}
              mode="shopkeeper"
              className="min-h-40 flex-1"
              onCountChange={(delta) => setData((r) => (r ? { ...r, comments: Math.max(0, r.comments + delta) } : r))}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
