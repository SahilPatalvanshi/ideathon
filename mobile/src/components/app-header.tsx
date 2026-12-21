import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ArrowLeft, LogOut, Moon, Palette, Sun, UserRound } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { homeFor, useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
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
      color={color ?? colors.foreground}
      iconSize={20}
    />
  );
}

const ROLE_LABEL = { customer: "Customer", shopkeeper: "Shopkeeper", admin: "Admin" } as const;

/** The purple brand band at the top of every signed-in screen, with the account menu. */
export function AppHeader({ back }: { back?: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  return (
    <LinearGradient
      colors={[colors.bandFrom, colors.bandTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.band, { paddingTop: insets.top }]}
    >
      <View style={styles.row}>
        {back ? <IconButton icon={ArrowLeft} label="Back" onPress={back} color="#fff" iconSize={22} /> : null}
        <Pressable onPress={() => router.navigate(homeFor(user?.role))} accessibilityRole="link" accessibilityLabel="AasPass home">
          <Brand onBand size={19} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <ThemeToggle color="#fff" />
        <Pressable
          onPress={() => setMenu(true)}
          accessibilityRole="button"
          accessibilityLabel="Open account menu"
          style={({ pressed }) => [styles.avatar, pressed && { backgroundColor: "rgba(255,255,255,0.15)" }]}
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
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  band: {
    shadowColor: "#1e1b4b",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
    zIndex: 10,
  },
  row: { height: 60, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12 },
  avatar: { padding: 4, borderRadius: 999 },
});
