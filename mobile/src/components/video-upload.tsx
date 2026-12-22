import * as ImagePicker from "expo-image-picker";
import { Play, Trash2, Video } from "lucide-react-native";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { RemoteImage } from "@/components/brand";
import { useToast } from "@/components/toast";
import { Button, FieldError, IconButton, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { videoPoster } from "@/lib/format";
import { asApiError } from "@/lib/forms";

const MAX_VIDEOS = 3;
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_SECONDS = 60;

/** A catalog item's videos: each is uploaded and compressed on pick; the list is saved with the item. */
export function VideoUpload({
  value,
  onChange,
  onBusyChange,
  error,
}: {
  value: string[];
  onChange: (update: (urls: string[]) => string[]) => void;
  onBusyChange: (busy: boolean) => void;
  error?: string;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_BYTES) {
      toast.error("The video is larger than 50 MB. Pick a shorter one.");
      return;
    }
    if (asset.duration && asset.duration > (MAX_SECONDS + 1) * 1000) {
      toast.error(`Product videos can be at most ${MAX_SECONDS} seconds long.`);
      return;
    }
    const type = asset.mimeType ?? "video/mp4";
    const name = asset.fileName ?? (type.includes("quicktime") ? "video.mov" : "video.mp4");
    const body = new FormData();
    if (Platform.OS === "web" && asset.file) body.append("file", asset.file);
    else body.append("file", { uri: asset.uri, name, type } as unknown as Blob);
    setBusy(true);
    onBusyChange(true);
    try {
      const { url } = await api<{ url: string }>("/merchant/catalog/videos", { method: "POST", body });
      onChange((urls) => [...urls, url]);
    } catch (err) {
      const e = asApiError(err);
      toast.error(e.fieldErrors.file ?? e.message);
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Txt size={14} weight="600">
        Videos <Txt size={14} muted>(optional)</Txt>
      </Txt>
      {value.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {value.map((url, i) => (
            <View key={url} style={styles.tile}>
              <RemoteImage url={videoPoster(url)} style={StyleSheet.absoluteFill} />
              <Play size={26} color="#fff" fill="#fff" />
              <IconButton
                icon={Trash2}
                label={`Remove video ${i + 1}`}
                size={34}
                iconSize={16}
                color="#fff"
                background="rgba(0,0,0,0.6)"
                style={{ position: "absolute", top: 4, right: 4 }}
                onPress={() => onChange((urls) => urls.filter((u) => u !== url))}
              />
            </View>
          ))}
        </View>
      ) : null}
      {value.length < MAX_VIDEOS ? (
        <Button
          title={busy ? "Uploading and compressing…" : value.length ? "Add another video" : "Upload a video"}
          icon={Video}
          variant="outline"
          loading={busy}
          disabled={busy}
          onPress={() => void pick()}
        />
      ) : null}
      {error ? (
        <FieldError message={error} />
      ) : (
        <Txt size={12} muted>
          Up to {MAX_VIDEOS} videos, {MAX_SECONDS} seconds and 50 MB each.
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { width: 104, height: 104, borderRadius: 16, overflow: "hidden", backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
});
