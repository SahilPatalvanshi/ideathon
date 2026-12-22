import { useState } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { emitSaved, useSaved } from "@/hooks/use-saved";
import { ApiError, del, post } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { SavedIcon } from "./saved-icon";
import { useToast } from "./toast";

/** Save or unsave what `path` points at. Flips at once and rolls back if the server says no. */
export function SaveButton({ path, name, initial, style }: { path: string; name: string; initial: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const toast = useToast();
  const saved = useSaved(path, initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    const next = !saved;
    emitSaved(path, next);
    setBusy(true);
    try {
      await (next ? post(path) : del(path));
      toast.success(next ? "Saved" : "Removed from saved");
    } catch (err) {
      emitSaved(path, !next);
      toast.error(err instanceof ApiError ? err.message : "Couldn't update Saved");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={() => void toggle()}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? `Remove ${name} from Saved` : `Save ${name}`}
      style={[{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }, style]}
    >
      <SavedIcon size={20} color={saved ? colors.brand : colors.mutedForeground} fill={saved ? colors.brand : "transparent"} />
    </Pressable>
  );
}
