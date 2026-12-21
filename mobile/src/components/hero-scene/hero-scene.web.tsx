import { useTheme } from "@/lib/theme";
import { sceneHtml } from "./scene-html";

/** Web: the scene in an iframe (react-native-webview has no web version). */
export function HeroScene() {
  const { palette, dark } = useTheme();
  return (
    <iframe
      srcDoc={sceneHtml(palette, dark)}
      title="Shop scene"
      aria-hidden
      tabIndex={-1}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, pointerEvents: "none" }}
    />
  );
}
