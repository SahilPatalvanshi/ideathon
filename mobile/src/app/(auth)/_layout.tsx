import { Slot } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeToggle } from "@/components/app-header";
import { Brand } from "@/components/brand";
import { useTheme } from "@/lib/theme";

export const unstable_settings = { initialRouteName: "login" };

/** Login and signup: the brand on top, the form in the middle (like the website's auth pages on a phone). */
export default function AuthLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        pointerEvents="none"
        style={[styles.glow, { backgroundColor: colors.glow }]}
      />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Brand />
        <ThemeToggle />
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.inner}>
            <Slot />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: "absolute", top: -220, left: -160, width: 520, height: 420, borderRadius: 260 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 8 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20, paddingTop: 16 },
  inner: { width: "100%", maxWidth: 440, alignSelf: "center" },
});
