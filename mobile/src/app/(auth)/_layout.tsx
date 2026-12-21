import { Slot } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeButtons } from "@/components/app-header";
import { Brand } from "@/components/brand";
import { HeroScene } from "@/components/hero-scene/hero-scene";
import { useTheme } from "@/lib/theme";

export const unstable_settings = { initialRouteName: "login" };

/** Login and signup, like the website on a phone: the shop scene on top, then the logo bar and the form card. */
export default function AuthLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
          <View style={{ height: insets.top + Math.round(height * 0.3) }}>
            <HeroScene />
          </View>
          <View style={styles.inner}>
            <View style={[styles.bar, styles.shadow, { backgroundColor: colors.nav, shadowColor: colors.navShadow }]}>
              <Brand size={20} />
              <ThemeButtons />
            </View>
            <View style={[styles.card, styles.shadow, { backgroundColor: colors.nav, shadowColor: colors.navShadow }]}>
              <Slot />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: "100%", maxWidth: 472, alignSelf: "center", padding: 16, gap: 16 },
  bar: { height: 60, borderRadius: 30, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 18, paddingRight: 8 },
  card: { borderRadius: 28, padding: 22 },
  shadow: { shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
});
