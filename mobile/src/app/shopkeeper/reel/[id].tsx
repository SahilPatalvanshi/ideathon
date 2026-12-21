import { useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { Eye, Heart, MessageCircle, Reply, Save, Share2, Trash2 } from "lucide-react-native";
import { SavedIcon } from "@/components/saved-icon";
import { useState } from "react";
import { View } from "react-native";
import { AppHeader } from "@/components/app-header";
import { confirmAction, goBack, ReelStatusBadge } from "@/components/merchant";
import { ReelAttachments } from "@/components/reel-attach";
import { Screen } from "@/components/screen";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, ErrorState, Field, FormAlert, SectionTitle, Skeleton, Txt } from "@/components/ui";
import { useApi } from "@/hooks/use-api";
import { del, mediaSource, patch, post } from "@/lib/api";
import { formatCount, timeAgo } from "@/lib/format";
import { asApiError } from "@/lib/forms";
import { useTheme } from "@/lib/theme";
import type { Reel, ReelComment, ReelOptions } from "@/lib/types";

export default function ReelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const reel = useApi<Reel>(`/shopkeeper/reels/${id}`);
  return (
    <View style={{ flex: 1 }}>
      <AppHeader back={() => goBack("/shopkeeper/reels")} />
      {reel.error ? (
        <Screen>
          <ErrorState message={reel.error.message} onRetry={reel.reload} />
        </Screen>
      ) : !reel.data ? (
        <Screen>
          <Skeleton height={420} />
        </Screen>
      ) : (
        <ReelDetail key={reel.data.id} reel={reel.data} onChanged={reel.reload} />
      )}
    </View>
  );
}

function Player({ url }: { url: string }) {
  const source = mediaSource(url);
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
  });
  return (
    <View style={{ aspectRatio: 9 / 16, maxHeight: 480, width: "100%", borderRadius: 16, overflow: "hidden", backgroundColor: "#000", alignSelf: "center" }}>
      <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls />
    </View>
  );
}

