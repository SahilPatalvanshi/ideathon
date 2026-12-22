import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronDown, Clapperboard, Clock, Copy, Eye, Heart, MapPin, MessageCircle, Play, Store } from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { daysLeft, endsLabel, formatDay, formatDistance, inr } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { Offer, Reel } from "@/lib/types";
import { OfferTypeIcon, RemoteImage } from "./brand";
import { SaveButton } from "./save-button";
import { useToast } from "./toast";
import { Badge, Button, Txt } from "./ui";

function CouponCode({ code }: { code: string }) {
  const { colors } = useTheme();
  const toast = useToast();
  return (
    <View style={[styles.coupon, { borderColor: colors.primary + "66", backgroundColor: colors.accent }]}>
      <Txt size={12} muted style={{ flexShrink: 1 }}>
        Code{" "}
        <Txt size={14} weight="800" style={{ letterSpacing: 1.5 }} selectable>
          {code}
        </Txt>
      </Txt>
      <Button
        title="Copy"
        icon={Copy}
        size="sm"
        variant="ghost"
        accessibilityLabel={`Copy coupon code ${code}`}
        onPress={() => {
          Clipboard.setStringAsync(code)
            .then(() => toast.success(`Copied ${code}`))
            .catch(() => toast.error("Couldn't copy. Long-press the code to copy it."));
        }}
      />
    </View>
  );
}

