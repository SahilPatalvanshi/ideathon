import { router, useLocalSearchParams } from "expo-router";
import {
  ArrowRight,
  Clock,
  Crosshair,
  LocateFixed,
  MapPin,
  MapPinOff,
  Navigation,
  RefreshCw,
  SearchX,
  TicketPercent,
  X,
} from "lucide-react-native";
import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { AreaPicker } from "@/components/area-picker";
import { RemoteImage, ShopLogo } from "@/components/brand";
import type { MapState } from "@/components/map/map-html";
import { ShopsMap } from "@/components/map/shops-map";
import { SelectField } from "@/components/sheet";
import { Button, ErrorState, IconButton, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { locationMessage, useLocation } from "@/hooks/use-location";
import { Rating } from "@/components/rating";
import { DEFAULT_RADIUS, OFFER_FILTERS, RADIUS_OPTIONS, type OfferFilter } from "@/lib/constants";
import { catalogLine, endsLabel, formatDistance } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { Category, NearbyShop, NearbyShopPage } from "@/lib/types";

function ShopRow({ shop, selected, onSelect }: { shop: NearbyShop; selected: boolean; onSelect: () => void }) {
  const { colors } = useTheme();
  const distance = formatDistance(shop.distance_m);
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.shopRow,
        {
          backgroundColor: pressed ? colors.accent : colors.card,
          borderColor: selected ? colors.map : colors.border,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <ShopLogo logoUrl={shop.logo_url} icon={shop.category?.icon} size={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="600" numberOfLines={1}>
          {shop.name}
        </Txt>
        <Txt size={12} muted numberOfLines={1}>
          {[shop.category?.name, shop.area].filter(Boolean).join(" · ")}
        </Txt>
        {shop.best_offer ? (
          <View style={[styles.offerPill, { backgroundColor: colors.pinkBadge }]}>
            <Txt size={11} weight="700" color={colors.pinkText} numberOfLines={1}>
              {shop.max_discount ? `${shop.max_discount}% OFF` : shop.best_offer.headline}
              {shop.active_offer_count > 1 ? ` · ${shop.active_offer_count} offers` : ""}
            </Txt>
          </View>
        ) : (
          <Txt size={11} muted style={{ marginTop: 4 }}>
            {catalogLine(shop) ?? "No products listed yet"}
          </Txt>
        )}
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        {distance ? (
          <Txt size={14} weight="600" color={colors.map}>
            {distance}
          </Txt>
        ) : null}
        {shop.rating !== null ? <Rating value={shop.rating} count={shop.rating_count} size={12} /> : null}
      </View>
    </Pressable>
  );
}

/** For a shop without a live offer: what it sells, with a few product photos when it has them. */
function ShopCatalogPeek({ shop }: { shop: NearbyShop }) {
  const { colors } = useTheme();
  const line = catalogLine(shop);
  return (
    <View style={[styles.best, { backgroundColor: colors.muted, borderColor: "transparent" }]}>
      <Txt size={14} weight={line ? "600" : undefined} muted={!line}>
        {line ?? "No products listed yet"}
      </Txt>
      {shop.item_photos.length ? (
        <View style={styles.photos}>
          {shop.item_photos.map((p) => (
            <View key={p.id} accessible accessibilityRole="image" accessibilityLabel={p.name}>
              <RemoteImage url={p.image_url} style={styles.photo} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** The card shown when a pin (or a list row) is picked. */
function ShopPreview({ shop, onClose }: { shop: NearbyShop; onClose: () => void }) {
  const { colors } = useTheme();
  const distance = formatDistance(shop.distance_m);
  const best = shop.best_offer;
  return (
    <View style={[styles.preview, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <IconButton icon={X} label="Close shop preview" onPress={onClose} size={36} iconSize={18} style={styles.previewClose} />
      <View style={{ flexDirection: "row", gap: 12, paddingRight: 32 }}>
        <ShopLogo logoUrl={shop.logo_url} icon={shop.category?.icon} size={56} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt heading size={16} weight="700" numberOfLines={1}>
            {shop.name}
          </Txt>
          <View style={[styles.row, { flexWrap: "wrap", columnGap: 8 }]}>
            {shop.category ? (
              <Txt size={14} muted>
                {shop.category.name}
              </Txt>
            ) : null}
            <Rating value={shop.rating} count={shop.rating_count} />
            {distance ? (
              <View style={styles.row}>
                <Navigation size={13} color={colors.map} />
                <Txt size={14} weight="600" color={colors.map}>
                  {distance} away
                </Txt>
              </View>
            ) : null}
          </View>
          <View style={[styles.row, { alignItems: "flex-start", marginTop: 2 }]}>
            <MapPin size={13} color={colors.mutedForeground} style={{ marginTop: 2 }} />
            <Txt size={12} muted numberOfLines={2} style={{ flex: 1 }}>
              {shop.address}
            </Txt>
          </View>
        </View>
      </View>

      {best ? (
        <View style={[styles.best, { backgroundColor: colors.pinkSoft, borderColor: colors.pinkBorder }]}>
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <View style={[styles.row, { flexShrink: 1 }]}>
              <TicketPercent size={14} color={colors.pinkText} />
              <Txt size={12} weight="600" color={colors.pinkText}>
                {shop.active_offer_count} active {shop.active_offer_count === 1 ? "offer" : "offers"}
                {shop.active_offer_count > 1 ? " · best one" : ""}
              </Txt>
            </View>
            {best.discount_percent !== null ? (
              <View style={[styles.discount, { backgroundColor: colors.primary }]}>
                <Txt size={14} weight="800" color={colors.primaryForeground}>
                  {best.discount_percent}% OFF
                </Txt>
              </View>
            ) : null}
          </View>
          <Txt size={14} weight="600" numberOfLines={2} style={{ marginTop: 6 }}>
            {best.title}
          </Txt>
          {best.discount_percent === null ? (
            <Txt size={12} weight="700" color={colors.pinkText}>
              {best.headline}
            </Txt>
          ) : null}
          <View style={[styles.row, { marginTop: 4 }]}>
            <Clock size={13} color={colors.mutedForeground} />
            <Txt size={12} muted>
              {endsLabel(best.end_date)}
            </Txt>
          </View>
        </View>
      ) : (
        <ShopCatalogPeek shop={shop} />
      )}

      <Button title="View shop profile" iconRight={ArrowRight} size="lg" style={{ marginTop: 12 }} onPress={() => router.push(`/shops/${shop.id}`)} />
    </View>
  );
}

export default function NearbyScreen() {
  const { colors, dark } = useTheme();
  const params = useLocalSearchParams<{ category?: string }>();
  const location = useLocation();
  const [category, setCategory] = useState(params.category ?? "");
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [offer, setOffer] = useState<OfferFilter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [recenterKey, setRecenterKey] = useState(0);
  const [mapTouched, setMapTouched] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);

  // A category tile on Home opens this tab with ?category=slug (the tab stays mounted, so follow it).
  const [shownParam, setShownParam] = useState(params.category);
  if (params.category !== shownParam) {
    setShownParam(params.category);
    if (params.category !== undefined) {
      setCategory(params.category);
      setSelectedId(null);
    }
  }

  const categories = useApi<Category[]>("/categories");
  const located = (location.status === "gps" || location.status === "manual") && location.point !== null;

  // Wait for the location answer before the first search, so we don't load twice.
  const path = useMemo(() => {
    if (location.status === "locating" && !location.point) return null;
    const q = new URLSearchParams();
    if (located && location.point) {
      q.set("latitude", String(location.point.latitude));
      q.set("longitude", String(location.point.longitude));
      q.set("radius", String(radius));
    }
    if (category) q.set("category", category);
    if (offer === "active") q.set("has_active_offers", "true");
    else if (offer !== "all") q.set("minimum_discount", offer);
    return `/customer/shops/nearby?${q}`;
  }, [location.status, location.point, located, radius, category, offer]);

  const { data, error, loading, reload } = useApi<NearbyShopPage>(path);
  const shops = useMemo(() => data?.items ?? [], [data]);
  const selected = shops.find((s) => s.id === selectedId) ?? null;

  const filtered = category !== "" || offer !== "all" || radius !== DEFAULT_RADIUS;
  const clearFilters = () => {
    setCategory("");
    setOffer("all");
    setRadius(DEFAULT_RADIUS);
  };
  const closePreview = useCallback(() => setSelectedId(null), []);
  const message = locationMessage(location.status);

  const mapState: MapState = useMemo(
    () => ({
      point: located ? location.point : null,
      radius,
      shops: shops.map((s) => ({
        id: s.id,
        name: s.name,
        latitude: s.latitude,
        longitude: s.longitude,
        distance_m: s.distance_m,
        max_discount: s.max_discount,
        active_offer_count: s.active_offer_count,
        icon: s.category?.icon ?? null,
        category: s.category?.name ?? null,
      })),
      selectedId,
      dark,
      recenterKey,
      pinOffer: colors.pinOffer,
      pinSelected: colors.pinSelected,
    }),
    [located, location.point, radius, shops, selectedId, dark, recenterKey, colors.pinOffer, colors.pinSelected],
  );

  const categoryOptions = useMemo(
    () => [{ value: "", label: "All categories" }, ...(categories.data ?? []).map((c) => ({ value: c.slug, label: c.name }))],
    [categories.data],
  );
  const radiusOptions = RADIUS_OPTIONS.map((r) => ({ value: String(r.value), label: `Within ${r.label}` }));

  return (
    <ScrollView
      ref={scroller}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      scrollEnabled={!mapTouched}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <View>
          <Txt size={14} weight="600" color={colors.brand}>
            Nearby
          </Txt>
          <Txt heading size={26} weight="700">
            Shops around you
          </Txt>
        </View>

        <AreaPicker
          status={location.status}
          point={location.point}
          label={location.label}
          onChoose={location.chooseArea}
          onLocateMe={location.locateMe}
        />

        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <SelectField label="Category" value={category} options={categoryOptions} onChange={setCategory} />
            <SelectField
              label={located ? "Distance" : "Distance (needs location)"}
              value={String(radius)}
              options={radiusOptions}
              onChange={(v) => setRadius(Number(v))}
              disabled={!located}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-end" }}>
            <SelectField label="Offers" value={offer} options={OFFER_FILTERS} onChange={setOffer} />
            {filtered ? <Button title="Clear" icon={X} variant="ghost" onPress={clearFilters} /> : null}
          </View>
        </View>

        {message ? (
          <View style={[styles.warning, { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder }]}>
            <View style={[styles.row, { alignItems: "flex-start", gap: 10 }]}>
              <MapPinOff size={20} color={colors.warningText} />
              <Txt size={14} color={colors.warningText} style={{ flex: 1 }}>
                {message} Showing every shop for now. Press Change above to pick your area
                {location.status === "denied" ? ", or allow location for AasPass in your phone settings and try again." : "."}
              </Txt>
            </View>
            <Button title="Try again" icon={LocateFixed} variant="outline" size="sm" onPress={location.locateMe} style={{ alignSelf: "flex-start" }} />
          </View>
        ) : null}

        <View
          style={[styles.mapBox, { backgroundColor: colors.muted, borderColor: colors.border }]}
          onTouchStart={() => setMapTouched(true)}
          onTouchEnd={() => setMapTouched(false)}
          onTouchCancel={() => setMapTouched(false)}
        >
          <ShopsMap state={mapState} onSelect={setSelectedId} onMapClick={closePreview} />

          <View pointerEvents="box-none" style={styles.mapTop}>
            {loading || location.status === "locating" ? (
              <View style={[styles.mapChip, { backgroundColor: colors.card }]}>
                <ActivityIndicator size="small" color={colors.foreground} />
                <Txt size={14} weight="600">
                  {location.status === "locating" ? "Finding you…" : "Loading shops…"}
                </Txt>
              </View>
            ) : data ? (
              <View style={[styles.mapChip, { backgroundColor: colors.card }]}>
                <Txt size={14} weight="600">
                  {data.total} {data.total === 1 ? "shop" : "shops"}
                </Txt>
              </View>
            ) : null}
            <IconButton
              icon={Crosshair}
              label={located ? "Back to my area" : "Show all shops"}
              onPress={() => setRecenterKey((k) => k + 1)}
              background={colors.card}
              size={40}
              iconSize={18}
              style={styles.shadow}
            />
          </View>

          {data && shops.length === 0 && !loading && !error ? (
            <View pointerEvents="none" style={styles.mapNotice}>
              <View style={[styles.mapChip, { backgroundColor: colors.card }]}>
                <Txt size={14} weight="500">
                  No shops match here. Try a bigger distance.
                </Txt>
              </View>
            </View>
          ) : null}

          {selected ? (
            <View style={styles.previewWrap}>
              <ShopPreview shop={selected} onClose={closePreview} />
            </View>
          ) : null}
        </View>

        <View style={{ gap: 12 }}>
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <Txt heading size={17} weight="700">
              {located ? "Nearest first" : "All shops"}
            </Txt>
            {located && data ? (
              <View style={styles.row}>
                <Navigation size={13} color={colors.map} />
                <Txt size={12} weight="600" color={colors.map}>
                  within {formatDistance(radius)}
                </Txt>
              </View>
            ) : null}
          </View>

          {error ? (
            <ErrorState message={error.message} onRetry={reload} />
          ) : !data ? (
            <View style={{ gap: 8 }}>
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} height={76} />
              ))}
            </View>
          ) : shops.length === 0 ? (
            <View style={[styles.empty, { borderColor: colors.border }]}>
              <SearchX size={24} color={colors.mutedForeground} />
              <Txt weight="600">No shops match</Txt>
              <Txt size={14} muted center>
                {located ? "Try a bigger distance, another category or fewer offer filters." : "Try another category or fewer offer filters."}
              </Txt>
              {filtered ? <Button title="Reset filters" icon={RefreshCw} variant="outline" onPress={clearFilters} /> : null}
            </View>
          ) : (
            <View style={{ gap: 8, opacity: loading ? 0.6 : 1 }}>
              {shops.map((shop) => (
                <ShopRow
                  key={shop.id}
                  shop={shop}
                  selected={shop.id === selectedId}
                  onSelect={() => {
                    setSelectedId(shop.id);
                    scroller.current?.scrollTo({ y: 0, animated: true });
                  }}
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 22, paddingBottom: 48 },
  inner: { width: "100%", maxWidth: 1100, alignSelf: "center", gap: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  warning: { gap: 10, borderWidth: 1, borderRadius: 14, padding: 12 },
  mapBox: { height: 460, borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  mapTop: { position: "absolute", top: 12, right: 12, left: 60, flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  mapChip: { flexDirection: "row", alignItems: "center", gap: 8, height: 40, borderRadius: 999, paddingHorizontal: 14, ...shadowStyle() },
  mapNotice: { position: "absolute", top: 64, left: 12, right: 12, alignItems: "center" },
  shadow: shadowStyle(),
  previewWrap: { position: "absolute", left: 10, right: 10, bottom: 10 },
  preview: { borderWidth: 1, borderRadius: 18, padding: 16, ...shadowStyle() },
  previewClose: { position: "absolute", right: 6, top: 6, zIndex: 1 },
  best: { marginTop: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  photos: { flexDirection: "row", gap: 8, marginTop: 8 },
  photo: { width: 72, height: 72, borderRadius: 10 },
  discount: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  shopRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, padding: 12 },
  offerPill: { marginTop: 4, alignSelf: "flex-start", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, maxWidth: "100%" },
  empty: { alignItems: "center", gap: 8, borderWidth: 1, borderStyle: "dashed", borderRadius: 14, padding: 28 },
});

function shadowStyle() {
  return {
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  };
}
