import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { useFonts } from "expo-font";
import { Stack, usePathname, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BrandMark } from "@/components/brand";
import { ToastProvider } from "@/components/toast";
import { AuthProvider, homeFor, useAuth } from "@/lib/auth";
import { ThemeProvider, useTheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <Root />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { colors, dark } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const role = user?.role;

  // Send people to their own home after login or a cold start. Left alone, the router picks the first
  // unlocked screen by name, which for shopkeepers is /settings. Links to a real screen are kept.
  const entry = useRef<string | null>(null);
  useEffect(() => {
    if (!role) {
      entry.current = pathname;
    } else if (entry.current !== null) {
      const from = entry.current;
      entry.current = null;
      if (["/", "/login", "/signup"].includes(from)) router.replace(homeFor(role));
    }
  }, [role, pathname, router]);

  // Checking the saved session.
  if (user === undefined) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 20, backgroundColor: colors.background }}>
        <StatusBar style={dark ? "light" : "dark"} />
        <BrandMark size={64} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const signedIn = user !== null;
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={role === "customer"}>
          <Stack.Screen name="(customer)" />
          <Stack.Screen name="shops/[id]" />
          <Stack.Screen name="items/[id]" />
          <Stack.Screen name="chat" />
        </Stack.Protected>
        {/* Shopkeepers (merchants): their shop, offers, catalog, reels and insights. */}
        <Stack.Protected guard={role === "shopkeeper"}>
          <Stack.Screen name="shopkeeper" />
        </Stack.Protected>
        <Stack.Protected guard={role === "admin"}>
          <Stack.Screen name="admin" />
        </Stack.Protected>
        {/* Theme settings, for every role. */}
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="settings" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
