import * as ImagePicker from "expo-image-picker";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, View } from "react-native";
import { RemoteImage } from "@/components/brand";
import { useToast } from "@/components/toast";
import { Button, FieldError, Txt } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useTheme } from "@/lib/theme";

export type ImageKind = "shop_logo" | "shop_cover" | "offer";

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Pick a photo from the phone; it is uploaded at once (stored in our database) and its URL handed
 * to onChange. The parent saves that URL with the shop or offer.
 */
export function ImageUpload({
  label,
  hint,
  kind,
  value,
  onChange,
  error,
  shape = "wide",
}: {
  label: string;
  hint?: string;
  kind: ImageKind;
  value: string;
  onChange: (url: string) => void;
  error?: string;
  shape?: "square" | "wide";
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const square = shape === "square";

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: square ? [1, 1] : kind === "shop_cover" ? [16, 9] : [4, 3],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const type = asset.mimeType ?? "image/jpeg";
    if (!TYPES.includes(type)) {
      toast.error("Pick a JPEG, PNG or WebP photo.");
      return;
    }
    if (asset.fileSize && asset.fileSize > MAX_BYTES) {
      toast.error("That photo is over 8 MB. Pick a smaller one.");
      return;
    }
    const body = new FormData();
    if (Platform.OS === "web" && asset.file) body.append("file", asset.file);
    else body.append("file", { uri: asset.uri, name: asset.fileName ?? "photo.jpg", type } as unknown as Blob);
    body.append("kind", kind);
    setBusy(true);
    try {
      const { url } = await api<{ url: string }>("/shopkeeper/images", { method: "POST", body });
      onChange(url);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't upload the photo");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Txt size={14} weight="600">
        {label}
        <Txt size={14} muted> (optional)</Txt>
      </Txt>
      <Pressable
        onPress={pick}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={value ? `Change ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}
        style={{
          width: square ? 112 : "100%",
          aspectRatio: square ? 1 : 16 / 9,
          borderRadius: square ? 24 : 16,
          borderWidth: 2,
          borderStyle: value ? "solid" : "dashed",
          borderColor: error ? colors.destructive : colors.input,
          backgroundColor: colors.muted,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {value ? (
          <RemoteImage url={value} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        ) : (
          <View style={{ alignItems: "center", gap: 4 }}>
            <ImagePlus size={24} color={colors.mutedForeground} />
            <Txt size={13} weight="600" muted>
              Add photo
            </Txt>
          </View>
        )}
        {busy ? (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.6)" }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null}
      </Pressable>
      {hint ? (
        <Txt size={12} muted>
          {hint}
        </Txt>
      ) : null}
      {value ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button title="Change" icon={RefreshCw} variant="outline" size="sm" onPress={pick} disabled={busy} />
          <Button title="Remove" icon={Trash2} variant="ghost" size="sm" onPress={() => onChange("")} disabled={busy} />
        </View>
      ) : null}
      {error ? <FieldError message={error} /> : null}
    </View>
  );
}
