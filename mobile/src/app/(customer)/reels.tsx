import { LinearGradient } from "expo-linear-gradient";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import {
  ArrowLeft,
  Clapperboard,
  Flag,
  Heart,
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
  type LucideIcon,
} from "lucide-react-native";
import { SavedIcon } from "@/components/saved-icon";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View, type ListViewToken } from "react-native";
import { RemoteImage } from "@/components/brand";
import { OfferDetailSheet } from "@/components/offer-detail-sheet";
import { CommentsSheet, ProductsSheet, ReportSheet, shareReel } from "@/components/reel-sheets";
import { useToast } from "@/components/toast";
import { Button, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { useLocation } from "@/hooks/use-location";
import { api, ApiError, del, mediaSource, post } from "@/lib/api";
import { formatCount, formatDistance, priceLabel } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { Category, Reel, ReelPage } from "@/lib/types";

const PAGE = 8;

function ActionButton({
  icon: Icon,
  label,
  count,
  pressed,
  onPress,
  activeColor,
}: {
  icon: LucideIcon;
  label: string;
  count?: number;
  pressed?: boolean;
  onPress: () => void;
  activeColor?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={pressed === undefined ? undefined : { selected: pressed }}
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      style={{ alignItems: "center", gap: 2 }}
    >
      {({ pressed: down }) => (
        <>
          <View style={[styles.action, { transform: [{ scale: down ? 0.9 : 1 }] }]}>
            <Icon size={24} color={pressed && activeColor ? activeColor : "#fff"} fill={pressed && activeColor ? activeColor : "transparent"} />
          </View>
          {count !== undefined ? (
            <Txt size={12} weight="600" color="#fff" style={styles.textShadow}>
              {formatCount(count)}
            </Txt>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

/** The video itself; only mounted for the reel on screen and its neighbours. */
function ReelVideo({ reel, active, muted, onState }: { reel: Reel; active: boolean; muted: boolean; onState: (s: { paused?: boolean; failed?: boolean }) => void }) {
  const source = useMemo(() => mediaSource(reel.video_url), [reel.video_url]);
  const player = useVideoPlayer(source, (p) => setUp(p, muted));

  useEffect(() => {
    const a = player.addListener("playingChange", ({ isPlaying }) => onState({ paused: !isPlaying }));
    const b = player.addListener("statusChange", ({ status }) => {
      if (status === "error") onState({ failed: true });
    });
    return () => {
      a.remove();
      b.remove();
    };
  }, [player, onState]);

  useEffect(() => setMuted(player, muted), [player, muted]);
  useEffect(() => (active ? player.play() : rewind(player)), [player, active]);

  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      onPress={() => (player.playing ? player.pause() : player.play())}
      accessibilityLabel="Play or pause"
    >
      <VideoView player={player} style={styles.video} contentFit="contain" nativeControls={false} />
    </Pressable>
  );
}

// The player is a native object we drive by hand; kept outside components for the React Compiler.
function setUp(p: VideoPlayer, muted: boolean) {
  p.loop = true;
  p.muted = muted;
}
function setMuted(p: VideoPlayer, muted: boolean) {
  p.muted = muted;
}
function rewind(p: VideoPlayer) {
  p.pause();
  p.currentTime = 0;
}

interface SlideProps {
  reel: Reel;
  height: number;
  active: boolean;
  near: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
  onComments: () => void;
  onReport: () => void;
  onOffer: () => void;
  onProducts: () => void;
}

function ReelSlide(props: SlideProps) {
  const { colors } = useTheme();
  const { reel, height, active, near, muted } = props;
  const [paused, setPaused] = useState(true);
  const [failed, setFailed] = useState(false);
  const onState = useCallback((s: { paused?: boolean; failed?: boolean }) => {
    if (s.paused !== undefined) setPaused(s.paused);
    if (s.failed) setFailed(true);
  }, []);
  const distance = formatDistance(reel.distance_m);
  const playable = Boolean(reel.video_url) && !failed;

  return (
    <View style={{ height, backgroundColor: "#000", overflow: "hidden" }} accessibilityLabel={`Reel by ${reel.shop_name ?? "shop"}${reel.caption ? `: ${reel.caption}` : ""}`}>
      <RemoteImage url={reel.thumbnail_url} style={[StyleSheet.absoluteFill, { opacity: playable ? 1 : 0.4 }]} contentFit="contain" />
      {!playable ? (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Clapperboard size={32} color="rgba(255,255,255,0.8)" />
          <Txt size={14} color="rgba(255,255,255,0.8)">
            Video unavailable
          </Txt>
        </View>
      ) : near ? (
        <ReelVideo reel={reel} active={active} muted={muted} onState={onState} />
      ) : null}

      {playable && paused && active ? (
        <View pointerEvents="none" style={styles.playBtn}>
          <Play size={32} color="#fff" fill="#fff" />
        </View>
      ) : null}

      <LinearGradient pointerEvents="none" colors={["transparent", "rgba(0,0,0,0.3)", "rgba(0,0,0,0.8)"]} style={styles.bottomShade} />

      <Pressable onPress={props.onToggleMute} style={styles.mute} accessibilityLabel={muted ? "Turn sound on" : "Turn sound off"}>
        {muted ? <VolumeX size={20} color="#fff" /> : <Volume2 size={20} color="#fff" />}
      </Pressable>

      <View style={styles.actions}>
        <ActionButton icon={Heart} label={reel.liked ? "Unlike" : "Like"} count={reel.likes} pressed={reel.liked} activeColor="#ef1c74" onPress={props.onLike} />
        <ActionButton icon={MessageCircle} label="Comments" count={reel.comments} onPress={props.onComments} />
        <ActionButton icon={SavedIcon} label={reel.saved ? "Unsave" : "Save"} pressed={reel.saved} activeColor="#fff" onPress={props.onSave} />
        <ActionButton icon={Send} label="Share" count={reel.shares} onPress={props.onShare} />
        <ActionButton icon={Flag} label={reel.reported ? "Reported" : "Report"} pressed={reel.reported} activeColor="#fff" onPress={props.onReport} />
      </View>

      <View style={styles.info} pointerEvents="box-none">
        <Pressable onPress={() => router.push(`/shops/${reel.shop_id}`)} style={styles.shopLink} accessibilityRole="link">
          <View style={styles.shopLogo}>
            <RemoteImage url={reel.shop?.logo_url} style={StyleSheet.absoluteFill} fallback={<Store size={16} color="#fff" />} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Txt size={14} weight="700" color="#fff" numberOfLines={1} style={styles.textShadow}>
              {reel.shop_name}
            </Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Txt size={12} color="rgba(255,255,255,0.85)" numberOfLines={1}>
                {reel.shop?.category_name}
              </Txt>
              {distance || reel.shop?.area ? (
                <>
                  <MapPin size={12} color="rgba(255,255,255,0.85)" />
                  <Txt size={12} color="rgba(255,255,255,0.85)" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {[distance, reel.shop?.area].filter(Boolean).join(" · ")}
                  </Txt>
                </>
              ) : null}
            </View>
          </View>
        </Pressable>

        {reel.caption ? (
          <Txt size={14} color="#fff" numberOfLines={3} style={styles.textShadow}>
            {reel.caption}
          </Txt>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {reel.offer ? (
            <Pressable onPress={props.onOffer} style={[styles.pill, { backgroundColor: "#fff" }]} accessibilityRole="button">
              <TicketPercent size={16} color={colors.offerText} />
              <Txt size={12} weight="700" color={colors.offerText} numberOfLines={1} style={{ flexShrink: 1 }}>
                {reel.offer.headline}
              </Txt>
            </Pressable>
          ) : null}
          {reel.products.length > 0 ? (
            <Pressable onPress={props.onProducts} style={[styles.pill, { backgroundColor: "rgba(255,255,255,0.2)" }]} accessibilityRole="button">
              <Package size={16} color="#fff" />
              <Txt size={12} weight="600" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
                {reel.products.length === 1 ? `${reel.products[0]!.name} · ${priceLabel(reel.products[0]!)}` : `${reel.products.length} products`}
              </Txt>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function ReelFeed({ startReel, shopId }: { startReel: number | null; shopId: number | null }) {
  const { colors } = useTheme();
  const toast = useToast();
  const focused = useIsFocused();
  const location = useLocation();
  const categories = useApi<Category[]>(shopId ? null : "/categories");

  const [height, setHeight] = useState(0);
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

  const list = useRef<FlatList<Reel>>(null);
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

  // First page (and the tapped reel on top), again whenever the filter or location changes.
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
        list.current?.scrollToOffset({ offset: 0, animated: false });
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
  }, [ready, query, startReel, category, reloadKey, toast]);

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

  useEffect(() => {
    if (items.length && active >= items.length - 3) loadMore();
  }, [active, items.length, loadMore]);

  // A view counts after the reel has been on screen for 1.5 seconds, once per reel.
  const activeId = focused ? items[active]?.id : undefined;
  useEffect(() => {
    if (!activeId || viewed.current.has(activeId)) return;
    const timer = setTimeout(() => {
      viewed.current.add(activeId);
      post(`/customer/reels/${activeId}/view`).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [activeId]);

  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable && v.index !== null);
    if (first?.index !== undefined && first.index !== null) setActive(first.index);
  }, []);

  const patchReel = useCallback((id: number, change: Partial<Reel> | ((r: Reel) => Partial<Reel>)) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...(typeof change === "function" ? change(r) : change) } : r)));
  }, []);

  async function toggleLike(reel: Reel) {
    const liked = !reel.liked;
    patchReel(reel.id, { liked, likes: reel.likes + (liked ? 1 : -1) });
    try {
      const res = await (liked
        ? post<{ liked: boolean; likes: number }>(`/customer/reels/${reel.id}/like`)
        : del<{ liked: boolean; likes: number }>(`/customer/reels/${reel.id}/like`));
      patchReel(reel.id, res);
    } catch {
      patchReel(reel.id, { liked: reel.liked, likes: reel.likes });
      toast.error("Couldn't update the like");
    }
  }

  async function toggleSave(reel: Reel) {
    const saved = !reel.saved;
    patchReel(reel.id, { saved });
    try {
      await (saved ? post(`/customer/reels/${reel.id}/save`) : del(`/customer/reels/${reel.id}/save`));
      toast.success(saved ? "Saved" : "Removed from saved");
    } catch {
      patchReel(reel.id, { saved: reel.saved });
      toast.error("Couldn't save");
    }
  }

  async function share(reel: Reel) {
    const shared = await shareReel(reel.id, `${reel.shop_name ?? "AasPass"}: ${reel.caption ?? "reel"}`, () => toast.success("Link copied"));
    if (shared) patchReel(reel.id, (r) => ({ shares: r.shares + 1 }));
  }

  const commentsReel = items.find((r) => r.id === commentsFor) ?? null;

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }} onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
      {loading && items.length === 0 ? (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <ActivityIndicator size="large" color="rgba(255,255,255,0.8)" accessibilityLabel="Loading reels" />
        </View>
      ) : error ? (
        <View style={[StyleSheet.absoluteFill, styles.center, { padding: 24, gap: 12 }]}>
          <Txt color="#fff" center>
            {error}
          </Txt>
          <Button
            title="Try again"
            variant="secondary"
            onPress={() => {
              setLoading(true);
              setReloadKey((k) => k + 1);
            }}
          />
        </View>
      ) : items.length === 0 ? (
        <View style={[StyleSheet.absoluteFill, styles.center, { padding: 24, gap: 8 }]}>
          <Clapperboard size={40} color="rgba(255,255,255,0.85)" />
          <Txt weight="600" color="#fff">
            No reels here yet
          </Txt>
          <Txt size={14} color="rgba(255,255,255,0.7)">
            Try another category.
          </Txt>
        </View>
      ) : height > 0 ? (
        <FlatList
          ref={list}
          data={items}
          keyExtractor={(r) => String(r.id)}
          renderItem={({ item, index }) => (
            <ReelSlide
              reel={item}
              height={height}
              active={focused && index === active}
              near={focused && Math.abs(index - active) <= 1}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              onLike={() => void toggleLike(item)}
              onSave={() => void toggleSave(item)}
              onShare={() => void share(item)}
              onComments={() => setCommentsFor(item.id)}
              onReport={() => (item.reported ? toast.info("You have already reported this reel") : setReportFor(item.id))}
              onOffer={() => item.offer && setOfferId(item.offer.id)}
              onProducts={() => setProductsFor(item)}
            />
          )}
          extraData={`${active}-${muted}-${focused}`}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          windowSize={3}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          removeClippedSubviews
          ListFooterComponent={
            nextOffset !== null ? (
              <View style={[styles.center, { height: 96 }]}>
                <ActivityIndicator color="rgba(255,255,255,0.7)" accessibilityLabel="Loading more reels" />
              </View>
            ) : undefined
          }
        />
      ) : null}

      {/* Top bar: back for a shop's reels, else category chips */}
      <LinearGradient colors={["rgba(0,0,0,0.7)", "transparent"]} style={styles.topBar} pointerEvents="box-none">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, alignItems: "center" }}>
          {shopId ? (
            <Pressable onPress={() => router.push(`/shops/${shopId}`)} style={[styles.topChip, { backgroundColor: "rgba(0,0,0,0.4)", flexDirection: "row", gap: 6 }]}>
              <ArrowLeft size={16} color="#fff" />
              <Txt size={14} weight="600" color="#fff">
                Back to shop
              </Txt>
            </Pressable>
          ) : (
            [{ slug: "", name: "All" }, ...(categories.data ?? [])].map((c) => {
              const on = category === c.slug;
              return (
                <Pressable
                  key={c.slug || "all"}
                  onPress={() => {
                    if (on) return;
                    setLoading(true);
                    setCategory(c.slug);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[styles.topChip, { backgroundColor: on ? "#fff" : "rgba(0,0,0,0.4)" }]}
                >
                  <Txt size={14} weight="600" color={on ? "#000" : "#fff"}>
                    {c.name}
                  </Txt>
                </Pressable>
              );
            })
          )}
          {!point && ready && !shopId ? (
            <Pressable onPress={location.locateMe} style={[styles.topChip, { backgroundColor: colors.primary, flexDirection: "row", gap: 6 }]}>
              <LocateFixed size={16} color={colors.primaryForeground} />
              <Txt size={12} weight="600" color={colors.primaryForeground}>
                Nearby first
              </Txt>
            </Pressable>
          ) : null}
        </ScrollView>
      </LinearGradient>

      <CommentsSheet
        reelId={commentsFor}
        count={commentsReel?.comments ?? 0}
        onClose={() => setCommentsFor(null)}
        onCountChange={(delta) => commentsFor && patchReel(commentsFor, (r) => ({ comments: Math.max(0, r.comments + delta) }))}
      />
      <ReportSheet reelId={reportFor} onClose={() => setReportFor(null)} onReported={(id) => patchReel(id, { reported: true })} />
      <OfferDetailSheet offerId={offerId} onClose={() => setOfferId(null)} />
      <ProductsSheet reel={productsFor} onClose={() => setProductsFor(null)} />
    </View>
  );
}

/** Reels, opened with an optional ?reel=id (a tapped reel first) and ?shop=id (one shop's reels). */
export default function ReelsScreen() {
  const params = useLocalSearchParams<{ reel?: string; shop?: string }>();
  const start = Number(params.reel) || null;
  const shop = Number(params.shop) || null;
  return <ReelFeed key={`${start}-${shop}`} startReel={start} shopId={shop} />;
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  action: { width: 46, height: 46, borderRadius: 23, backgroundColor: "rgba(0,0,0,0.3)", alignItems: "center", justifyContent: "center" },
  actions: { position: "absolute", right: 8, bottom: 24, gap: 12, alignItems: "center", zIndex: 2 },
  info: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, paddingRight: 76, gap: 8 },
  shopLink: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", maxWidth: "100%" },
  shopLogo: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 34, borderRadius: 999, paddingHorizontal: 12, maxWidth: "100%" },
  playBtn: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -32,
    marginTop: -32,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  mute: {
    position: "absolute",
    right: 12,
    top: 64,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  // width/height too: on web a <video> with only inset:0 keeps its natural size.
  video: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  bottomShade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "60%" },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, paddingTop: 10, paddingBottom: 22 },
  topChip: { height: 36, borderRadius: 999, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  textShadow: { textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
