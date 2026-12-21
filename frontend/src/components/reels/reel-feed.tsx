"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Clapperboard,
  Flag,
  Heart,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircle,
  Package,
  Play,
  Send,
  Store,
  TicketPercent,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { OfferDetailSheet } from "@/components/offers/offer-detail-sheet";
import { useLocation } from "@/components/nearby/use-location";
import { CommentsSheet } from "@/components/reels/comments-sheet";
import { formatCount, priceLabel, shareReel } from "@/components/reels/reel-utils";
import { ReportDialog } from "@/components/reels/report-dialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useApi } from "@/hooks/use-api";
import { api, ApiError, del, post } from "@/lib/api";
import { formatDistance, safeImage } from "@/lib/geo";
import type { Category, Reel, ReelPage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SavedIcon } from "@/components/saved-icon";

const PAGE = 8;

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

// ---------- One reel ----------

interface SlideProps {
  reel: Reel;
  active: boolean;
  /** Load the video only for the reel on screen and its neighbours. */
  near: boolean;
  muted: boolean;
  autoplay: boolean;
  onToggleMute: () => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
  onComments: () => void;
  onReport: () => void;
  onOffer: () => void;
  onProducts: () => void;
}

function ActionButton({
  icon: Icon,
  label,
  count,
  pressed,
  onClick,
  activeClass,
}: {
  icon: typeof Heart;
  label: string;
  count?: number;
  pressed?: boolean;
  onClick: () => void;
  activeClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={count === undefined ? label : `${label}, ${count}`}
      className="flex min-h-11 min-w-11 flex-col items-center gap-0.5 rounded-full text-white focus-visible:outline-2 focus-visible:outline-white"
    >
      <span className="grid size-11 place-items-center rounded-full bg-black/30 backdrop-blur-sm transition-transform active:scale-90">
        <Icon className={cn("size-6 drop-shadow", pressed && activeClass)} aria-hidden="true" />
      </span>
      {count !== undefined && <span className="text-xs font-semibold tabular-nums drop-shadow">{formatCount(count)}</span>}
    </button>
  );
}