function ReelDetail({ reel, onChanged }: { reel: Reel; onChanged: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const options = useApi<ReelOptions>("/shopkeeper/reel-options");
  const [caption, setCaption] = useState(reel.caption ?? "");
  const [offerId, setOfferId] = useState<number | null>(reel.offer?.id ?? null);
  const [productIds, setProductIds] = useState<number[]>(reel.products.map((p) => p.id));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);

  // Keep an attached offer that has since ended selectable.
  const opts: ReelOptions | null =
    options.data && reel.offer && !options.data.offers.some((o) => o.id === reel.offer!.id)
      ? { ...options.data, offers: [reel.offer, ...options.data.offers] }
      : options.data;

  async function save() {
    setBusy("save");
    setError(null);
    try {
      await patch(`/shopkeeper/reels/${reel.id}`, { caption: caption.trim(), offer_id: offerId, product_ids: productIds });
      toast.success("Reel saved");
      onChanged();
    } catch (err) {
      const e = asApiError(err);
      setError(Object.values(e.fieldErrors)[0] ?? e.message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!(await confirmAction("Delete this reel?", "The video, its likes and comments are removed for good."))) return;
    setBusy("delete");
    try {
      await del(`/shopkeeper/reels/${reel.id}`);
      toast.success("Reel deleted");
      goBack("/shopkeeper/reels");
    } catch (err) {
      toast.error(asApiError(err).message);
      setBusy(null);
    }
  }

  return (
    <Screen>
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ReelStatusBadge status={reel.status} />
          <Txt size={13} muted>Posted {timeAgo(reel.created_at)}</Txt>
          {reel.open_reports ? <Badge label={`${reel.open_reports} reports`} color={colors.destructive} background={colors.destructiveSoft} /> : null}
        </View>
        {reel.status === "live" && reel.video_url ? (
          <Player url={reel.video_url} />
        ) : reel.status === "processing" ? (
          <Card><Txt size={14} muted>We are compressing your video. It goes live in a minute; pull down on the Reels tab to check.</Txt></Card>
        ) : reel.status === "failed" ? (
          <FormAlert message={reel.error ?? "This video couldn't be processed. Delete it and try another one."} />
        ) : (
          <Card><Txt size={14} muted>An admin has hidden this reel after reports.</Txt></Card>
        )}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
          {[
            [Eye, reel.views, "views"],
            [Heart, reel.likes, "likes"],
            [SavedIcon, reel.saves, "saves"],
            [MessageCircle, reel.comments, "comments"],
            [Share2, reel.shares, "shares"],
          ].map(([Icon, n, label]) => {
            const I = Icon as typeof Eye;
            return (
              <View key={label as string} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <I size={16} color={colors.brand} />
                <Txt size={14} weight="700">{formatCount(n as number)}</Txt>
                <Txt size={13} muted>{label as string}</Txt>
              </View>
            );
          })}
        </View>

        <Card style={{ gap: 16 }}>
          <Txt weight="700">Edit reel</Txt>
          {error ? <FormAlert message={error} /> : null}
          <Field label="Caption" value={caption} onChangeText={setCaption} maxLength={300} multiline style={{ minHeight: 70, textAlignVertical: "top" }} />
          <ReelAttachments options={opts} offerId={offerId} productIds={productIds} onOffer={setOfferId} onProducts={setProductIds} />
          <Button title={busy === "save" ? "Saving…" : "Save changes"} icon={Save} loading={busy === "save"} disabled={busy !== null} onPress={save} />
        </Card>

        <Comments reelId={reel.id} />

        <Button title="Delete reel" icon={Trash2} variant="outline" loading={busy === "delete"} disabled={busy !== null} onPress={remove} />
      </View>
    </Screen>
  );
}

function Comments({ reelId }: { reelId: number }) {
  const { colors } = useTheme();
  const toast = useToast();
  const { data, error, reload } = useApi<ReelComment[]>(`/shopkeeper/reels/${reelId}/comments`);
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send(commentId: number) {
    if (!text.trim()) return;
    setSending(true);
    try {
      await post(`/shopkeeper/reels/${reelId}/comments/${commentId}/replies`, { body: text.trim() });
      setText("");
      setReplyTo(null);
      reload();
    } catch (err) {
      toast.error(asApiError(err).message);
    } finally {
      setSending(false);
    }
  }

  async function remove(commentId: number) {
    if (!(await confirmAction("Delete this comment?", "It is removed for everyone."))) return;
    try {
      await del(`/shopkeeper/reels/${reelId}/comments/${commentId}`);
      reload();
    } catch (err) {
      toast.error(asApiError(err).message);
    }
  }

  function renderComment(c: ReelComment, depth: number) {
    return (
      <View key={c.id} style={{ gap: 6, marginLeft: depth * 18, paddingVertical: 8, borderTopWidth: depth ? 0 : 1, borderTopColor: colors.border }}>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          <Txt size={14} weight="700">{c.author_name}</Txt>
          {c.is_shop ? <Badge label="Your shop" /> : null}
          <Txt size={12} muted>{timeAgo(c.created_at)}</Txt>
        </View>
        <Txt size={14}>{c.body}</Txt>
        <View style={{ flexDirection: "row", gap: 4 }}>
          {depth === 0 ? <Button title="Reply" icon={Reply} variant="ghost" size="sm" onPress={() => setReplyTo(replyTo === c.id ? null : c.id)} /> : null}
          <Button title="Delete" icon={Trash2} variant="ghost" size="sm" onPress={() => void remove(c.id)} />
        </View>
        {replyTo === c.id ? (
          <View style={{ gap: 8 }}>
            <Field label={`Reply to ${c.author_name}`} value={text} onChangeText={setText} maxLength={500} autoFocus />
            <Button title="Send reply" size="sm" loading={sending} onPress={() => void send(c.id)} style={{ alignSelf: "flex-start" }} />
          </View>
        ) : null}
        {c.replies.map((r) => renderComment(r, depth + 1))}
      </View>
    );
  }

  return (
    <View>
      <SectionTitle title="Comments" />
      {error ? (
        <Txt size={13} muted>{error.message}</Txt>
      ) : !data ? (
        <Skeleton height={80} />
      ) : data.length === 0 ? (
        <Txt size={14} muted>No comments yet.</Txt>
      ) : (
        <View>{data.map((c) => renderComment(c, 0))}</View>
      )}
    </View>
  );
}
