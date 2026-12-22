import { router } from "expo-router";
import { Clapperboard, MapPin, MessagesSquare, TicketPercent, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useApi } from "@/hooks/use-api";
import { ApiError, del, post } from "@/lib/api";
import { formatDistance } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { ChatCard, ChatSummary } from "@/lib/types";
import { CategoryIcon, RemoteImage } from "./brand";
import { SavedIcon } from "./saved-icon";
import { useToast } from "./toast";
import { Button, EmptyState, ErrorState, IconButton, Skeleton, Txt } from "./ui";

const PATH: Record<ChatCard["kind"], string> = { item: "items", offer: "offers", shop: "shops", reel: "reels" };

function openCard(card: ChatCard, onOffer: (id: number) => void) {
  if (card.kind === "offer") onOffer(card.id);
  else if (card.kind === "item") router.push(`/items/${card.id}`);
  else if (card.kind === "shop") router.push(`/shops/${card.id}`);
  else router.navigate(`/reels?reel=${card.id}`);
}

function Card({ card, onOffer }: { card: ChatCard; onOffer: (id: number) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [saved, setSaved] = useState(card.is_saved);
  const [busy, setBusy] = useState(false);
  const distance = formatDistance(card.distance_m);
  const where = [distance && `${distance} away`, card.detail].filter(Boolean).join(" · ");
  const Icon = card.kind === "reel" ? Clapperboard : TicketPercent;

  async function toggle() {
    const next = !saved;
    const path = `/customer/${PATH[card.kind]}/${card.id}/save`;
    setSaved(next);
    setBusy(true);
    try {
      await (next ? post(path) : del(path));
      toast.success(next ? "Saved" : "Removed from saved");
    } catch (err) {
      setSaved(!next);
      toast.error(err instanceof ApiError ? err.message : "Couldn't update Saved");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        onPress={() => openCard(card, onOffer)}
        accessibilityRole="button"
        accessibilityLabel={[card.title, card.label, where].filter(Boolean).join(", ")}
        style={({ pressed }) => [styles.cardMain, { opacity: pressed ? 0.7 : 1 }]}
      >
        <RemoteImage
          url={card.image_url}
          style={styles.picture}
          fallback={
            <View style={[styles.picture, { backgroundColor: colors.secondary }]}>
              {card.kind === "offer" || card.kind === "reel" ? (
                <Icon size={24} color={colors.secondaryForeground} />
              ) : (
                <CategoryIcon name={card.icon ?? undefined} size={24} color={colors.secondaryForeground} />
              )}
            </View>
          }
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={14} weight="600" numberOfLines={2}>
            {card.title}
          </Txt>
          {card.label ? (
            <Txt heading size={16} weight="700" color={colors.primary}>
              {card.label}
            </Txt>
          ) : null}
          {where ? (
            <View style={styles.where}>
              <MapPin size={13} color={colors.mutedForeground} />
              <Txt size={12} muted numberOfLines={1} style={{ flexShrink: 1 }}>
                {where}
              </Txt>
            </View>
          ) : null}
          {card.not_mentioned.length > 0 ? (
            <Txt size={12} weight="500">
              Shop doesn&apos;t mention “{card.not_mentioned.join(", ")}”
            </Txt>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        onPress={() => void toggle()}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ selected: saved }}
        accessibilityLabel={saved ? `Remove ${card.title} from Saved` : `Save ${card.title}`}
        style={styles.save}
      >
        <SavedIcon size={20} color={saved ? colors.brand : colors.mutedForeground} fill={saved ? colors.brand : "transparent"} />
      </Pressable>
    </View>
  );
}

/** What an answer found: products, offers, shops and reels, looked up by our server. */
export function ChatCards({ cards, onOffer }: { cards: ChatCard[]; onOffer: (id: number) => void }) {
  return (
    <View style={{ gap: 8 }}>
      {cards.map((card) => (
        <Card key={`${card.kind}-${card.id}`} card={card} onOffer={onOffer} />
      ))}
    </View>
  );
}

/** "21 Dec, 10:06 PM"; written by hand because not every phone's JavaScript has all date formats. */
function when(iso: string): string {
  const d = new Date(iso);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${month}, ${d.getHours() % 12 || 12}:${minutes} ${d.getHours() < 12 ? "AM" : "PM"}`;
}

/** The customer's old chats, newest first; open or delete one. */
export function ChatHistory({ onOpen, onDeleted }: { onOpen: (id: number) => void; onDeleted: (id: number) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const { data, setData, error, reload } = useApi<ChatSummary[]>("/customer/chats");
  const [confirming, setConfirming] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function remove(id: number) {
    setDeleting(true);
    try {
      await del(`/customer/chats/${id}`);
      setData((prev) => (prev ?? []).filter((c) => c.id !== id));
      onDeleted(id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete the chat");
    } finally {
      setDeleting(false);
      setConfirming(null);
    }
  }

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (!data) return <Skeleton height={64} />;
  if (data.length === 0) {
    return <EmptyState icon={MessagesSquare} title="No chats yet" description="Your chats with the assistant are kept here." />;
  }
  return (
    <View style={{ gap: 8 }}>
      {data.map((chat) => (
        <View key={chat.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable
            onPress={() => onOpen(chat.id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.old, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Txt size={14} weight="600" numberOfLines={1}>
              {chat.title}
            </Txt>
            <Txt size={12} muted>
              {when(chat.updated_at)}
            </Txt>
          </Pressable>
          {confirming === chat.id ? (
            <>
              <Button title="Keep" variant="ghost" onPress={() => setConfirming(null)} style={styles.small} />
              <Button title="Delete" variant="destructive" loading={deleting} onPress={() => void remove(chat.id)} style={[styles.small, { marginRight: 8 }]} />
            </>
          ) : (
            <IconButton icon={Trash2} iconSize={19} color={colors.mutedForeground} label={`Delete chat: ${chat.title}`} onPress={() => setConfirming(chat.id)} />
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 18 },
  cardMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, paddingRight: 0 },
  picture: { width: 56, height: 56, borderRadius: 14, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  where: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  save: { width: 48, minHeight: 48, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  old: { flex: 1, minWidth: 0, minHeight: 60, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8 },
  small: { paddingHorizontal: 12 },
});
