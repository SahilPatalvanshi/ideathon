import { Stack } from "expo-router";
import { useTheme } from "@/lib/theme";

/** The merchant side: tabs, plus full-screen forms opened from them. */
export default function MerchantLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
