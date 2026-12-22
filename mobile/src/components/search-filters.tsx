import { X } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { OfferTypeIcon } from "@/components/brand";
import { SelectField } from "@/components/sheet";
import { Button, Chip, Field } from "@/components/ui";
import { RADIUS_OPTIONS } from "@/lib/constants";
import { formatDistance } from "@/lib/format";
import { cleanPrice, DISCOUNT_OPTIONS, type SearchFilters, type SearchTab, sortOptions } from "@/lib/search-filters";
import { useTheme } from "@/lib/theme";
import type { Category, OfferType, OfferTypeKey } from "@/lib/types";

const RADII = [{ value: "", label: "Any distance" }, ...RADIUS_OPTIONS.map((r) => ({ value: String(r.value), label: `Within ${r.label}` }))];
const DISCOUNTS = [{ value: "", label: "Any discount" }, ...DISCOUNT_OPTIONS.map((d) => ({ value: d as string, label: `${d}% or more off` }))];

/** The list, plus the chosen value when it is not in it (a distance or discount from the chat). */
function withValue(options: { value: string; label: string }[], value: string, label: string) {
  return options.some((o) => o.value === value) ? options : [...options, { value, label }];
}

/** One price box; applied when the customer leaves it or presses Done. */
function PriceField({ label, value, onApply }: { label: string; value: string; onApply: (value: string) => void }) {
  const [seen, setSeen] = useState(value);
  const [text, setText] = useState(value);
  if (seen !== value) {
    // Changed from outside (Reset, or the two prices were swapped).
    setSeen(value);
    setText(value);
  }
  return (
    <View style={styles.cell}>
      <Field
        label={label}
        value={text}
        onChangeText={(t) => setText(cleanPrice(t))}
        onEndEditing={() => onApply(text)}
        onBlur={() => onApply(text)}
        keyboardType="number-pad"
        returnKeyType="done"
        placeholder="Any"
      />
    </View>
  );
}

/** The filters of the open tab, under the Filters button (spec 013 US2). */
export function SearchFilterPanel({
  tab,
  filters,
  located,
  categories,
  types,
  counts,
  active,
  onChange,
  onReset,
}: {
  tab: SearchTab;
  filters: SearchFilters;
  /** Distance and "nearest" need a location. */
  located: boolean;
  categories: Category[] | null;
  types: OfferType[] | null;
  counts: Record<OfferTypeKey, number> | undefined;
  /** How many filters are on. */
  active: number;
  onChange: (part: Partial<SearchFilters>) => void;
  onReset: () => void;
}) {
  const { colors } = useTheme();

  function applyPrice(part: { minPrice?: string; maxPrice?: string }) {
    const { minPrice, maxPrice } = { minPrice: filters.minPrice, maxPrice: filters.maxPrice, ...part };
    if (minPrice === filters.minPrice && maxPrice === filters.maxPrice) return;
    const swap = minPrice !== "" && maxPrice !== "" && Number(minPrice) > Number(maxPrice);
    onChange(swap ? { minPrice: maxPrice, maxPrice: minPrice } : { minPrice, maxPrice });
  }

  const kinds = types?.filter((t) => filters.types.includes(t.key) || (counts?.[t.key] ?? 0) > 0) ?? [];
  const toggle = (key: OfferTypeKey) =>
    onChange({ types: filters.types.includes(key) ? filters.types.filter((k) => k !== key) : [...filters.types, key] });

  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.line}>
        <SelectField
          label="Distance"
          value={located ? filters.radius : ""}
          options={withValue(RADII, filters.radius, `Within ${formatDistance(Number(filters.radius))}`)}
          disabled={!located}
          onChange={(radius) => onChange({ radius })}
        />
        <SelectField
          label="Category"
          value={filters.category}
          options={[{ value: "", label: "All categories" }, ...(categories ?? []).map((c) => ({ value: c.slug, label: c.name }))]}
          onChange={(category) => onChange({ category })}
        />
      </View>

      {tab === "items" ? (
        <View style={styles.line}>
          <PriceField label="Lowest price (₹)" value={filters.minPrice} onApply={(minPrice) => applyPrice({ minPrice })} />
          <PriceField label="Highest price (₹)" value={filters.maxPrice} onApply={(maxPrice) => applyPrice({ maxPrice })} />
        </View>
      ) : null}

      <View style={styles.line}>
        {tab === "offers" ? (
          <SelectField label="Discount" value={filters.discount} options={withValue(DISCOUNTS, filters.discount, `${filters.discount}% or more off`)} onChange={(discount) => onChange({ discount })} />
        ) : null}
        <SelectField
          label="Sort by"
          value={!located && filters.sort === "distance" ? "match" : filters.sort}
          options={sortOptions(tab).filter((s) => located || s.value !== "distance")}
          onChange={(sort) => onChange({ sort })}
        />
      </View>

      {tab === "offers" && kinds.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
          {kinds.map((t) => (
            <Chip
              key={t.key}
              label={t.name}
              on={filters.types.includes(t.key)}
              count={counts?.[t.key] ?? 0}
              onPress={() => toggle(t.key)}
              renderIcon={(color) => <OfferTypeIcon name={t.icon} size={16} color={color} />}
            />
          ))}
        </ScrollView>
      ) : null}

      {/* Set by the chat's "See all"; here they can only be taken off. */}
      {filters.place ? <Button title={`Near ${filters.place.label}`} iconRight={X} variant="outline" accessibilityLabel={`Stop searching near ${filters.place.label}`} onPress={() => onChange({ place: null })} /> : null}
      {tab === "items" && filters.exact ? (
        <Button title="Exact matches" iconRight={X} variant="outline" accessibilityLabel="Exact matches only. Show similar results too" onPress={() => onChange({ exact: false })} />
      ) : null}
      {active > 0 ? <Button title="Reset filters" icon={X} variant="ghost" onPress={onReset} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 12, marginBottom: 14 },
  line: { flexDirection: "row", gap: 10 },
  cell: { flex: 1, minWidth: 0 },
  bleed: { marginHorizontal: -14 },
  chips: { gap: 8, paddingHorizontal: 14 },
});
