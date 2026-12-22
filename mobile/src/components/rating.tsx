import { Star } from "lucide-react-native";
import { View } from "react-native";
import { useTheme } from "@/lib/theme";
import { Txt } from "./ui";

export const STAR_COLOR = "#f59e0b";

/** Five small stars for one review. */
export function Stars({ value }: { value: number }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${value} out of 5 stars`} style={{ flexDirection: "row" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} color={n <= value ? STAR_COLOR : colors.mutedForeground} fill={n <= value ? STAR_COLOR : "transparent"} />
      ))}
    </View>
  );
}

/** A shop's average, e.g. "★ 4.3 (12)"; "No ratings yet" when nobody rated it. */
export function Rating({ value, count, size = 14 }: { value: number | null; count: number; size?: number }) {
  if (value == null || !count) {
    return (
      <Txt size={size} muted>
        No ratings yet
      </Txt>
    );
  }
  return (
    <View accessible accessibilityLabel={`Rated ${value.toFixed(1)} out of 5 by ${count}`} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Star size={size} color={STAR_COLOR} fill={STAR_COLOR} />
      <Txt size={size} weight="700">
        {value.toFixed(1)}
      </Txt>
      <Txt size={size} muted>
        ({count})
      </Txt>
    </View>
  );
}
