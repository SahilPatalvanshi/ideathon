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
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BrandMark } from "@/components/brand";
import { ToastProvider } from "@/components/toast";
import { AuthProvider, useAuth } from "@/lib/auth";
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
  const role = user?.role;
  return (
    <>
      <StatusBar style={signedIn ? "light" : dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={role === "customer"}>
          <Stack.Screen name="(customer)" />
          <Stack.Screen name="shops/[id]" />
        </Stack.Protected>
        {/* Shopkeepers (merchants): their shop, offers, catalog, reels and insights. */}
        <Stack.Protected guard={role === "shopkeeper"}>
          <Stack.Screen name="shopkeeper" />
        </Stack.Protected>
        <Stack.Protected guard={role === "admin"}>
          <Stack.Screen name="admin" />
        </Stack.Protected>
        {/* Theme settings, for every role. Kept last so login never lands here. */}
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="settings" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
