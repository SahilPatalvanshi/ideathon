import { LocateFixed, MapPin, Navigation, Search, SearchX } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useApi, useDebounced } from "@/hooks/use-api";
import type { ChosenPlace, LatLng, LocationStatus } from "@/hooks/use-location";
import { FONTS, useTheme } from "@/lib/theme";
import type { Place } from "@/lib/types";
import { Sheet } from "./sheet";
import { Button, Skeleton, Txt } from "./ui";

/** Rounded to ~100 m so the server's cache is reused while the phone jitters. */
function reversePath(point: LatLng | null, status: LocationStatus): string | null {
  if (status !== "gps" || !point) return null;
  return `/customer/places/reverse?latitude=${point.latitude.toFixed(3)}&longitude=${point.longitude.toFixed(3)}`;
}

function SearchResults({ query, onPick }: { query: string; onPick: (place: Place) => void }) {
  const { colors } = useTheme();
  const debounced = useDebounced(query.trim(), 400);
  const path = debounced.length >= 2 ? `/customer/places/search?q=${encodeURIComponent(debounced)}` : null;
  const { data, error, loading } = useApi<Place[]>(path);
  const typing = query.trim() !== debounced;

  if (query.trim().length < 2) {
    return <Txt size={14} muted>Type an area, landmark or city, like “Satellite” or “CG Road”.</Txt>;
  }
  if (error) return <Txt size={14} color={colors.destructive}>{error.message}</Txt>;
  if (!data || typing || loading) {
    return (
      <View style={styles.row}>
        <ActivityIndicator size="small" color={colors.mutedForeground} />
        <Txt size={14} muted>Searching…</Txt>
      </View>
    );
  }
  if (data.length === 0) {
    return (
      <View style={styles.row}>
        <SearchX size={16} color={colors.mutedForeground} />
        <Txt size={14} muted style={{ flex: 1 }}>No places found. Try a nearby landmark or the city name.</Txt>
      </View>
    );
  }
  return (
    <View style={{ gap: 2 }}>
      {data.map((place) => {
        const [name, ...rest] = place.label.split(", ");
        return (
          <Pressable
            key={`${place.latitude},${place.longitude},${place.label}`}
            onPress={() => onPick(place)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.place, { backgroundColor: pressed ? colors.accent : "transparent" }]}
          >
            <MapPin size={16} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <Txt size={14} weight="600" numberOfLines={1}>{name}</Txt>
              <Txt size={12} muted numberOfLines={1}>{rest.join(", ")}</Txt>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "Your area: Satellite, Ahmedabad · Change", with a sheet to search for another area. */
export function AreaPicker({
  status,
  point,
  label,
  onChoose,
  onLocateMe,
}: {
  status: LocationStatus;
  point: LatLng | null;
  label: string | null;
  onChoose: (place: ChosenPlace) => void;
  onLocateMe: () => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const reverse = useApi<Place>(reversePath(point, status));

  const gpsLabel = reverse.data && status === "gps" ? reverse.data.label : null;
  const shown =
    status === "manual"
      ? label
      : status === "gps"
        ? (gpsLabel ?? (reverse.error ? "Your current location" : null))
        : status === "locating"
          ? null
          : "Not set";
  const note =
    status === "gps" ? "Current location" : status === "manual" ? "Chosen by you" : status === "locating" ? "Finding you…" : "Pick an area to see distances";
  const located = status === "gps" || status === "manual";

  function pick(place: Place) {
    onChoose({ latitude: place.latitude, longitude: place.longitude, label: place.label });
    setOpen(false);
    setQuery("");
  }

  return (
    <>
      <View style={[styles.bar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.icon, { backgroundColor: located ? colors.mapSoft : colors.muted }]}>
          {status === "manual" ? (
            <MapPin size={20} color={colors.map} />
          ) : (
            <Navigation size={20} color={located ? colors.map : colors.mutedForeground} />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={12} weight="500" muted>Your area · {note}</Txt>
          {shown ? (
            <Txt weight="600" numberOfLines={1}>{shown}</Txt>
          ) : (
            <Skeleton height={14} width={160} radius={4} style={{ marginTop: 4 }} />
          )}
        </View>
        <Button title="Change" variant="outline" size="sm" onPress={() => setOpen(true)} />
      </View>

      <Sheet open={open} onClose={() => setOpen(false)} title="Choose your area" description="We show shops and distances around this place.">
        <Button
          title="Use my current location"
          icon={LocateFixed}
          variant="outline"
          style={{ justifyContent: "flex-start" }}
          onPress={() => {
            onLocateMe();
            setOpen(false);
          }}
        />
        <View style={{ gap: 8 }}>
          <Txt size={14} weight="600">Search for an area</Txt>
          <View>
            <Search size={16} color={colors.mutedForeground} style={styles.searchIcon} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="e.g. Satellite, Ahmedabad"
              placeholderTextColor={colors.mutedForeground}
              autoCorrect={false}
              maxLength={100}
              accessibilityLabel="Search for an area"
              style={[styles.input, { borderColor: colors.input, backgroundColor: colors.card, color: colors.foreground, fontFamily: FONTS.body["400"] }]}
            />
          </View>
        </View>
        <SearchResults query={query} onPick={pick} />
        <Txt size={11} muted>Place names © OpenStreetMap contributors</Txt>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 18, padding: 12 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  place: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 8, borderRadius: 10 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 14, paddingLeft: 38, paddingRight: 12, fontSize: 16 },
  searchIcon: { position: "absolute", left: 12, top: 15, zIndex: 1 },
});
