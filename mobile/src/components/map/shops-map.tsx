import { useEffect, useRef, useState, type ComponentType, type Ref } from "react";
import { StyleSheet } from "react-native";
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from "react-native-webview";
import { MAP_HTML } from "./map-html";
import { MapFailed, type ShopsMapProps } from "./shops-map-shared";

// react-native-webview 14 is typed for older React Native types; its runtime works with 0.88.
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;
interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}

/** Phone: the MapLibre page in a WebView. */
export function ShopsMap({ state, onSelect, onMapClick }: ShopsMapProps) {
  const web = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const handlers = useRef({ onSelect, onMapClick });
  useEffect(() => {
    handlers.current = { onSelect, onMapClick };
  });

  useEffect(() => {
    if (!ready) return;
    web.current?.injectJavaScript(`window.aasUpdate(${JSON.stringify(state)});true;`);
  }, [ready, state]);

  function onMessage(e: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as { type: string; id?: number };
      if (msg.type === "ready") setReady(true);
      else if (msg.type === "failed") setFailed(true);
      else if (msg.type === "select" && typeof msg.id === "number") handlers.current.onSelect(msg.id);
      else if (msg.type === "mapClick") handlers.current.onMapClick();
    } catch {
      // not ours
    }
  }

  if (failed) return <MapFailed />;
  return (
    <WebView
      ref={web}
      source={{ html: MAP_HTML, baseUrl: "https://aaspass.local/" }}
      originWhitelist={["*"]}
      onMessage={onMessage}
      onError={() => setFailed(true)}
      javaScriptEnabled
      domStorageEnabled
      scrollEnabled={false}
      bounces={false}
      style={StyleSheet.absoluteFill}
      containerStyle={{ backgroundColor: state.dark ? "#1d1b22" : "#f2efe9" }}
    />
  );
}

