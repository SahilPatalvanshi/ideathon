import { router } from "expo-router";
import { ArrowRight, Bookmark, Clapperboard, Heart, MapPin, Search, Store, TicketPercent } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { CategoryIcon } from "@/components/brand";
import { OfferCard, ReelCard } from "@/components/cards";
import { OfferDetailSheet } from "@/components/offer-detail-sheet";
import { Screen } from "@/components/screen";
import { Button, Card, EmptyState, ErrorState, PageHeader, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { useUser } from "@/lib/auth";
import { CATEGORY_TILES, useTheme } from "@/lib/theme";
import type { CustomerDashboard } from "@/lib/types";

export default function HomeScreen() {
  const { colors, dark } = useTheme();
  const user = useUser();
  const { data, error, loading, reload } = useApi<CustomerDashboard>("/customer/dashboard");
  const [openId, setOpenId] = useState<number | null>(null);

  return (
    <Screen refreshing={loading && Boolean(data)} onRefresh={reload}>
      <PageHeader
        eyebrow="Discover"
        title={`What are you looking for, ${user.full_name.split(" ")[0]}?`}
        description={
          user.area ? (
            <View style={styles.row}>
              <MapPin size={16} color={colors.brand} />
              <Txt muted style={{ flexShrink: 1 }}>
                Showing shops and offers around {user.area}
              </Txt>
            </View>
          ) : (
            "Shops, reels and live offers from around you."
          )
        }
      />

      <Pressable
        onPress={() => router.navigate("/search")}
        accessibilityRole="search"
        style={({ pressed }) => [
          styles.searchBar,
          { backgroundColor: colors.card, borderColor: pressed ? colors.primary + "66" : colors.border },
        ]}
      >
        <Search size={20} color={colors.mutedForeground} />
        <Txt muted numberOfLines={1} style={{ flex: 1 }}>
          Search products and services: kurti, joota, बाल कटवाना…
        </Txt>
      </Pressable>

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <View style={{ gap: 16 }}>
          <View style={styles.grid}>
            {Array.from({ length: 6 }, (_, i) => (
              <View key={i} style={styles.tileCell}>
                <Skeleton height={128} />
              </View>
            ))}
          </View>
          <Skeleton height={220} />
        </View>
      ) : (
        <View style={{ gap: 36 }}>
          <View>
            <SectionTitle title="Browse by category" />
            <View style={styles.grid}>
              {data.categories.map((c) => {
                const tile = CATEGORY_TILES[c.slug];
                const [bg, fg] = tile ? tile[dark ? "dark" : "light"] : [colors.secondary, colors.secondaryForeground];
                return (
                  <View key={c.id} style={styles.tileCell}>
                    <Pressable
                      onPress={() => router.navigate({ pathname: "/nearby", params: { category: c.slug } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${c.name}, ${c.shop_count} shops`}
                      style={({ pressed }) => [styles.tile, { backgroundColor: bg, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
                    >
                      <View style={[styles.tileIcon, { backgroundColor: dark ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.7)" }]}>
                        <CategoryIcon name={c.icon} size={24} color={fg} />
                      </View>
                      <View>
                        <Txt heading size={14} weight="600" color={fg} lineHeight={17}>
                          {c.name}
                        </Txt>
                        <Txt size={12} color={fg} style={{ opacity: 0.8, marginTop: 2 }}>
                          {c.shop_count} {c.shop_count === 1 ? "shop" : "shops"} · {c.kind === "service" ? "Services" : "Products"}
                        </Txt>
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>

          <View>
            <SectionTitle
              title="Live offers near you"
              action={<Button title="See all" iconRight={ArrowRight} variant="ghost" size="sm" onPress={() => router.navigate("/offers")} />}
            />
            {data.featured_offers.length ? (
              <View style={{ gap: 12 }}>
                {data.featured_offers.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} onOpen={() => setOpenId(offer.id)} />
                ))}
              </View>
            ) : (
              <EmptyState icon={TicketPercent} title="No live offers right now" description="Check back soon. Shops add new offers every week." />
            )}
          </View>

          <View>
            <SectionTitle title="Latest reels" />
            {data.recent_reels.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }}>
                {data.recent_reels.map((reel, i) => (
                  <Pressable
                    key={reel.id}
                    style={{ width: 160 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Play reel: ${reel.caption ?? "reel"}`}
                    onPress={() => router.navigate({ pathname: "/reels", params: { reel: String(reel.id) } })}
                  >
                    <ReelCard reel={reel} index={i} />
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <EmptyState icon={Clapperboard} title="No reels yet" description="Shops near you haven't posted reels yet." />
            )}
          </View>

          <View>
            <SectionTitle title="Your saved items" />
            <View style={[styles.row, { gap: 12 }]}>
              {[
                { label: "Shops", value: data.saved_counts.shops, icon: Store },
                { label: "Reels", value: data.saved_counts.reels, icon: Heart },
                { label: "Offers", value: data.saved_counts.offers, icon: Bookmark },
              ].map(({ label, value, icon: Icon }) => (
                <Card key={label} style={{ flex: 1, alignItems: "center", gap: 4 }}>
                  <Icon size={20} color={colors.brand} />
                  <Txt size={24} weight="700">
                    {value}
                  </Txt>
                  <Txt size={12} muted center>
                    Saved {label.toLowerCase()}
                  </Txt>
                </Card>
              ))}
            </View>
          </View>
        </View>
      )}
      <OfferDetailSheet offerId={openId} onClose={() => setOpenId(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    marginBottom: 28,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  tileCell: { width: "50%", padding: 6 },
  tile: { minHeight: 128, borderRadius: 18, padding: 16, justifyContent: "space-between", gap: 12 },
  tileIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
