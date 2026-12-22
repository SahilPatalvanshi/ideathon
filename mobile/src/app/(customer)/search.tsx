import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ChevronDown, ChevronUp, History, ImageOff, MapPin, Search, SearchX, SlidersHorizontal, Store, X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { CategoryIcon, RemoteImage } from "@/components/brand";
import { OfferCard } from "@/components/cards";
import { OfferDetailSheet } from "@/components/offer-detail-sheet";
import { Screen } from "@/components/screen";
import { SearchFilterPanel } from "@/components/search-filters";
import { Rating } from "@/components/rating";
import { Button, Chip, EmptyState, ErrorState, IconButton, PageHeader, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi, useDebounced } from "@/hooks/use-api";
import { useLocation } from "@/hooks/use-location";
import { SEARCH_EXAMPLES } from "@/lib/constants";
import { formatDistance } from "@/lib/format";
import { addRecentSearch, clearRecentSearches, readRecentSearches } from "@/lib/recent-searches";
import { filterCount, filtersForTab, NO_FILTERS, readFilters, searchPaths, type SearchFilters, type SearchTab } from "@/lib/search-filters";
import { CATEGORY_TILES, FONTS, useTheme } from "@/lib/theme";
import type { Category, ItemSearchPage, ItemSearchResult, OfferSearchPage, OfferType } from "@/lib/types";


function ResultCard({ item, query }: { item: ItemSearchResult; query: string }) {
  const { colors } = useTheme();
  const distance = formatDistance(item.distance_m);
  const where = [item.shop.area, distance && `${distance} away`].filter(Boolean).join(" · ");
  return (
    <Pressable
      onPress={() => {
        void addRecentSearch(query);
        router.push(`/items/${item.id}`);
      }}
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
          {item.shop_rating_count > 0 ? <Rating value={item.shop_rating} count={item.shop_rating_count} size={12} /> : null}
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

/** On All, when one search fails and the other still has results to show. */
function PartFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View accessibilityRole="alert" style={{ gap: 8, alignItems: "flex-start" }}>
      <Txt size={14}>Couldn&apos;t load {what}.</Txt>
      <Button title="Try again" variant="outline" onPress={onRetry} />
    </View>
  );
}

function ResultCount({ shown, total, query }: { shown: number; total: number; query: string }) {
  return (
    <Txt size={14} muted style={{ marginBottom: 12 }}>
      {shown < total ? `First ${shown} of ${total} results` : `${total} ${total === 1 ? "result" : "results"}`} for “{query}”
    </Txt>
  );
}

/** Search products, services and live offers, with filters (specs 008, 012 and 013). */
export default function SearchScreen() {
  const params = useLocalSearchParams<SearchParams>();
  // This tab stays open in the background; "See all" in the chat starts it over with its own search.
  return <SearchView key={params.from ?? ""} params={params} />;
}

type SearchParams = { q?: string; tab?: string; filters?: string; from?: string };

