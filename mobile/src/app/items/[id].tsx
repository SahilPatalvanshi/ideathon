import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronRight, MapPin, PackageX } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppHeader } from "@/components/app-header";
import { ChatButton } from "@/components/chat-button";
import { CategoryIcon, RemoteImage, ShopLogo } from "@/components/brand";
import { SavedIcon } from "@/components/saved-icon";
import { Screen } from "@/components/screen";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, EmptyState, ErrorState, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { lastLocation } from "@/hooks/use-location";
import { api, post } from "@/lib/api";
import { formatDistance } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { ItemDetail } from "@/lib/types";

function ShopLink({ shop }: { shop: ItemDetail["shop"] }) {
  const { colors } = useTheme();
  const distance = formatDistance(shop.distance_m);
  const where = [shop.area, distance && `${distance} away`].filter(Boolean).join(" · ");
  return (
    <Pressable
      onPress={() => router.push(`/shops/${shop.id}`)}
      accessibilityRole="link"
      accessibilityLabel={`${shop.name}, shop details`}
      style={({ pressed }) => [styles.shop, { backgroundColor: colors.card, borderColor: pressed ? colors.primary + "66" : colors.border }]}
    >
      <ShopLogo logoUrl={shop.logo_url} icon={shop.category?.icon} size={56} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt heading size={18} weight="700">
          {shop.name}
        </Txt>
        {shop.category ? (
          <Txt size={14} muted>
            {shop.category.name}
          </Txt>
        ) : null}
        {where ? (
          <View style={styles.row}>
            <MapPin size={14} color={colors.mutedForeground} />
            <Txt size={14} muted style={{ flexShrink: 1 }}>
              {where}
            </Txt>
          </View>
        ) : null}
      </View>
      <ChevronRight size={22} color={colors.primary} />
    </Pressable>
  );
}

/** One product or service; below it, the shop that sells it (spec 012). */
export default function ItemScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const here = useMemo(() => lastLocation(), []);
  const point = here ? `?latitude=${here.latitude}&longitude=${here.longitude}` : "";
  const { data: item, setData, error, loading, reload } = useApi<ItemDetail>(`/customer/items/${encodeURIComponent(id)}${point}`);
  const [saving, setSaving] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.navigate("/search"));

  async function toggleSave() {
    if (!item) return;
    setSaving(true);
    try {
      const path = `/customer/items/${item.id}/save`;
      const res = item.is_saved ? await api<{ saved: boolean }>(path, { method: "DELETE" }) : await post<{ saved: boolean }>(path);
      setData((p) => (p ? { ...p, is_saved: res.saved } : p));
      toast.success(res.saved ? "Saved" : "Removed from saved");
    } catch {
      toast.error("Couldn't update. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  let body: React.ReactNode;
  if (error) {
    // 422: the link has something that is not a number.
    body =
      error.status === 404 || error.status === 422 ? (
        <EmptyState
          icon={PackageX}
          title="Product not found"
          description="The shop may have removed it, or the link is wrong."
          action={<Button title="Back to search" onPress={() => router.navigate("/search")} />}
        />
      ) : (
        <ErrorState message={error.message} onRetry={reload} />
      );
  } else if (!item) {
    body = <Skeleton height={380} />;
  } else {
    body = (
      <View style={{ gap: 32 }}>
        <View style={{ gap: 16 }}>
          <LinearGradient colors={[colors.secondary, colors.muted]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.photo}>
            <RemoteImage
              url={item.image_url}
              style={StyleSheet.absoluteFill}
              fallback={<CategoryIcon name={item.shop.category?.icon} size={72} color={colors.secondaryForeground} />}
            />
          </LinearGradient>
          <Badge label={item.kind === "service" ? "Service" : "Product"} />
          <View style={{ gap: 4 }}>
            <Txt heading size={26} weight="700" accessibilityRole="header">
              {item.name}
            </Txt>
            <Txt heading size={26} weight="700" color={colors.primary}>
              {item.price_label}
            </Txt>
          </View>
          {item.description ? <Txt muted>{item.description}</Txt> : null}
          {item.details.length > 0 ? (
            <Card style={{ gap: 12 }}>
              {item.details.map((r, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 16 }}>
                  <Txt size={14} muted style={{ flex: 2 }}>
                    {r.title}
                  </Txt>
                  <Txt size={14} weight="500" style={{ flex: 3 }}>
                    {r.details}
                  </Txt>
                </View>
              ))}
            </Card>
          ) : null}
          <Button
            title={item.is_saved ? "Saved" : "Save"}
            variant={item.is_saved ? "secondary" : "outline"}
            size="lg"
            disabled={saving}
            onPress={() => void toggleSave()}
            icon={SavedIcon}
            iconColor={item.is_saved ? colors.brand : undefined}
            iconFill={item.is_saved ? colors.brand : undefined}
          />
        </View>
        <View>
          <SectionTitle title="Shop" />
          <ShopLink shop={item.shop} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader back={back} />
      <Screen refreshing={loading && Boolean(item)} onRefresh={reload}>
        {body}
      </Screen>
      <ChatButton bottom={insets.bottom + 16} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  photo: { aspectRatio: 4 / 3, maxHeight: 420, borderRadius: 24, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  shop: { flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderRadius: 20, padding: 16 },
});
