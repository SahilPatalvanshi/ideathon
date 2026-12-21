import { Stack } from "expo-router";
import { useTheme } from "@/lib/theme";

export default function AdminLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
