import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Flag, MessageCircle, Send, Store, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from "react-native";
import { useApi } from "@/hooks/use-api";
import { ApiError, del, post } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { REPORT_REASONS } from "@/lib/constants";
import { priceLabel, timeAgo } from "@/lib/format";
import { FONTS, useTheme } from "@/lib/theme";
import type { Reel, ReelComment, ReportReason } from "@/lib/types";
import { Sheet } from "./sheet";
import { useToast } from "./toast";
import { Button, ErrorState, FieldError, IconButton, Skeleton, Txt } from "./ui";

// ---------- Share ----------

/** The phone's share sheet (or copy the link on web). Returns true when the reel was shared. */
export async function shareReel(id: number, title: string, onCopied: () => void): Promise<boolean> {
  const url = `${SITE_URL}/customer/reels?reel=${id}`;
  try {
    if (Platform.OS === "web") {
      const nav = globalThis.navigator as Navigator | undefined;
      if (nav && typeof nav.share === "function") await nav.share({ title, text: title, url });
      else {
        await Clipboard.setStringAsync(url);
        onCopied();
      }
    } else {
      const res = await Share.share({ title, message: `${title}\n${url}`, url });
      if (res.action === Share.dismissedAction) return false;
    }
  } catch {
    return false;
  }
  post(`/customer/reels/${id}/share`).catch(() => {});
  return true;
}

