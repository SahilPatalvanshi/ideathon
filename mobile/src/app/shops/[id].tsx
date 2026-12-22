import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, Clapperboard, Clock, ImageOff, MapPin, Navigation, Package, Phone, Store, TicketPercent } from "lucide-react-native";
import { Rating } from "@/components/rating";
import { ShopReviews } from "@/components/shop-reviews";
import { SaveButton } from "@/components/save-button";
import { SavedIcon } from "@/components/saved-icon";
import { useMemo, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppHeader } from "@/components/app-header";
import { ChatButton } from "@/components/chat-button";
import { OfferTypeIcon, RemoteImage, ShopLogo } from "@/components/brand";
import { ReelCard } from "@/components/cards";
import { OfferDetailSheet } from "@/components/offer-detail-sheet";
import { Screen } from "@/components/screen";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, EmptyState, ErrorState, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { lastLocation } from "@/hooks/use-location";
import { api, post } from "@/lib/api";
import { endsLabel, formatDay, formatDistance } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { CatalogItem, CustomerCatalog, Offer, Reel, ShopProfile } from "@/lib/types";

function ShopOfferCard({ offer, onOpen }: { offer: Offer; onOpen: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onOpen}
      // The card holds the Save button; a <button> inside a <button> is invalid HTML on web.
      accessibilityRole={Platform.OS === "web" ? undefined : "button"}
      style={({ pressed }) => [styles.offerCard, { backgroundColor: colors.card, borderColor: pressed ? colors.primary + "66" : colors.border }]}
    >
      <LinearGradient colors={colors.cover} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.offerCover}>
        <RemoteImage url={offer.image_url} style={StyleSheet.absoluteFill} fallback={<OfferTypeIcon name={offer.type_icon} size={40} color="rgba(255,255,255,0.8)" />} />
        <View style={[styles.coverBadge, { left: 12, backgroundColor: "#fff" }]}>
          <Txt size={14} weight="800" color={colors.offerText}>
            {offer.discount_percent ? `${offer.discount_percent}% OFF` : offer.headline}
          </Txt>
        </View>
        <View style={[styles.coverBadge, { right: 12, backgroundColor: "#16a34a" }]}>
          <Txt size={12} weight="700" color="#fff">
            Active offer
          </Txt>
        </View>
      </LinearGradient>
      <View style={{ padding: 16, gap: 4 }}>
        <View style={styles.row}>
          <Txt weight="600" style={{ flex: 1 }}>
            {offer.title}
          </Txt>
          <SaveButton path={`/customer/offers/${offer.id}/save`} name={offer.title} initial={Boolean(offer.is_saved)} style={{ marginVertical: -10, marginRight: -10 }} />
        </View>
        {offer.description || offer.summary ? (
          <Txt size={14} muted numberOfLines={2}>
            {offer.description || offer.summary}
          </Txt>
        ) : null}
        <View style={[styles.row, { marginTop: 6 }]}>
          <CalendarDays size={14} color={colors.mutedForeground} />
          <Txt size={12} muted style={{ flex: 1 }}>
            {formatDay(offer.start_date)} – {formatDay(offer.end_date)} · {endsLabel(offer.end_date)}
          </Txt>
        </View>
      </View>
    </Pressable>
  );
}

