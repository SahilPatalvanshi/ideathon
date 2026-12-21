import { router, useFocusEffect } from "expo-router";
import { EyeOff, Package, Search } from "lucide-react-native";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { RemoteImage } from "@/components/brand";
import { Fab, ListRow } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { Badge, Card, EmptyState, ErrorState, Field, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi, useDebounced } from "@/hooks/use-api";
import { useTheme } from "@/lib/theme";
import type { CatalogItem } from "@/lib/types";

export default function CatalogScreen() {
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const q = useDebounced(query.trim(), 350);
  const { data, error, loading, reload } = useApi<CatalogItem[]>(q.length >= 2 ? `/shopkeeper/catalog?q=${encodeURIComponent(q)}` : "/shopkeeper/catalog");
  useFocusEffect(useCallback(() => reload(), [reload]));
  const noShop = error?.status === 404;

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
        <PageHeader eyebrow="Catalog" title="Products & services" description="What customers see on your shop page, with prices and details." />
        {noShop ? (
          <EmptyState icon={Package} title="Set up your shop first" description="Your catalog belongs to your shop. Set it up from the Dashboard." />
        ) : (
          <View style={{ gap: 14 }}>
            <Field
              label="Search your catalog"
              value={query}
              onChangeText={setQuery}
              placeholder="Name, tag, any language"
              right={<Search size={16} color={colors.mutedForeground} />}
            />
            {error && !data ? (
              <ErrorState message={error.message} onRetry={reload} />
            ) : !data ? (
              <View style={{ gap: 10 }}>
                <Skeleton height={64} />
                <Skeleton height={64} />
              </View>
            ) : data.length === 0 ? (
              <EmptyState
                icon={Package}
                title={q ? "Nothing matches" : "Your catalog is empty"}
                description={q ? "Try another word." : "Add the things you sell or the services you offer."}
              />
            ) : (
              <Card padded={false} style={{ overflow: "hidden", marginBottom: 70 }}>
                {data.map((item, i) => (
                  <ListRow
                    key={item.id}
                    left={
                      <RemoteImage
                        url={item.image_url}
                        style={{ width: 48, height: 48, borderRadius: 12 }}
                        fallback={
                          <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }}>
                            <Package size={20} color={colors.secondaryForeground} />
                          </View>
                        }
                      />
                    }
                    title={item.name}
                    subtitle={[item.price_label, item.details.length ? `${item.details.length} detail rows` : null].filter(Boolean).join(" · ")}
                    right={!item.is_visible ? <Badge label="Hidden" color={colors.mutedForeground} background={colors.muted} /> : null}
                    onPress={() => router.push(`/shopkeeper/item/${item.id}`)}
                    last={i === data.length - 1}
                  />
                ))}
              </Card>
            )}
            {data?.some((i) => !i.is_visible) ? (
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" }}>
                <EyeOff size={14} color={colors.mutedForeground} />
                <Txt size={12} muted>Hidden items are not shown to customers.</Txt>
              </View>
            ) : null}
          </View>
        )}
      </Screen>
      {!noShop ? <Fab label="Add item" onPress={() => router.push("/shopkeeper/item/new")} /> : null}
    </View>
  );
}
