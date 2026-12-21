import { StyleSheet, View } from "react-native";
import { Txt } from "../ui";
import type { MapState } from "./map-html";

export interface ShopsMapProps {
  state: MapState;
  onSelect: (id: number) => void;
  onMapClick: () => void;
}

export function MapFailed() {
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", padding: 24 }]}>
      <Txt size={14} muted center>
        The map couldn&apos;t load (it needs the internet). The shop list still works.
      </Txt>
    </View>
  );
}