function confirm(message: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert(message, undefined, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: "Delete", style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

// ---------- Comments ----------

function CommentRow({ comment, onDelete, nested = false }: { comment: ReelComment; onDelete: (c: ReelComment) => void; nested?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[{ gap: 4 }, nested && { marginLeft: 20, borderLeftWidth: 2, borderLeftColor: colors.primary + "4d", paddingLeft: 12 }]}>
      <View style={styles.row}>
        {comment.is_shop ? <Store size={14} color={colors.primary} /> : null}
        <Txt size={14} weight="600">
          {comment.author_name}
        </Txt>
        {comment.is_shop ? (
          <View style={{ backgroundColor: colors.primary + "1a", borderRadius: 4, paddingHorizontal: 6 }}>
            <Txt size={10} weight="700" color={colors.primary}>
              SHOP
            </Txt>
          </View>
        ) : null}
        <Txt size={12} muted>
          {timeAgo(comment.created_at)}
        </Txt>
      </View>
      <Txt size={14}>{comment.body}</Txt>
      {comment.is_mine ? (
        <Pressable
          onPress={() => onDelete(comment)}
          accessibilityRole="button"
          accessibilityLabel={`Delete comment by ${comment.author_name}`}
          style={[styles.row, { minHeight: 30 }]}
        >
          <Trash2 size={14} color={colors.mutedForeground} />
          <Txt size={12} muted>
            Delete
          </Txt>
        </Pressable>
      ) : null}
      {comment.replies.length > 0 ? (
        <View style={{ gap: 12, marginTop: 4 }}>
          {comment.replies.map((r) => (
            <CommentRow key={r.id} comment={r} onDelete={onDelete} nested />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function CommentsPanel({ reelId, onCountChange }: { reelId: number; onCountChange: (delta: number) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const base = `/customer/reels/${reelId}/comments`;
  const { data, error, reload } = useApi<ReelComment[]>(base);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  async function send() {
    const body = text.trim();
    if (!body) return setFieldError("Write something first");
    if (body.length > 300) return setFieldError("Keep it under 300 characters");
    setSending(true);
    setFieldError(null);
    try {
      await post(base, { body });
      setText("");
      onCountChange(1);
      reload();
    } catch (err) {
      setFieldError(err instanceof ApiError ? (err.fieldErrors.body ?? err.message) : "Couldn't post. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function remove(c: ReelComment) {
    if (!(await confirm("Delete this comment?"))) return;
    try {
      await del(`${base}/${c.id}`);
      onCountChange(-(1 + c.replies.length));
      toast.success("Comment deleted");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete");
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        {error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !data ? (
          <>
            <Skeleton height={48} />
            <Skeleton height={48} />
          </>
        ) : data.length === 0 ? (
          <View style={{ alignItems: "center", gap: 8, paddingVertical: 40 }}>
            <MessageCircle size={32} color={colors.mutedForeground} />
            <Txt size={14} muted>
              No comments yet. Be the first!
            </Txt>
          </View>
        ) : (
          data.map((c) => <CommentRow key={c.id} comment={c} onDelete={remove} />)
        )}
      </ScrollView>
      <View style={[styles.composer, { borderTopColor: colors.border }]}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            maxLength={300}
            multiline
            placeholder="Add a comment…"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Add a comment"
            style={[
              styles.commentInput,
              {
                backgroundColor: colors.card,
                borderColor: fieldError ? colors.destructive : colors.input,
                color: colors.foreground,
                fontFamily: FONTS.body["400"],
              },
            ]}
          />
          <IconButton
            icon={Send}
            label="Post"
            onPress={() => void send()}
            background={colors.primary}
            color={colors.primaryForeground}
            size={46}
            iconSize={20}
            style={{ borderRadius: 14, opacity: sending ? 0.5 : 1 }}
          />
        </View>
        {fieldError ? <FieldError message={fieldError} /> : null}
      </View>
    </View>
  );
}

export function CommentsSheet({
  reelId,
  count,
  onClose,
  onCountChange,
}: {
  reelId: number | null;
  count: number;
  onClose: () => void;
  onCountChange: (delta: number) => void;
}) {
  return (
    <Sheet
      open={reelId !== null}
      onClose={onClose}
      title="Comments"
      description={count === 1 ? "1 comment" : `${count} comments`}
      scroll={false}
      height={0.75}
    >
      {reelId !== null ? <CommentsPanel key={reelId} reelId={reelId} onCountChange={onCountChange} /> : null}
    </Sheet>
  );
}

// ---------- Report ----------

/** Customers report a reel to the admins. It is never hidden automatically. */
export function ReportSheet({ reelId, onClose, onReported }: { reelId: number | null; onClose: () => void; onReported: (id: number) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  function close() {
    setReason(null);
    setNote("");
    setError(null);
    onClose();
  }

  async function submit() {
    if (reelId === null) return;
    if (!reason) return setError("Pick a reason");
    if (reason === "other" && !note.trim()) return setError("Tell us what is wrong");
    setSending(true);
    setError(null);
    try {
      await post(`/customer/reels/${reelId}/report`, { reason, note: note.trim() || null });
      toast.success("Thanks, our team will review this");
      onReported(reelId);
      close();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.info("You have already reported this reel");
        onReported(reelId);
        close();
      } else {
        setError(err instanceof ApiError ? (err.fieldErrors.note ?? err.message) : "Couldn't send. Try again.");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet open={reelId !== null} onClose={close} title="Report reel" description="Your report is private. Our team checks it and takes action if needed.">
      <Txt size={14} weight="600">
        Why are you reporting this?
      </Txt>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {REPORT_REASONS.map((r) => {
          const on = reason === r.value;
          return (
            <Pressable
              key={r.value}
              onPress={() => setReason(r.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[
                styles.reason,
                { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary + "0d" : colors.card },
              ]}
            >
              <View style={[styles.radio, { borderColor: on ? colors.primary : colors.input }]}>
                {on ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={14} weight="600">
                  {r.label}
                </Txt>
                <Txt size={12} muted>
                  {r.hint}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ gap: 6 }}>
        <Txt size={14} weight="600">
          Details{reason !== "other" ? <Txt size={14} muted> (optional)</Txt> : null}
        </Txt>
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={300}
          multiline
          accessibilityLabel="Details"
          style={[
            styles.commentInput,
            { minHeight: 70, backgroundColor: colors.card, borderColor: colors.input, color: colors.foreground, fontFamily: FONTS.body["400"] },
          ]}
        />
      </View>
      {error ? <FieldError message={error} /> : null}
      <View style={{ flexDirection: "row", gap: 10, justifyContent: "flex-end" }}>
        <Button title="Cancel" variant="outline" onPress={close} />
        <Button title="Send report" icon={Flag} variant="destructive" loading={sending} onPress={() => void submit()} />
      </View>
    </Sheet>
  );
}

// ---------- Products ----------

export function ProductsSheet({ reel, onClose }: { reel: Reel | null; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <Sheet open={reel !== null} onClose={onClose} title="Products in this reel" description={reel?.shop_name ?? undefined}>
      <View style={{ gap: 8 }}>
        {reel?.products.map((p) => (
          <View key={p.id} style={[styles.product, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Txt weight="600" style={{ flex: 1 }}>
              {p.name}
            </Txt>
            <Txt size={14} weight="700" color={colors.primary}>
              {priceLabel(p)}
            </Txt>
          </View>
        ))}
      </View>
      {reel ? (
        <Button
          title="Open shop"
          icon={Store}
          onPress={() => {
            onClose();
            router.push(`/shops/${reel.shop_id}`);
          }}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  composer: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12, gap: 6 },
  commentInput: { flex: 1, minHeight: 46, maxHeight: 120, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  reason: { flexDirection: "row", alignItems: "flex-start", gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center", justifyContent: "center", marginTop: 2 },
  radioDot: { width: 8, height: 8, borderRadius: 4 },
  product: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
});
