import { router, useLocalSearchParams } from "expo-router";
import { ImageOff, MapPin, Search, SearchX, Store, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { RemoteImage } from "@/components/brand";
import { Screen } from "@/components/screen";
import { EmptyState, ErrorState, IconButton, PageHeader, Skeleton, Txt } from "@/components/ui";
import { useApi, useDebounced } from "@/hooks/use-api";
import { useLocation } from "@/hooks/use-location";
import { SEARCH_EXAMPLES } from "@/lib/constants";
import { formatDistance } from "@/lib/format";
import { FONTS, useTheme } from "@/lib/theme";
import type { ItemSearchPage, ItemSearchResult } from "@/lib/types";

function ResultCard({ item }: { item: ItemSearchResult }) {
  const { colors } = useTheme();
  const distance = formatDistance(item.distance_m);
  const where = [item.shop.area, distance && `${distance} away`].filter(Boolean).join(" · ");
  return (
    <Pressable
      onPress={() => router.push(`/shops/${item.shop.id}`)}
      accessibilityRole="link"
      style={({ pressed }) => [styles.card, { backgroundColor: colors.card, borderColor: pressed ? colors.primary + "66" : colors.border }]}
    >
      <RemoteImage
        url={item.image_url}
        style={styles.thumb}
        fallback={
          <View style={[styles.thumb, { backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" }]}>
            <ImageOff size={20} color={colors.mutedForeground} />
          </View>
        }
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="600">{item.name}</Txt>
        <Txt heading size={18} weight="700" color={colors.primary}>
          {item.price_label}
        </Txt>
        <View style={[styles.row, { marginTop: 4, flexWrap: "wrap", columnGap: 12 }]}>
          <View style={styles.row}>
            <Store size={14} color={colors.foreground} />
            <Txt size={12} weight="500">
              {item.shop.name}
            </Txt>
          </View>
          {where ? (
            <View style={styles.row}>
              <MapPin size={14} color={colors.mutedForeground} />
              <Txt size={12} muted>
                {where}
              </Txt>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Search products and services at nearby shops, in English, Hindi, Gujarati, Hinglish or Gujlish (spec 014). */
export default function SearchScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(params.q ?? "");
  const q = useDebounced(query.trim(), 350);
  const location = useLocation();

  let path: string | null = null;
  if (q.length >= 2) {
    const sp = new URLSearchParams({ q });
    if (location.point) {
      sp.set("latitude", String(location.point.latitude));
      sp.set("longitude", String(location.point.longitude));
    }
    path = `/customer/search/items?${sp}`;
  }
  const { data, error, loading, reload } = useApi<ItemSearchPage>(path);

  return (
    <Screen>
      <PageHeader
        eyebrow="Search"
        title="Find it nearby"
        description="Type in any language: English, Hindi, Gujarati, Hinglish or Gujlish. Spelling mistakes are fine."
      />

      <View style={{ marginBottom: 12 }}>
        <Search size={20} color={colors.mutedForeground} style={styles.searchIcon} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus
          returnKeyType="search"
          maxLength={60}
          autoCorrect={false}
          placeholder="kurti, joota, बाल कटवाना, ચંપલ…"
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Search products and services"
          style={[
            styles.input,
            { backgroundColor: colors.card, borderColor: colors.input, color: colors.foreground, fontFamily: FONTS.body["400"] },
          ]}
        />
        {query ? (
          <IconButton icon={X} label="Clear search" onPress={() => setQuery("")} style={styles.clear} iconSize={20} />
        ) : null}
      </View>

      <View style={[styles.row, { marginBottom: 22 }]}>
        <MapPin size={14} color={colors.mutedForeground} />
        <Txt size={12} muted>
          {location.status === "locating"
            ? "Finding your location…"
            : location.point
              ? `Nearest shops first${location.label ? `, from ${location.label}` : ""}`
              : "Location is off, so results are not sorted by distance."}
        </Txt>
      </View>

      {q.length < 2 ? (
        <View>
          <Txt size={14} weight="600" style={{ marginBottom: 12 }}>
            Try searching for
          </Txt>
          <View style={styles.chips}>
            {SEARCH_EXAMPLES.map((ex) => (
              <Pressable
                key={ex}
                onPress={() => setQuery(ex)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.example, { backgroundColor: colors.card, borderColor: pressed ? colors.primary : colors.border }]}
              >
                <Txt size={14} weight="500">
                  {ex}
                </Txt>
              </Pressable>
            ))}
          </View>
          {query.trim().length === 1 ? (
            <Txt size={14} muted style={{ marginTop: 16 }}>
              Type at least 2 letters.
            </Txt>
          ) : null}
        </View>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data || (loading && data.query !== q) ? (
        <View style={{ gap: 12 }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={96} />
          ))}
        </View>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No products or services found"
          description={`Nothing nearby matches "${data.query}". Try another word, or the name in Hindi or Gujarati.`}
        />
      ) : (
        <View>
          <Txt size={14} muted style={{ marginBottom: 12 }}>
            {data.total} {data.total === 1 ? "result" : "results"} for “{data.query}”
          </Txt>
          <View style={{ gap: 12 }}>
            {data.items.map((item) => (
              <ResultCard key={item.id} item={item} />
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  card: { flexDirection: "row", gap: 12, borderWidth: 1, borderRadius: 18, padding: 16 },
  thumb: { width: 64, height: 64, borderRadius: 12, overflow: "hidden" },
  input: { height: 52, borderWidth: 1, borderRadius: 18, paddingLeft: 48, paddingRight: 48, fontSize: 16 },
  searchIcon: { position: "absolute", left: 16, top: 16, zIndex: 1 },
  clear: { position: "absolute", right: 4, top: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  example: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderRadius: 999, paddingHorizontal: 16 },
});
