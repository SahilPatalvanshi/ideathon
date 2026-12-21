import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";
import { WebView as RNWebView, type WebViewProps } from "react-native-webview";
import { useTheme } from "@/lib/theme";
import { sceneHtml } from "./scene-html";

// react-native-webview 14 is typed for older React Native types; its runtime works with 0.88.
const WebView = RNWebView as unknown as ComponentType<WebViewProps>;

/** Phone: the animated shop scene of the website in a WebView. Decoration only, so touches pass through. */
export function HeroScene() {
  const { palette, dark, colors } = useTheme();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        source={{ html: sceneHtml(palette, dark) }}
        originWhitelist={["about:*"]}
        javaScriptEnabled={false}
        scrollEnabled={false}
        style={{ flex: 1, backgroundColor: colors.page }}
        containerStyle={{ backgroundColor: colors.page }}
      />
    </View>
  );
}
