import { router } from "expo-router";
import { ArrowLeft, LogOut, Moon, Palette, Search, Sun, UserRound } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { homeFor, useAuth } from "@/lib/auth";
import { PALETTES, useTheme } from "@/lib/theme";
import { Brand, UserAvatar } from "./brand";
import { Sheet } from "./sheet";
import { Badge, Button, IconButton } from "./ui";

export function ThemeToggle({ color }: { color?: string }) {
  const { dark, toggle, colors } = useTheme();
  return (
    <IconButton
      icon={dark ? Sun : Moon}
      label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onPress={toggle}
      color={color ?? colors.secondaryForeground}
      iconSize={20}
    />
  );
}

/** Before login: light or dark, and Orange or Violet. (Signed-in users also get the Theme settings screen.) */
export function ThemeButtons() {
  const { palette, setPalette, colors } = useTheme();
  const other = palette === "orange" ? "violet" : "orange";
  return (
    <View style={{ flexDirection: "row" }}>
      <IconButton
        icon={Palette}
        label={`Switch to the ${PALETTES[other].label} theme`}
        onPress={() => setPalette(other)}
        color={colors.secondaryForeground}
        iconSize={20}
      />
      <ThemeToggle />
    </View>
  );
}

const ROLE_LABEL = { customer: "Customer", shopkeeper: "Shopkeeper", admin: "Admin" } as const;

/** The floating brand bar at the top of every signed-in screen, with search (customers) and the account menu, where the theme is. */
export function AppHeader({ back }: { back?: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  return (
    <View style={[styles.band, { paddingTop: insets.top + 6, backgroundColor: colors.background }]}>
      <View style={[styles.row, { backgroundColor: colors.nav, shadowColor: colors.navShadow }]}>
        {back ? <IconButton icon={ArrowLeft} label="Back" onPress={back} iconSize={22} /> : null}
        <Pressable onPress={() => router.navigate(homeFor(user?.role))} accessibilityRole="link" accessibilityLabel="AasPass home">
          <Brand size={18} />
        </Pressable>
        <View style={{ flex: 1 }} />
        {user?.role === "customer" ? (
          <IconButton
            icon={Search}
            label="Search products, services and offers"
            onPress={() => router.navigate("/search")}
            color={colors.secondaryForeground}
          />
        ) : null}
        <Pressable
          onPress={() => setMenu(true)}
          accessibilityRole="button"
          accessibilityLabel="Open account menu"
          style={({ pressed }) => [styles.avatar, pressed && { backgroundColor: colors.muted }]}
        >
          <UserAvatar name={user?.full_name} photoUrl={user?.photo_url} size={34} />
        </Pressable>
      </View>

      <Sheet open={menu} onClose={() => setMenu(false)} title={user?.full_name ?? "Account"} description={user?.email}>
        <Badge label={user ? ROLE_LABEL[user.role] : "Account"} />
        {user?.role === "customer" ? (
          <Button
            title="Profile"
            icon={UserRound}
            variant="outline"
            style={{ justifyContent: "flex-start" }}
            onPress={() => {
              setMenu(false);
              router.navigate("/profile");
            }}
          />
        ) : null}
        <Button
          title="Theme settings"
          icon={Palette}
          variant="outline"
          style={{ justifyContent: "flex-start" }}
          onPress={() => {
            setMenu(false);
            router.push("/settings");
          }}
        />
        <Button
          title={loggingOut ? "Logging out…" : "Log out"}
          icon={LogOut}
          variant="outline"
          disabled={loggingOut}
          style={{ justifyContent: "flex-start" }}
          onPress={async () => {
            setLoggingOut(true);
            setMenu(false);
            await logout();
          }}
        />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { paddingHorizontal: 10, paddingBottom: 8, zIndex: 10 },
  row: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 28,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  avatar: { padding: 4, borderRadius: 999 },
});
