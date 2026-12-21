import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { CircleCheck, Upload, Video } from "lucide-react-native";
import { useState } from "react";
import { Platform, View } from "react-native";
import { AppHeader } from "@/components/app-header";
import { goBack } from "@/components/merchant";
import { ReelAttachments } from "@/components/reel-attach";
import { Screen } from "@/components/screen";
import { useToast } from "@/components/toast";
import { Button, Card, ErrorState, Field, FormAlert, PageHeader, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { asApiError } from "@/lib/forms";
import { useTheme } from "@/lib/theme";
import type { Reel, ReelOptions } from "@/lib/types";

const MAX_BYTES = 50 * 1024 * 1024;

export default function NewReelScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const options = useApi<ReelOptions>("/shopkeeper/reel-options");
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [caption, setCaption] = useState("");
  const [offerId, setOfferId] = useState<number | null>(null);
  const [productIds, setProductIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 1, videoMaxDuration: 90 });
    if (result.canceled || !result.assets[0]) return;
    const a = result.assets[0];
    if (a.fileSize && a.fileSize > MAX_BYTES) {
      setError("The video is larger than 50 MB. Pick a shorter one.");
      return;
    }
    if (a.duration && a.duration > 91_000) {
      setError("Reels can be at most 90 seconds long.");
      return;
    }
    setError(null);
    setAsset(a);
  }

  async function upload() {
    if (!asset) {
      setError("Pick a video first.");
      return;
    }
    const body = new FormData();
    const type = asset.mimeType ?? "video/mp4";
    const name = asset.fileName ?? (type.includes("quicktime") ? "reel.mov" : "reel.mp4");
    if (Platform.OS === "web" && asset.file) body.append("video", asset.file);
    else body.append("video", { uri: asset.uri, name, type } as unknown as Blob);
    if (caption.trim()) body.append("caption", caption.trim());
    if (offerId !== null) body.append("offer_id", String(offerId));
    if (productIds.length) body.append("product_ids", productIds.join(","));

    setUploading(true);
    setError(null);
    try {
      await api<Reel>("/shopkeeper/reels", { method: "POST", body });
      toast.success("Uploaded! Your reel goes live once it's processed.");
      router.replace("/shopkeeper/reels");
    } catch (err) {
      const e = asApiError(err);
      setError(Object.values(e.fieldErrors)[0] ?? e.message);
      setUploading(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <AppHeader back={() => goBack("/shopkeeper/reels")} />
      <Screen>
        <PageHeader eyebrow="Reels" title="Post a reel" description="MP4, MOV or WebM, up to 90 seconds and 50 MB." />
        {options.error ? (
          <ErrorState message={options.error.message} onRetry={options.reload} />
        ) : (
          <View style={{ gap: 18 }}>
            {error ? <FormAlert message={error} /> : null}
            <Card style={{ alignItems: "center", gap: 10, paddingVertical: 26 }}>
              {asset ? <CircleCheck size={30} color={colors.success} /> : <Video size={30} color={colors.brand} />}
              <Txt weight="600" center>
                {asset ? (asset.fileName ?? "Video selected") : "No video yet"}
              </Txt>
              {asset?.duration ? <Txt size={13} muted>{Math.round(asset.duration / 1000)} seconds</Txt> : null}
              <Button title={asset ? "Pick another video" : "Pick a video"} variant="outline" onPress={pick} />
            </Card>
            <Field label="Caption" optional value={caption} onChangeText={setCaption} maxLength={300} multiline placeholder="What's in the video?" style={{ minHeight: 70, textAlignVertical: "top" }} />
            <ReelAttachments options={options.data} offerId={offerId} productIds={productIds} onOffer={setOfferId} onProducts={setProductIds} />
            <Button title={uploading ? "Uploading…" : "Upload reel"} icon={Upload} size="lg" loading={uploading} onPress={upload} />
          </View>
        )}
      </Screen>
    </View>
  );
}
