import { LinearGradient } from "expo-linear-gradient";
import { Play } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { CategoryIcon, RemoteImage } from "@/components/brand";
import { VideoPlayer } from "@/components/video-player";
import { videoPoster } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { ItemDetail } from "@/lib/types";

/** Every photo, then every video, of the item: a large one and a row of thumbnails to pick from. */
export function ItemGallery({ item }: { item: ItemDetail }) {
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const photos = item.image_urls?.length ? item.image_urls : item.image_url ? [item.image_url] : [];
  const media = [
    ...photos.map((url) => ({ url, thumb: url, kind: "photo" as const })),
    ...(item.video_urls ?? []).map((url) => ({ url, thumb: videoPoster(url), kind: "video" as const })),
  ];
  const current = media[Math.min(index, media.length - 1)];

  return (
    <View style={{ gap: 10 }}>
      <LinearGradient colors={[colors.secondary, colors.muted]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.main}>
        {current?.kind === "video" ? (
          <VideoPlayer key={current.url} url={current.url} style={StyleSheet.absoluteFill} />
        ) : (
          <RemoteImage
            key={current?.url}
            url={current?.url}
            style={StyleSheet.absoluteFill}
            fallback={<CategoryIcon name={item.shop.category?.icon} size={72} color={colors.secondaryForeground} />}
          />
        )}
      </LinearGradient>
      {media.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {media.map((m, i) => (
            <Pressable
              key={m.url}
              onPress={() => setIndex(i)}
              accessibilityRole="button"
              accessibilityLabel={`Show ${m.kind} ${i + 1}`}
              accessibilityState={{ selected: i === index }}
              style={[styles.thumb, { backgroundColor: colors.muted, borderColor: i === index ? colors.primary : "transparent" }]}
            >
              <RemoteImage url={m.thumb} style={StyleSheet.absoluteFill} />
              {m.kind === "video" ? (
                <View style={styles.play}>
                  <Play size={22} color="#fff" fill="#fff" />
                </View>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  main: { aspectRatio: 4 / 3, maxHeight: 420, borderRadius: 24, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  thumb: { width: 68, height: 68, borderRadius: 14, borderWidth: 2, overflow: "hidden" },
  play: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.3)" },
});
