import { Tabs } from "expo-router/js-tabs";
import { Clapperboard, House, MapPinned, Search, TicketPercent, type LucideIcon } from "lucide-react-native";
import { View } from "react-native";
import { AppHeader } from "@/components/app-header";
import { FONTS, useTheme } from "@/lib/theme";

const TABS: { name: string; title: string; icon: LucideIcon }[] = [
  { name: "index", title: "Home", icon: House },
  { name: "search", title: "Search", icon: Search },
  { name: "nearby", title: "Nearby", icon: MapPinned },
  { name: "reels", title: "Reels", icon: Clapperboard },
  { name: "offers", title: "Offers", icon: TicketPercent },
];

/** The customer section: brand header on top, the website's phone bottom bar below. */
export default function CustomerLayout() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.mutedForeground,
          tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border },
          tabBarLabelStyle: { fontFamily: FONTS.body["600"], fontSize: 11 },
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        {TABS.map(({ name, title, icon: Icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{ title, tabBarIcon: ({ color, size }) => <Icon color={color} size={size - 2} /> }}
          />
        ))}
        <Tabs.Screen name="profile" options={{ href: null, title: "Profile" }} />
      </Tabs>
    </View>
  );
}
