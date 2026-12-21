import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { Clapperboard, Eye, Heart, MessageCircle } from "lucide-react-native";
import { useCallback, useEffect } from "react";
import { Pressable, View } from "react-native";
import { RemoteImage } from "@/components/brand";
import { REEL_GRADIENTS } from "@/components/cards";
import { Fab, ReelStatusBadge } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { EmptyState, ErrorState, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { formatCount, timeAgo } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { Reel } from "@/lib/types";

export default function ShopkeeperReels() {
  const { colors } = useTheme();
  const { data, error, loading, reload } = useApi<Reel[]>("/shopkeeper/reels");
  useFocusEffect(useCallback(() => reload(), [reload]));

  // A new upload is compressed on the server: check again until it is live or failed.
  const processing = data?.some((r) => r.status === "processing");
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(reload, 5000);
    return () => clearInterval(t);
  }, [processing, reload]);

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
        <PageHeader eyebrow="Reels" title="Your reels" description="Short videos of your shop. Customers nearby see them first." />
        {error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !data ? (
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Skeleton height={240} style={{ flex: 1 }} />
            <Skeleton height={240} style={{ flex: 1 }} />
          </View>
        ) : data.length === 0 ? (
          <EmptyState icon={Clapperboard} title="No reels yet" description="Post a 15–60 second video of your best products or a live offer." />
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 70 }}>
            {data.map((r, i) => (
              <Pressable
                key={r.id}
                onPress={() => router.push(`/shopkeeper/reel/${r.id}`)}
                accessibilityRole="button"
                accessibilityLabel={r.caption ?? "Reel"}
                style={{ flexBasis: "47%", flexGrow: 1, maxWidth: 260 }}
              >
                <View style={{ aspectRatio: 9 / 14, borderRadius: 16, overflow: "hidden", backgroundColor: colors.muted }}>
                  <RemoteImage
                    url={r.thumbnail_url}
                    style={{ width: "100%", height: "100%" }}
                    fallback={<LinearGradient colors={REEL_GRADIENTS[i % REEL_GRADIENTS.length]!} style={{ flex: 1 }} />}
                  />
                  <View style={{ position: "absolute", top: 8, left: 8 }}>
                    <ReelStatusBadge status={r.status} />
                  </View>
                  <LinearGradient colors={["transparent", "rgba(0,0,0,0.75)"]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 10, gap: 4 }}>
                    <Txt size={13} weight="600" color="#fff" numberOfLines={2}>
                      {r.caption || "No caption"}
                    </Txt>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <Stat icon={Eye} n={r.views} />
                      <Stat icon={Heart} n={r.likes} />
                      <Stat icon={MessageCircle} n={r.comments} />
                    </View>
                  </LinearGradient>
                </View>
                <Txt size={12} muted style={{ marginTop: 4 }}>
                  {timeAgo(r.created_at)}
                  {r.offer ? ` · ${r.offer.headline}` : ""}
                </Txt>
              </Pressable>
            ))}
          </View>
        )}
      </Screen>
      <Fab label="Post reel" onPress={() => router.push("/shopkeeper/reel/new")} />
    </View>
  );
}

function Stat({ icon: Icon, n }: { icon: typeof Eye; n: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
      <Icon size={12} color="#fff" />
      <Txt size={11} weight="600" color="#fff">
        {formatCount(n)}
      </Txt>
    </View>
  );
}