function ReelSlide(props: SlideProps) {
  const { reel, active, near, muted, autoplay } = props;
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(!autoplay);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (active && autoplay) {
      el.play().catch(() => setPaused(true)); // autoplay blocked: show the play button
    } else {
      el.pause();
      if (!active) el.currentTime = 0;
    }
  }, [active, autoplay]);

  function togglePlay() {
    const el = video.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  }

  const distance = formatDistance(reel.distance_m);
  const poster = safeImage(reel.thumbnail_url) ?? undefined;

  return (
    <section
      className="relative h-full w-full snap-start snap-always overflow-hidden bg-black"
      aria-label={`Reel by ${reel.shop_name ?? "shop"}${reel.caption ? `: ${reel.caption}` : ""}`}
    >
      {failed || !reel.video_url ? (
        <div className="absolute inset-0 grid place-items-center text-center text-white/80">
          {poster && (
            // eslint-disable-next-line @next/next/no-img-element -- streamed by our own API
            <img src={poster} alt="" className="absolute inset-0 size-full object-contain opacity-40" />
          )}
          <p className="relative flex flex-col items-center gap-2 text-sm">
            <Clapperboard className="size-8" aria-hidden="true" /> Video unavailable
          </p>
        </div>
      ) : (
        <video
          ref={video}
          src={near ? reel.video_url : undefined}
          poster={poster}
          preload={active ? "auto" : near ? "metadata" : "none"}
          muted={muted}
          loop
          playsInline
          onClick={togglePlay}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full cursor-pointer object-contain"
        />
      )}

      {paused && !failed && reel.video_url && (
        <button
          type="button"
          onClick={togglePlay}
          className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur-sm"
          aria-label="Play reel"
        >
          <Play className="size-8 fill-white" aria-hidden="true" />
        </button>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 via-black/30 to-transparent" aria-hidden="true" />

      <button
        type="button"
        onClick={props.onToggleMute}
        className="absolute right-3 top-14 grid size-11 place-items-center rounded-full bg-black/40 text-white backdrop-blur-sm"
        aria-label={muted ? "Turn sound on" : "Turn sound off"}
      >
        {muted ? <VolumeX className="size-5" aria-hidden="true" /> : <Volume2 className="size-5" aria-hidden="true" />}
      </button>

      {/* Actions on the right, like other reel apps */}
      <div className="absolute bottom-6 right-2 z-10 flex flex-col items-center gap-3">
        <ActionButton icon={Heart} label={reel.liked ? "Unlike" : "Like"} count={reel.likes} pressed={reel.liked}
          activeClass="fill-[#ef1c74] text-[#ef1c74]" onClick={props.onLike} />
        <ActionButton icon={MessageCircle} label="Comments" count={reel.comments} onClick={props.onComments} />
        <ActionButton icon={SavedIcon} label={reel.saved ? "Unsave" : "Save"} pressed={reel.saved}
          activeClass="fill-white" onClick={props.onSave} />
        <ActionButton icon={Send} label="Share" count={reel.shares} onClick={props.onShare} />
        <ActionButton icon={Flag} label={reel.reported ? "Reported" : "Report"} pressed={reel.reported}
          activeClass="fill-white" onClick={props.onReport} />
      </div>

      {/* Shop, caption, offer and products at the bottom */}
      <div className="absolute inset-x-0 bottom-0 grid gap-2 p-4 pr-20 text-white">
        <Link
          href={`/customer/shops/${reel.shop_id}`}
          className="flex w-fit max-w-full items-center gap-2 rounded-full py-1 pr-2 focus-visible:outline-2 focus-visible:outline-white"
        >
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white/20 ring-2 ring-white/70">
            {safeImage(reel.shop?.logo_url) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={safeImage(reel.shop?.logo_url)!} alt="" className="size-full object-cover" />
            ) : (
              <Store className="size-4" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold drop-shadow">{reel.shop_name}</span>
            <span className="flex items-center gap-1 truncate text-xs text-white/85">
              {reel.shop?.category_name}
              {(distance || reel.shop?.area) && (
                <>
                  <MapPin className="ml-1 size-3" aria-hidden="true" />
                  {[distance, reel.shop?.area].filter(Boolean).join(" · ")}
                </>
              )}
            </span>
          </span>
        </Link>

        {reel.caption && <p className="line-clamp-3 text-sm leading-snug drop-shadow">{reel.caption}</p>}

        <div className="flex flex-wrap gap-2">
          {reel.offer && (
            <button
              type="button"
              onClick={props.onOffer}
              className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-offer-ink shadow"
            >
              <TicketPercent className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{reel.offer.headline}</span>
            </button>
          )}
          {reel.products.length > 0 && (
            <button
              type="button"
              onClick={props.onProducts}
              className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full bg-white/20 px-3 text-xs font-semibold backdrop-blur-sm"
            >
              <Package className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {reel.products.length === 1
                  ? `${reel.products[0].name} · ${priceLabel(reel.products[0])}`
                  : `${reel.products.length} products`}
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------- Products sheet ----------

function ProductsSheet({ reel, onClose }: { reel: Reel | null; onClose: () => void }) {
  return (
    <Sheet open={reel !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>Products in this reel</SheetTitle>
          <SheetDescription>{reel?.shop_name}</SheetDescription>
        </SheetHeader>
        <ul className="grid gap-2 px-4">
          {reel?.products.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
              <span className="font-semibold">{p.name}</span>
              <span className="shrink-0 text-sm font-bold text-primary">{priceLabel(p)}</span>
            </li>
          ))}
        </ul>
        <div className="p-4">
          {reel && (
            <Button className="h-11 w-full" render={<Link href={`/customer/shops/${reel.shop_id}`} />} nativeButton={false}>
              <Store aria-hidden="true" /> Open shop
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------- Feed ----------

export function ReelFeedFromUrl() {
  const params = useSearchParams();
  const start = Number(params.get("reel")) || null;
  const shop = Number(params.get("shop")) || null;
  return <ReelFeed key={`${start}-${shop}`} startReel={start} shopId={shop} />;
}

function ReelFeed({ startReel, shopId }: { startReel: number | null; shopId: number | null }) {
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const categories = useApi<Category[]>(shopId ? null : "/categories");

  const [category, setCategory] = useState("");
  const [items, setItems] = useState<Reel[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [commentsFor, setCommentsFor] = useState<number | null>(null);
  const [reportFor, setReportFor] = useState<number | null>(null);
  const [offerId, setOfferId] = useState<number | null>(null);
  const [productsFor, setProductsFor] = useState<Reel | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const scroller = useRef<HTMLDivElement>(null);
  const viewed = useRef(new Set<number>());
  const loadingMore = useRef(false);

  const ready = location.status !== "locating";
  const point = location.point;

  const query = useCallback(
    (offset: number) => {
      const q = new URLSearchParams({ offset: String(offset), limit: String(PAGE) });
      if (point) {
        q.set("latitude", String(point.latitude));
        q.set("longitude", String(point.longitude));
      }
      if (category) q.set("category", category);
      if (shopId) q.set("shop_id", String(shopId));
      return `/customer/reels?${q}`;
    },
    [point, category, shopId],
  );

  // First page (and the shared / tapped reel on top), again whenever the filter or location changes.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const first = startReel && !category ? api<Reel>(`/customer/reels/${startReel}`).catch(() => null) : Promise.resolve(null);
    Promise.all([api<ReelPage>(query(0)), first])
      .then(([page, top]) => {
        if (cancelled) return;
        const rest = top ? page.items.filter((r) => r.id !== top.id) : page.items;
        setItems(top ? [top, ...rest] : rest);
        setNextOffset(page.next_offset);
        setError(null);
        setActive(0);
        scroller.current?.scrollTo({ top: 0 });
        if (startReel && !top && !category) toast.info("That reel is no longer available");
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Network error. Check your connection.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, query, startReel, category, reloadKey]);

  const loadMore = useCallback(() => {
    if (nextOffset === null || loadingMore.current) return;
    loadingMore.current = true;
    api<ReelPage>(query(nextOffset))
      .then((page) => {
        setItems((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...page.items.filter((r) => !seen.has(r.id))];
        });
        setNextOffset(page.next_offset);
      })
      .catch(() => {})
      .finally(() => {
        loadingMore.current = false;
      });
  }, [nextOffset, query]);

  // Which reel is on screen: the one at least 60% visible.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-index]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => {
    if (items.length && active >= items.length - 3) loadMore();
  }, [active, items.length, loadMore]);

  // A view counts after the reel has been on screen for 1.5 seconds, once per reel.
  const activeId = items[active]?.id;
  useEffect(() => {
    if (!activeId || viewed.current.has(activeId)) return;
    const timer = window.setTimeout(() => {
      viewed.current.add(activeId);
      post(`/customer/reels/${activeId}/view`).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [activeId]);

  const patch = useCallback((id: number, change: Partial<Reel> | ((r: Reel) => Partial<Reel>)) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...(typeof change === "function" ? change(r) : change) } : r)));
  }, []);

  async function toggleLike(reel: Reel) {
    const liked = !reel.liked;
    patch(reel.id, { liked, likes: reel.likes + (liked ? 1 : -1) });
    try {
      const res = await (liked ? post<{ liked: boolean; likes: number }>(`/customer/reels/${reel.id}/like`)
        : del<{ liked: boolean; likes: number }>(`/customer/reels/${reel.id}/like`));
      patch(reel.id, res);
    } catch {
      patch(reel.id, { liked: reel.liked, likes: reel.likes });
      toast.error("Couldn't update the like");
    }
  }

  async function toggleSave(reel: Reel) {
    const saved = !reel.saved;
    patch(reel.id, { saved });
    try {
      await (saved ? post(`/customer/reels/${reel.id}/save`) : del(`/customer/reels/${reel.id}/save`));
      toast.success(saved ? "Saved" : "Removed from saved");
    } catch {
      patch(reel.id, { saved: reel.saved });
      toast.error("Couldn't save");
    }
  }

  async function share(reel: Reel) {
    if (await shareReel(reel.id, `${reel.shop_name ?? "AasPass"}: ${reel.caption ?? "reel"}`)) {
      patch(reel.id, (r) => ({ shares: r.shares + 1 }));
    }
  }

  const commentsReel = useMemo(() => items.find((r) => r.id === commentsFor) ?? null, [items, commentsFor]);

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] top-16 z-20 bg-black lg:bottom-0 lg:left-64">
      {/* Top bar: back for a shop's reels, else category chips */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 overflow-x-auto bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-3 [scrollbar-width:none]">
        {shopId ? (
          <Button variant="ghost" className="h-9 rounded-full bg-black/40 text-white hover:bg-black/60 hover:text-white"
            render={<Link href={`/customer/shops/${shopId}`} />} nativeButton={false}>
            <ArrowLeft aria-hidden="true" /> Back to shop
          </Button>
        ) : (
          [{ slug: "", name: "All" }, ...(categories.data ?? [])].map((c) => (
            <button
              key={c.slug || "all"}
              type="button"
              onClick={() => {
                setLoading(true);
                setCategory(c.slug);
              }}
              aria-pressed={category === c.slug}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold transition-colors",
                category === c.slug ? "bg-white text-black" : "bg-black/40 text-white backdrop-blur-sm hover:bg-black/60",
              )}
            >
              {c.name}
            </button>
          ))
        )}
        {!point && ready && !shopId && (
          <button
            type="button"
            onClick={location.locateMe}
            className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground"
          >
            <LocateFixed className="size-4" aria-hidden="true" /> Nearby first
          </button>
        )}
      </div>

      {loading && items.length === 0 ? (
        <div className="grid h-full place-items-center text-white/80">
          <Loader2 className="size-8 animate-spin" aria-label="Loading reels" />
        </div>
      ) : error ? (
        <div className="grid h-full place-items-center p-6 text-center text-white">
          <div className="grid gap-3">
            <p>{error}</p>
            <Button variant="secondary" onClick={() => { setLoading(true); setReloadKey((k) => k + 1); }}>
              Try again
            </Button>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="grid h-full place-items-center p-6 text-center text-white/85">
          <div className="grid justify-items-center gap-2">
            <Clapperboard className="size-10" aria-hidden="true" />
            <p className="font-semibold">No reels here yet</p>
            <p className="text-sm text-white/70">Try another category.</p>
          </div>
        </div>
      ) : (
        <div
          ref={scroller}
          className="mx-auto h-full w-full max-w-[min(100%,calc((100dvh-4rem)*9/16))] snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none]"
        >
          {items.map((reel, i) => (
            <div key={reel.id} data-index={i} className="h-full">
              <ReelSlide
                reel={reel}
                active={i === active}
                near={Math.abs(i - active) <= 1}
                muted={muted}
                autoplay={!reducedMotion}
                onToggleMute={() => setMuted((m) => !m)}
                onLike={() => void toggleLike(reel)}
                onSave={() => void toggleSave(reel)}
                onShare={() => void share(reel)}
                onComments={() => setCommentsFor(reel.id)}
                onReport={() => (reel.reported ? toast.info("You have already reported this reel") : setReportFor(reel.id))}
                onOffer={() => reel.offer && setOfferId(reel.offer.id)}
                onProducts={() => setProductsFor(reel)}
              />
            </div>
          ))}
          {nextOffset !== null && (
            <div className="grid h-24 place-items-center text-white/70">
              <Loader2 className="size-6 animate-spin" aria-label="Loading more reels" />
            </div>
          )}
        </div>
      )}

      <CommentsSheet
        reelId={commentsFor}
        count={commentsReel?.comments ?? 0}
        onClose={() => setCommentsFor(null)}
        onCountChange={(delta) => commentsFor && patch(commentsFor, (r) => ({ comments: Math.max(0, r.comments + delta) }))}
      />
      <ReportDialog reelId={reportFor} onClose={() => setReportFor(null)} onReported={(id) => patch(id, { reported: true })} />
      <OfferDetailSheet offerId={offerId} onClose={() => setOfferId(null)} />
      <ProductsSheet reel={productsFor} onClose={() => setProductsFor(null)} />
    </div>
  );
}
