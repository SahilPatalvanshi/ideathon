import { useEffect, useRef, useState } from "react";
import { MapFailed, type ShopsMapProps } from "./shops-map-shared";
import { MAP_HTML } from "./map-html";

type MapWindow = Window & { aasUpdate?: (state: unknown) => void };

/** Web: the same MapLibre page in an iframe (react-native-webview has no web version). */
export function ShopsMap({ state, onSelect, onMapClick }: ShopsMapProps) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const handlers = useRef({ onSelect, onMapClick });
  useEffect(() => {
    handlers.current = { onSelect, onMapClick };
  });

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow) return;
      const data = e.data as { source?: string; msg?: { type: string; id?: number } };
      if (data?.source !== "aas-map" || !data.msg) return;
      const msg = data.msg;
      if (msg.type === "ready") setReady(true);
      else if (msg.type === "failed") setFailed(true);
      else if (msg.type === "select" && typeof msg.id === "number") handlers.current.onSelect(msg.id);
      else if (msg.type === "mapClick") handlers.current.onMapClick();
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    (frame.current?.contentWindow as MapWindow | null)?.aasUpdate?.(state);
  }, [ready, state]);

  if (failed) return <MapFailed />;
  return (
    <iframe
      ref={frame}
      srcDoc={MAP_HTML}
      title="Map of nearby shops"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: state.dark ? "#1d1b22" : "#f2efe9" }}
    />
  );
}
