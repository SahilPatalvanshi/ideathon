import { usePathname } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { Clapperboard, House, MapPinned, TicketPercent, type LucideIcon } from "lucide-react-native";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppHeader } from "@/components/app-header";
import { ChatButton } from "@/components/chat-button";
import { FONTS, useTheme } from "@/lib/theme";

const TABS: { name: string; title: string; icon: LucideIcon }[] = [
  { name: "index", title: "Home", icon: House },
  { name: "nearby", title: "Nearby", icon: MapPinned },
  { name: "reels", title: "Reels", icon: Clapperboard },
  { name: "offers", title: "Offers", icon: TicketPercent },
];

/** The customer section: brand header on top, the website's phone bottom bar below. */
export default function CustomerLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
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
        {/* Opened from the search button beside the logo (spec 012). */}
        <Tabs.Screen name="search" options={{ href: null, title: "Search" }} />
        <Tabs.Screen name="profile" options={{ href: null, title: "Profile" }} />
      </Tabs>
      {pathname === "/reels" ? (
        // Under the sound button: the like, comment and save buttons fill the bottom right corner.
        <ChatButton top={insets.top + 182} right={6} />
      ) : (
        <ChatButton bottom={insets.bottom + 66} />
      )}
    </View>
  );
}
