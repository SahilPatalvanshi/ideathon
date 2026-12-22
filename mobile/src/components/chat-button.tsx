import { router, useNavigation } from "expo-router";
import { MessageCircleMore } from "lucide-react-native";
import { Pressable, StyleSheet } from "react-native";
import { useTheme } from "@/lib/theme";

/** The round button that opens the assistant (spec 014). `bottom`: its distance from the bottom of the screen area it sits in. */
export function ChatButton({ bottom, top, right = 16 }: { bottom?: number; top?: number; right?: number }) {
  const { colors } = useTheme();
  const navigation = useNavigation();

  function open() {
    // From a result opened in the chat, go back to that chat instead of stacking a second one.
    const inStack = navigation.getState()?.routes.some((route) => route.name === "chat");
    if (inStack) router.dismissTo("/chat");
    else router.push("/chat");
  }

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel="Ask the AasPass assistant"
      style={({ pressed }) => [styles.button, { bottom, top, right, backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
    >
      <MessageCircleMore size={28} color={colors.primaryForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
