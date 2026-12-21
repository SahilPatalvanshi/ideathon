import { router } from "expo-router";
import { ChevronRight, Plus, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { Alert, Platform, Pressable, StyleSheet, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatCount } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { OfferStatus, ReelStatus } from "@/lib/types";
import { Badge, Card, Txt } from "./ui";

/** Shared pieces of the shopkeeper (merchant) and admin screens. */

/** Ask before something that can't be undone. Alert buttons don't work on web, so use confirm() there. */
export function confirmAction(title: string, message: string, confirmLabel = "Delete"): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

/** Go back, or to `fallback` when the screen was opened directly (web refresh, deep link). */
export function goBack(fallback: string) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as never);
}

export function StatTile({ label, value, icon: Icon, tint }: { label: string; value: number | string; icon: LucideIcon; tint?: string }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.tile}>
      <View style={[styles.tileIcon, { backgroundColor: colors.hotSoft }]}>
        <Icon size={18} color={tint ?? colors.brand} />
      </View>
      <Txt heading size={24} weight="800" style={{ marginTop: 10 }}>
        {typeof value === "number" ? formatCount(value) : value}
      </Txt>
      <Txt size={13} muted numberOfLines={1}>
        {label}
      </Txt>
    </Card>
  );
}

/** Tiles two per row on phones, more on wide screens. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

export function OfferStatusBadge({ status }: { status: OfferStatus }) {
  const { colors } = useTheme();
  if (status === "live") return <Badge label="Live" color={colors.success} background={colors.successSoft} />;
  if (status === "scheduled") return <Badge label="Scheduled" color={colors.map} background={colors.mapSoft} />;
  return <Badge label="Ended" color={colors.mutedForeground} background={colors.muted} />;
}

export function ReelStatusBadge({ status }: { status: ReelStatus }) {
  const { colors } = useTheme();
  const map: Record<ReelStatus, [string, string, string]> = {
    live: ["Live", colors.success, colors.successSoft],
    processing: ["Processing", colors.warning, colors.warningSoft],
    failed: ["Failed", colors.destructive, colors.destructiveSoft],
    hidden: ["Hidden", colors.mutedForeground, colors.muted],
  };
  const [label, fg, bg] = map[status];
  return <Badge label={label} color={fg} background={bg} />;
}

/** A tappable row in a list card. */
export function ListRow({
  title,
  subtitle,
  left,
  right,
  onPress,
  last,
}: {
  title: string;
  subtitle?: string | null;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth },
        pressed && { backgroundColor: colors.accent },
      ]}
    >
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="600" numberOfLines={2}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt size={13} muted numberOfLines={2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
      {onPress ? <ChevronRight size={18} color={colors.mutedForeground} /> : null}
    </Pressable>
  );
}

export function SwitchRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Txt size={14} weight="600">
          {label}
        </Txt>
        {hint ? (
          <Txt size={12} muted>
            {hint}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.input }}
        thumbColor="#ffffff"
        accessibilityLabel={label}
      />
    </View>
  );
}

/** The round "+" button in the bottom-right corner of a list. */
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: colors.primary, bottom: 18 + Math.max(0, insets.bottom - 30), opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Plus size={20} color={colors.primaryForeground} />
      <Txt size={15} weight="700" color={colors.primaryForeground}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Simple horizontal bars (audience breakdowns). */
export function Bars({ items }: { items: { label: string; count: number }[] }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...items.map((i) => i.count));
  if (!items.length) return <Txt size={13} muted>No data yet.</Txt>;
  return (
    <View style={{ gap: 10 }}>
      {items.map((i) => (
        <View key={i.label} style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <Txt size={13} numberOfLines={1} style={{ flex: 1 }}>
              {i.label}
            </Txt>
            <Txt size={13} weight="700">
              {formatCount(i.count)}
            </Txt>
          </View>
          <View style={[styles.barTrack, { backgroundColor: colors.muted }]}>
            <View style={[styles.barFill, { width: `${Math.max(3, (i.count / max) * 100)}%`, backgroundColor: colors.primary }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** A tiny column chart of one number per day. */
export function DayChart({ points }: { points: { day: string; value: number }[] }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.chart}>
        {points.map((p) => (
          <View key={p.day} style={{ flex: 1, justifyContent: "flex-end", height: "100%" }}>
            <View
              style={{
                height: `${Math.max(2, (p.value / max) * 100)}%`,
                backgroundColor: p.value ? colors.primary : colors.muted,
                borderTopLeftRadius: 3,
                borderTopRightRadius: 3,
              }}
            />
          </View>
        ))}
      </View>
      {points.length ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Txt size={11} muted>
            {points[0]!.day.slice(5)}
          </Txt>
          <Txt size={11} muted>
            {points[points.length - 1]!.day.slice(5)}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: "45%", minWidth: 140, padding: 14 },
  tileIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  fab: {
    position: "absolute",
    right: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 52,
    paddingHorizontal: 20,
    borderRadius: 26,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  barTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4 },
  chart: { height: 90, flexDirection: "row", alignItems: "flex-end", gap: 2 },
});