function SearchView({ params }: { params: SearchParams }) {
  const { colors, dark } = useTheme();
  const [query, setQuery] = useState(params.q ?? "");
  const q = useDebounced(query.trim(), 350);
  const [tab, setTab] = useState<SearchTab>(params.tab === "items" || params.tab === "offers" ? params.tab : "all");
  const [filters, setFilters] = useState<SearchFilters>(() => readFilters(params.filters));
  const [panel, setPanel] = useState(false);
  const [openOffer, setOpenOffer] = useState<number | null>(null);
  const location = useLocation();

  // Opened from the search button: ready to type, unless coming back to results.
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const empty = useRef(!params.q);
  useFocusEffect(
    useCallback(() => {
      if (!empty.current) return;
      const t = setTimeout(() => input.current?.focus(), 100);
      return () => clearTimeout(t);
    }, []),
  );

  function search(text: string) {
    empty.current = text === "";
    setQuery(text);
    if (text === "") {
      // A new search starts fresh.
      setTab("all");
      setFilters(NO_FILTERS);
      setPanel(false);
    }
  }

  // Shown before typing: this phone's last searches (re-read whenever the box is emptied).
  const exploring = q.length < 2;
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    if (!exploring) return;
    let cancelled = false;
    void readRecentSearches().then((list) => {
      if (!cancelled) setRecent(list);
    });
    return () => {
      cancelled = true;
    };
  }, [exploring]);
  const categories = useApi<Category[]>("/categories");

  // Both searches run on every tab, so each tab can show its count.
  const paths = exploring ? null : searchPaths(q, tab, filters, location.point);
  const items = useApi<ItemSearchPage>(paths?.items ?? null);
  const offers = useApi<OfferSearchPage>(paths?.offers ?? null);
  const types = useApi<OfferType[]>(panel && tab === "offers" ? "/offer-types" : null);
  // Right after a new search the hook still holds the last one's results.
  const itemPage = items.data?.query === q ? items.data : null;
  const offerPage = offers.data?.query === q ? offers.data : null;
  const active = filterCount(filters);
  const error = (tab === "offers" ? null : items.error) ?? (tab === "items" ? null : offers.error);
  const itemCount = tab === "offers" || items.error ? 0 : (itemPage?.total ?? 0);
  const offerCount = tab === "items" || offers.error ? 0 : (offerPage?.total ?? 0);
  const waiting = (tab !== "offers" && !itemPage && !items.error) || (tab !== "items" && !offerPage && !offers.error);
  const busy = (tab !== "offers" && items.loading) || (tab !== "items" && offers.loading);

  function openTab(next: SearchTab) {
    setTab(next);
    setFilters((f) => filtersForTab(f, next));
  }

  function openResult(id: number) {
    void addRecentSearch(q);
    setOpenOffer(id);
  }

  function retry() {
    items.reload();
    offers.reload();
  }

  let results: ReactNode;
  // On All, one failed search must not hide what the other found; with nothing found it is an error.
  if (error && !waiting && itemCount + offerCount === 0) {
    results = (
      <ErrorState
        message={error.message}
        onRetry={retry}
      />
    );
  } else if (waiting) {
    results = (
      <View style={{ gap: 12 }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={96} />
        ))}
      </View>
    );
  } else if (itemCount + offerCount === 0) {
    const other = tab === "offers" ? (itemPage?.total ?? 0) : tab === "items" ? (offerPage?.total ?? 0) : 0;
    results = (
      <EmptyState
        icon={SearchX}
        title={tab === "offers" ? "No offers found" : tab === "items" ? "No products or services found" : "No results found"}
        description={
          active > 0
            ? `Nothing matches "${q}" with these filters.`
            : tab === "offers"
              ? `No live offer mentions "${q}". Try an English word, a shop name or a kind of offer like "combo".`
              : `Nothing matches "${q}". Try another word, or the name in Hindi or Gujarati.`
        }
        action={
          active > 0 ? (
            <Button title="Reset filters" variant="outline" onPress={() => setFilters(NO_FILTERS)} />
          ) : other > 0 ? (
            <Button
              title={tab === "offers" ? `See ${other} in products & services` : `See ${other} ${other === 1 ? "offer" : "offers"}`}
              variant="outline"
              onPress={() => openTab(tab === "offers" ? "items" : "offers")}
            />
          ) : undefined
        }
      />
    );
  } else {
    const all = tab === "all";
    const shownItems = tab === "offers" || items.error ? [] : (itemPage?.items ?? []);
    const shownOffers = tab === "items" || offers.error ? [] : (offerPage?.items ?? []);
    results = (
      <View style={{ gap: 26, opacity: busy ? 0.6 : 1 }}>
        {all && items.error ? <PartFailed what="products and services" onRetry={retry} /> : null}
        {shownItems.length > 0 ? (
          <View>
            {all ? <SectionTitle title="Products & services" /> : null}
            <ResultCount shown={shownItems.length} total={itemCount} query={q} />
            <View style={{ gap: 12 }}>
              {shownItems.map((item) => (
                <ResultCard key={item.id} item={item} query={q} />
              ))}
            </View>
          </View>
        ) : null}
        {all && offers.error ? <PartFailed what="offers" onRetry={retry} /> : null}
        {shownOffers.length > 0 ? (
          <View>
            {all ? <SectionTitle title="Offers" /> : null}
            <ResultCount shown={shownOffers.length} total={offerCount} query={q} />
            <View style={{ gap: 12 }}>
              {shownOffers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} onOpen={() => openResult(offer.id)} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <Screen>
      <PageHeader
        eyebrow="Search"
        title="Find it nearby"
        description="Products, services and live offers. Products can be searched in English, Hindi, Gujarati, Hinglish or Gujlish."
      />

      <View style={{ marginBottom: 12 }}>
        <Search size={20} color={colors.mutedForeground} style={styles.searchIcon} />
        <TextInput
          ref={input}
          value={query}
          onChangeText={search}
          onSubmitEditing={() => {
            if (query.trim().length >= 2) void addRecentSearch(query.trim());
          }}
          returnKeyType="search"
          maxLength={60}
          autoCorrect={false}
          placeholder="kurti, joota, बाल कटवाना, ચંપલ…"
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Search products, services and offers"
          style={[
            styles.input,
            { backgroundColor: colors.card, borderColor: colors.input, color: colors.foreground, fontFamily: FONTS.body["400"] },
          ]}
        />
        {query ? (
          <IconButton icon={X} label="Clear search" onPress={() => search("")} style={styles.clear} iconSize={20} />
        ) : null}
      </View>

      <View style={[styles.row, { marginBottom: 22 }]}>
        <MapPin size={14} color={colors.mutedForeground} />
        <Txt size={12} muted>
          {filters.place
            ? `Distances are from ${filters.place.label}`
            : location.status === "locating"
            ? "Finding your location…"
            : location.point
              ? `Distances are from ${location.label ?? "where you are"}`
              : "Location is off, so the distance filter can't be used."}
        </Txt>
      </View>

      {exploring ? (
        <View>
          {recent.length > 0 ? (
            <View style={{ marginBottom: 24 }}>
              <View style={[styles.row, { justifyContent: "space-between" }]}>
                <Txt size={14} weight="600">
                  Recent searches
                </Txt>
                <Button
                  title="Clear"
                  variant="ghost"
                  size="sm"
                  onPress={() => {
                    setRecent([]);
                    void clearRecentSearches();
                  }}
                />
              </View>
              {recent.map((text) => (
                <Pressable
                  key={text}
                  onPress={() => search(text)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.recent, pressed && { backgroundColor: colors.muted }]}
                >
                  <History size={18} color={colors.mutedForeground} />
                  <Txt numberOfLines={1} style={{ flex: 1 }}>
                    {text}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Txt size={14} weight="600" style={{ marginBottom: 12 }}>
            Try searching for
          </Txt>
          <View style={styles.chips}>
            {SEARCH_EXAMPLES.map((ex) => (
              <Pressable
                key={ex}
                onPress={() => search(ex)}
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
          {categories.data?.length ? (
            <View style={{ marginTop: 28 }}>
              <Txt size={14} weight="600" style={{ marginBottom: 12 }}>
                Explore by category
              </Txt>
              <View style={styles.tiles}>
                {categories.data.map((c) => {
                  const tile = CATEGORY_TILES[c.slug];
                  const [bg, fg] = tile ? tile[dark ? "dark" : "light"] : [colors.secondary, colors.secondaryForeground];
                  return (
                    <View key={c.id} style={styles.tileCell}>
                      <Pressable
                        onPress={() => router.navigate({ pathname: "/nearby", params: { category: c.slug } })}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.tile, { backgroundColor: bg, opacity: pressed ? 0.8 : 1 }]}
                      >
                        <CategoryIcon name={c.icon} size={22} color={fg} />
                        <Txt size={14} weight="600" color={fg} style={{ flex: 1 }}>
                          {c.name}
                        </Txt>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabsRow}>
            <Chip label="All" on={tab === "all"} onPress={() => openTab("all")} />
            <Chip label="Products & services" on={tab === "items"} count={itemPage?.total} onPress={() => openTab("items")} />
            <Chip label="Offers" on={tab === "offers"} count={offerPage?.total} onPress={() => openTab("offers")} />
          </ScrollView>
          <Button
            title={active > 0 ? `Filters (${active})` : "Filters"}
            icon={SlidersHorizontal}
            iconRight={panel ? ChevronUp : ChevronDown}
            variant="outline"
            style={styles.filterButton}
            accessibilityLabel={`${panel ? "Hide" : "Show"} filters${active > 0 ? `, ${active} on` : ""}`}
            onPress={() => setPanel((o) => !o)}
          />
          {panel ? (
            <SearchFilterPanel
              tab={tab}
              filters={filters}
              located={filters.place !== null || location.point !== null}
              categories={categories.data}
              types={types.data}
              counts={offerPage?.counts}
              active={active}
              onChange={(part) => setFilters((f) => ({ ...f, ...part }))}
              onReset={() => setFilters(NO_FILTERS)}
            />
          ) : null}
          {results}
        </>
      )}
      <OfferDetailSheet offerId={openOffer} onClose={() => setOpenOffer(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  tabs: { marginHorizontal: -16, marginBottom: 12, flexGrow: 0 },
  tabsRow: { gap: 8, paddingHorizontal: 16 },
  filterButton: { alignSelf: "flex-start", marginBottom: 14 },
  card: { flexDirection: "row", gap: 12, borderWidth: 1, borderRadius: 18, padding: 16 },
  thumb: { width: 64, height: 64, borderRadius: 12, overflow: "hidden" },
  input: { height: 52, borderWidth: 1, borderRadius: 18, paddingLeft: 48, paddingRight: 48, fontSize: 16 },
  searchIcon: { position: "absolute", left: 16, top: 16, zIndex: 1 },
  clear: { position: "absolute", right: 4, top: 4 },
  recent: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, borderRadius: 12, paddingHorizontal: 4 },
  tiles: { flexDirection: "row", flexWrap: "wrap", margin: -5 },
  tileCell: { width: "50%", padding: 5 },
  tile: { flex: 1, minHeight: 56, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  example: { minHeight: 44, justifyContent: "center", borderWidth: 1, borderRadius: 999, paddingHorizontal: 16 },
});