/** An offer: headline badge, kind, title, price, shop and how long it runs. */
export function OfferCard({ offer, showShop = true, onOpen }: { offer: Offer; showShop?: boolean; onOpen?: () => void }) {
  const { colors } = useTheme();
  const [termsOpen, setTermsOpen] = useState(false);
  const live = offer.status === "live";
  const urgent = live && daysLeft(offer.end_date) <= 3;
  const price = typeof offer.details.price === "number" ? offer.details.price : null;
  const usual = typeof offer.details.usual_price === "number" ? offer.details.usual_price : null;
  const coupon = typeof offer.details.coupon_code === "string" ? offer.details.coupon_code : null;
  const showSummary = offer.summary && offer.summary.toLowerCase() !== offer.title.toLowerCase();
  const timeColor =
    offer.status === "scheduled" ? colors.map : !live ? colors.mutedForeground : urgent ? colors.warning : colors.success;

  const body = (
    <>
      <View style={styles.rowBetween}>
        <View style={[styles.headline, { backgroundColor: live ? colors.primary : colors.muted }]}>
          <Txt size={14} weight="800" color={live ? colors.primaryForeground : colors.mutedForeground} numberOfLines={1}>
            {offer.headline}
          </Txt>
        </View>
        {offer.status !== "live" ? (
          <Badge
            label={offer.status === "scheduled" ? "Scheduled" : "Ended"}
            background="transparent"
            border={offer.status === "scheduled" ? colors.map + "55" : colors.border}
            color={offer.status === "scheduled" ? colors.map : colors.mutedForeground}
          />
        ) : null}
        {typeof offer.is_saved === "boolean" ? (
          <SaveButton path={`/customer/offers/${offer.id}/save`} name={offer.title} initial={offer.is_saved} style={{ marginTop: -8, marginRight: -10, marginBottom: -8 }} />
        ) : null}
      </View>

      <View style={[styles.row, { marginTop: 10 }]}>
        <OfferTypeIcon name={offer.type_icon} size={14} color={colors.brand} />
        <Txt size={12} weight="500" muted>
          {offer.type_name}
        </Txt>
      </View>
      <Txt weight="600" numberOfLines={2} style={{ marginTop: 4 }}>
        {offer.title}
      </Txt>
      {showSummary ? (
        <Txt size={14} muted numberOfLines={2}>
          {offer.summary}
        </Txt>
      ) : null}
      {price !== null && usual !== null ? (
        <Txt size={14} style={{ marginTop: 4 }}>
          <Txt size={14} weight="700">
            ₹{inr(price)}
          </Txt>{" "}
          <Txt size={14} muted style={{ textDecorationLine: "line-through" }}>
            ₹{inr(usual)}
          </Txt>
        </Txt>
      ) : null}

      {showShop && offer.shop_name ? (
        <View style={[styles.row, { marginTop: 8 }]}>
          <Store size={14} color={colors.mutedForeground} />
          <Txt size={14} muted numberOfLines={1} style={{ flexShrink: 1 }}>
            {offer.shop_name}
            {offer.shop_area ? ` · ${offer.shop_area}` : ""}
          </Txt>
          {typeof offer.distance_m === "number" ? (
            <Txt size={14} weight="600" color={colors.map}>
              · {formatDistance(offer.distance_m)}
            </Txt>
          ) : null}
        </View>
      ) : null}

      {coupon && live ? <CouponCode code={coupon} /> : null}

      <View style={[styles.row, { marginTop: 12 }]}>
        <Clock size={14} color={timeColor} />
        <Txt size={12} weight="500" color={timeColor}>
          {offer.status === "scheduled" ? `Starts ${formatDay(offer.start_date)}` : endsLabel(offer.end_date)}
        </Txt>
      </View>

      {offer.terms ? (
        <View style={{ marginTop: 6 }}>
          <Pressable
            onPress={() => setTermsOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: termsOpen }}
            style={[styles.row, { minHeight: 32 }]}
          >
            <ChevronDown size={14} color={colors.mutedForeground} style={{ transform: [{ rotate: termsOpen ? "180deg" : "0deg" }] }} />
            <Txt size={12} weight="600" muted>
              Conditions
            </Txt>
          </Pressable>
          {termsOpen ? (
            <Txt size={14} muted>
              {offer.terms}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </>
  );

  const cardStyle = [
    styles.card,
    { backgroundColor: colors.card, borderColor: colors.border, opacity: offer.status === "ended" ? 0.7 : 1 },
  ];

  if (!onOpen) return <View style={cardStyle}>{body}</View>;
  return (
    <Pressable
      onPress={onOpen}
      // The card holds its own buttons (copy code, conditions); a <button> inside a <button> is invalid HTML on web.
      accessibilityRole={Platform.OS === "web" ? undefined : "button"}
      accessibilityLabel={`Open offer: ${offer.headline}, ${offer.title}${offer.shop_name ? ` at ${offer.shop_name}` : ""}`}
      style={({ pressed }) => [cardStyle, pressed && { borderColor: colors.primary + "66", backgroundColor: colors.accent }]}
    >
      {body}
    </Pressable>
  );
}

export const REEL_GRADIENTS: [string, string, string][] = [
  ["#5a2aa0", "#7c3aed", "#e2561a"],
  ["#2563eb", "#6366f1", "#7c3aed"],
  ["#3b1f73", "#7c4ae8", "#b79cff"],
  ["#10b981", "#14b8a6", "#0891b2"],
  ["#e2561a", "#c026d3", "#5a2aa0"],
];

/** A reel tile: cover (or a gradient), offer badge, caption and counts. */
export function ReelCard({ reel, index = 0, showShop = true }: { reel: Reel; index?: number; showShop?: boolean }) {
  const { colors } = useTheme();
  const fallback = (
    <LinearGradient colors={REEL_GRADIENTS[index % REEL_GRADIENTS.length]!} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}>
      <View style={styles.reelIcon}>
        <Clapperboard size={40} color="rgba(255,255,255,0.85)" />
      </View>
    </LinearGradient>
  );
  return (
    <View style={styles.reel}>
      <RemoteImage url={reel.thumbnail_url} style={StyleSheet.absoluteFill} fallback={fallback} />
      <LinearGradient colors={["transparent", "rgba(0,0,0,0.1)", "rgba(0,0,0,0.8)"]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      {reel.thumbnail_url && reel.status === "live" ? (
        <View style={styles.reelIcon}>
          <Play size={40} color="rgba(255,255,255,0.92)" fill="rgba(255,255,255,0.92)" />
        </View>
      ) : null}
      {reel.offer?.status === "live" ? (
        <View style={styles.reelBadge}>
          <Txt size={12} weight="700" color={colors.offerText} numberOfLines={1}>
            {reel.offer.headline}
          </Txt>
        </View>
      ) : null}
      <View style={styles.reelInfo}>
        {showShop && reel.shop_name ? (
          <Txt size={12} weight="600" color="rgba(255,255,255,0.85)" numberOfLines={1}>
            {reel.shop_name}
          </Txt>
        ) : null}
        <Txt size={14} weight="600" color="#fff" numberOfLines={2} lineHeight={18}>
          {reel.caption}
        </Txt>
        <View style={[styles.row, { marginTop: 6, gap: 10 }]}>
          {[
            { Icon: Eye, n: reel.views, label: "Views" },
            { Icon: Heart, n: reel.likes, label: "Likes" },
            { Icon: MessageCircle, n: reel.comments, label: "Comments" },
          ].map(({ Icon, n, label }) => (
            <View key={label} style={styles.row} accessibilityLabel={`${label}: ${n}`}>
              <Icon size={13} color="rgba(255,255,255,0.85)" />
              <Txt size={12} color="rgba(255,255,255,0.85)">
                {inr(n)}
              </Txt>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** "Satellite, Ahmedabad"-style line with a pin icon. */
export function PlaceLine({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <MapPin size={14} color={colors.brand} />
      <Txt size={14} muted style={{ flexShrink: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowBetween: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  headline: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 1 },
  coupon: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 14,
    paddingLeft: 12,
    paddingVertical: 2,
  },
  reel: { aspectRatio: 9 / 14, borderRadius: 18, overflow: "hidden", backgroundColor: "#18181b" },
  reelIcon: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", bottom: "16%" },
  reelBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: "88%",
  },
  reelInfo: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 12 },
});
