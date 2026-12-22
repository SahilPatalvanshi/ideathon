import { useVideoPlayer, VideoView } from "expo-video";
import type { StyleProp, ViewStyle } from "react-native";
import { mediaSource } from "@/lib/api";

/** One video with the phone's own controls. Give it a `key` of the URL when the URL can change. */
export function VideoPlayer({ url, style }: { url: string; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(mediaSource(url));
  return <VideoView player={player} style={[{ backgroundColor: "#000" }, style]} contentFit="contain" nativeControls />;
}
