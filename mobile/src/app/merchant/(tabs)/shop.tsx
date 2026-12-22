import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Clock, MapPin, Package, Pencil, Phone, Plus, Store, type LucideIcon } from "lucide-react-native";
import { useCallback } from "react";
import { View } from "react-native";
import { ShopLogo } from "@/components/brand";
import { Screen } from "@/components/screen";
import { MyShopReviews } from "@/components/shop-reviews";
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { useTheme } from "@/lib/theme";
import type { MyShop, ShopReviews } from "@/lib/types";

export default function MyShopScreen() {
  const { data, error, loading, reload } = useApi<MyShop>("/merchant/shop");
  const reviews = useApi<ShopReviews>(data ? "/merchant/shop/reviews" : null);
  const reloadReviews = reviews.reload;
  const refresh = useCallback(() => {
    reload();
    reloadReviews();
  }, [reload, reloadReviews]);
  useFocusEffect(refresh);

  if (error?.status === 404) {
    return (
      <Screen>
        <EmptyState
          icon={Store}
          title="No shop yet"
          description="Set up your shop to appear on the AasPass map."
          action={<Button title="Set up my shop" icon={Plus} onPress={() => router.push("/merchant/setup")} />}
        />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error.message} onRetry={reload} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <Skeleton height={320} />
      </Screen>
    );
  }

  const mapsUrl =
    data.google_maps_url ??
    (data.latitude !== null && data.longitude !== null ? `https://www.google.com/maps?q=${data.latitude},${data.longitude}` : null);

  return (
    <Screen refreshing={loading} onRefresh={refresh}>
      <PageHeader eyebrow="My shop" title={data.name} description={data.category?.name ?? undefined} />
      <View style={{ gap: 14 }}>
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <ShopLogo logoUrl={data.logo_url} icon={data.category?.icon} size={60} />
            <View style={{ flex: 1 }}>
              <Txt heading size={18} weight="700">{data.name}</Txt>
              <Txt size={13} muted>{data.area}</Txt>
            </View>
          </View>
          {data.description ? <Txt size={14}>{data.description}</Txt> : null}
          <Info icon={MapPin} text={data.address} />
          {data.opening_hours ? <Info icon={Clock} text={data.opening_hours} /> : null}
          {data.phone ? <Info icon={Phone} text={data.phone} /> : null}
          <Info icon={Package} text={`${data.item_count} products or services in the catalog`} />
        </Card>
        <Button title="Edit shop details" icon={Pencil} onPress={() => router.push("/merchant/setup")} />
        {mapsUrl ? (
          <Button title="Open in maps" icon={MapPin} variant="outline" onPress={() => void WebBrowser.openBrowserAsync(mapsUrl)} />
        ) : null}
        <MyShopReviews data={reviews.data} error={reviews.error} reload={reloadReviews} />
      </View>
    </Screen>
  );
}

function Info({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
      <Icon size={16} color={colors.mutedForeground} style={{ marginTop: 2 }} />
      <Txt size={14} style={{ flex: 1, color: colors.foreground }}>{text}</Txt>
    </View>
  );
}