function CatalogCard({ item }: { item: CatalogItem }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push(`/items/${item.id}`)}
      accessibilityRole="link"
      style={({ pressed }) => [styles.itemCard, { backgroundColor: colors.card, borderColor: pressed ? colors.primary + "66" : colors.border }]}
    >
      <RemoteImage
        url={item.image_url}
        style={styles.itemImg}
        fallback={
          <View style={[styles.itemImg, { backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" }]}>
            <ImageOff size={20} color={colors.mutedForeground} />
          </View>
        }
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12 }}>
          <Txt weight="600" style={{ flexShrink: 1 }}>
            {item.name}
          </Txt>
          <Txt heading weight="700" color={colors.primary}>
            {item.price_label}
          </Txt>
        </View>
        {item.description ? (
          <Txt size={14} muted style={{ marginTop: 4 }}>
            {item.description}
          </Txt>
        ) : null}
        {item.details.length > 0 ? (
          <View style={{ marginTop: 8, gap: 4 }}>
            {item.details.map((r, i) => (
              <View key={i} style={{ flexDirection: "row", gap: 12 }}>
                <Txt size={14} muted>
                  {r.title}
                </Txt>
                <Txt size={14} weight="500" style={{ flex: 1 }}>
                  {r.details}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function CatalogList({ shopId, kind }: { shopId: string; kind: "product" | "service" }) {
  const catalog = useApi<CustomerCatalog>(`/customer/shops/${shopId}/catalog`);
  const title = (catalog.data?.kind ?? kind) === "service" ? "Services" : "Products";
  return (
    <View>
      <SectionTitle title={title} />
      {catalog.error ? (
        <ErrorState message={catalog.error.message} onRetry={catalog.reload} />
      ) : !catalog.data ? (
        <Skeleton height={160} />
      ) : catalog.data.items.length === 0 ? (
        <EmptyState icon={Package} title={`No ${title.toLowerCase()} listed yet`} description="This shop hasn't listed anything yet. Visit or call to ask." />
      ) : (
        <View style={{ gap: 12 }}>
          {catalog.data.items.map((item) => (
            <CatalogCard key={item.id} item={item} />
          ))}
        </View>
      )}
    </View>
  );
}

export default function ShopScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const here = useMemo(() => lastLocation(), []);
  const q = here ? `?latitude=${here.latitude}&longitude=${here.longitude}` : "";
  const profile = useApi<ShopProfile>(`/customer/shops/${id}${q}`);
  const offers = useApi<Offer[]>(`/customer/shops/${id}/offers`);
  const reels = useApi<Reel[]>(`/customer/shops/${id}/reels`);
  const [openOffer, setOpenOffer] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.navigate("/nearby"));

  const shop = profile.data;

  async function toggleSave() {
    if (!shop) return;
    setSaving(true);
    try {
      const res = shop.is_saved
        ? await api<{ saved: boolean }>(`/customer/shops/${shop.id}/save`, { method: "DELETE" })
        : await post<{ saved: boolean }>(`/customer/shops/${shop.id}/save`);
      profile.setData((p) => (p ? { ...p, is_saved: res.saved } : p));
      toast.success(res.saved ? "Shop saved" : "Removed from saved");
    } catch {
      toast.error("Couldn't update. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  let body: React.ReactNode;
  if (profile.error) {
    body =
      profile.error.status === 404 ? (
        <EmptyState
          icon={Store}
          title="Shop not found"
          description="This shop may have closed or the link is wrong."
          action={<Button title="Back to Nearby" onPress={() => router.navigate("/nearby")} />}
        />
      ) : (
        <ErrorState message={profile.error.message} onRetry={profile.reload} />
      );
  } else if (!shop) {
    body = <Skeleton height={380} />;
  } else {
    const distance = formatDistance(shop.distance_m);
    body = (
      <View style={{ gap: 32 }}>
        <View>
          <LinearGradient colors={colors.cover} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover}>
            <RemoteImage url={shop.cover_url} style={StyleSheet.absoluteFill} />
          </LinearGradient>
          <View style={{ paddingHorizontal: 8, marginTop: -44, gap: 12 }}>
            <View style={{ borderWidth: 4, borderColor: colors.background, borderRadius: 26, alignSelf: "flex-start" }}>
              <ShopLogo logoUrl={shop.logo_url} icon={shop.category?.icon} size={80} />
            </View>
            <View>
              <Txt heading size={26} weight="700">
                {shop.name}
              </Txt>
              <View style={[styles.row, { flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 6 }]}>
                {shop.category ? <Badge label={shop.category.name} /> : null}
                <Rating value={shop.rating} count={shop.rating_count} />
                {distance ? (
                  <View style={styles.row}>
                    <Navigation size={14} color={colors.map} />
                    <Txt size={14} weight="600" color={colors.map}>
                      {distance} away
                    </Txt>
                  </View>
                ) : null}
                <Txt size={14} muted>
                  {shop.active_offer_count} active {shop.active_offer_count === 1 ? "offer" : "offers"}
                </Txt>
              </View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {shop.directions_url ? (
                <Button title="Open in Google Maps" icon={Navigation} variant="map" size="lg" onPress={() => Linking.openURL(shop.directions_url!)} />
              ) : null}
              <Button
                title={shop.is_saved ? "Saved" : "Save shop"}
                variant={shop.is_saved ? "secondary" : "outline"}
                size="lg"
                disabled={saving}
                onPress={() => void toggleSave()}
                icon={SavedIcon}
                iconColor={shop.is_saved ? colors.brand : undefined}
                iconFill={shop.is_saved ? colors.brand : undefined}
              />
            </View>
          </View>
        </View>

        <View style={{ gap: 14 }}>
          <Txt muted>{shop.description || "This shop hasn't added a description yet."}</Txt>
          <Card style={{ gap: 12 }}>
            <View style={styles.detail}>
              <MapPin size={16} color={colors.brand} />
              <Txt size={14} style={{ flex: 1 }} accessibilityLabel={`Address: ${shop.address}`}>
                {shop.address}
              </Txt>
            </View>
            {shop.opening_hours ? (
              <View style={styles.detail}>
                <Clock size={16} color={colors.brand} />
                <Txt size={14} style={{ flex: 1 }}>
                  {shop.opening_hours}
                </Txt>
              </View>
            ) : null}
            {shop.phone ? (
              <View style={styles.detail}>
                <Phone size={16} color={colors.brand} />
                <Txt size={14} weight="600" color={colors.primary} accessibilityRole="link" onPress={() => Linking.openURL(`tel:${shop.phone}`)}>
                  {shop.phone}
                </Txt>
              </View>
            ) : null}
          </Card>
        </View>

        <CatalogList shopId={String(shop.id)} kind={shop.category?.kind ?? "product"} />

        <View>
          <SectionTitle title="Active offers" />
          {offers.error ? (
            <ErrorState message={offers.error.message} onRetry={offers.reload} />
          ) : !offers.data ? (
            <Skeleton height={220} />
          ) : offers.data.length === 0 ? (
            <EmptyState icon={TicketPercent} title="No live offers right now" description="Save the shop to find it again when new offers start." />
          ) : (
            <View style={{ gap: 14 }}>
              {offers.data.map((o) => (
                <ShopOfferCard key={o.id} offer={o} onOpen={() => setOpenOffer(o.id)} />
              ))}
            </View>
          )}
        </View>

        <View>
          <SectionTitle title="Reels" />
          {reels.error ? (
            <ErrorState message={reels.error.message} onRetry={reels.reload} />
          ) : !reels.data ? (
            <Skeleton height={250} />
          ) : reels.data.length === 0 ? (
            <EmptyState icon={Clapperboard} title="No reels yet" description="This shop hasn't posted any reels." />
          ) : (
            <View style={styles.reelGrid}>
              {reels.data.map((r, i) => (
                <View key={r.id} style={styles.reelCell}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Play reel: ${r.caption ?? "reel"}`}
                    onPress={() => router.navigate({ pathname: "/reels", params: { shop: String(shop.id), reel: String(r.id) } })}
                  >
                    <ReelCard reel={r} index={i} showShop={false} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        <ShopReviews
          shopId={shop.id}
          onChange={(rating, count) => profile.setData((p) => (p ? { ...p, rating, rating_count: count } : p))}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader back={back} />
      <Screen refreshing={profile.loading && Boolean(shop)} onRefresh={profile.reload}>
        {body}
      </Screen>
      <ChatButton bottom={insets.bottom + 16} />
      <OfferDetailSheet offerId={openOffer} onClose={() => setOpenOffer(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  cover: { height: 170, borderRadius: 20, overflow: "hidden" },
  detail: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  itemCard: { flexDirection: "row", gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  itemImg: { width: 80, height: 80, borderRadius: 14, overflow: "hidden" },
  offerCard: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  offerCover: { aspectRatio: 16 / 9, alignItems: "center", justifyContent: "center" },
  coverBadge: { position: "absolute", top: 12, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  reelGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  reelCell: { width: "50%", padding: 6 },
});
