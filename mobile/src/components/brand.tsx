import {
  AtSign,
  Car,
  CookingPot,
  Dumbbell,
  Footprints,
  Gamepad2,
  Gift,
  IndianRupee,
  Layers,
  Package,
  PartyPopper,
  Percent,
  Scissors,
  Shirt,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Ticket,
  TrendingDown,
  Trophy,
  Truck,
  Users,
  Utensils,
  Watch,
  type LucideIcon,
} from "lucide-react-native";
import { Image } from "expo-image";
import { useId, useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient as SvgGradient, Path, Rect, Stop } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { mediaSource } from "@/lib/api";
import { initials } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { Txt } from "./ui";

/** The AasPass mark, same as the website: a white "A" like a shop's roof on a tile of the theme colour, lit up inside. */
export function BrandMark({ size = 36 }: { size?: number }) {
  const { colors } = useTheme();
  const id = useId();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <SvgGradient id={`${id}tile`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={colors.markTile[0]} />
          <Stop offset="1" stopColor={colors.markTile[1]} />
        </SvgGradient>
        <SvgGradient id={`${id}glow`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.markGlow[0]} />
          <Stop offset="1" stopColor={colors.markGlow[1]} />
        </SvgGradient>
      </Defs>
      <Rect width={100} height={100} rx={26} fill={`url(#${id}tile)`} />
      <G transform="translate(17 15) scale(.66)">
        <Path d="M50 11.8 91.9 88.3V96.3H8.1V88.3Z" fill={`url(#${id}glow)`} />
        <Path d="M8.1 88.3 50 11.8 91.9 88.3" fill="none" stroke="#fff" strokeWidth={16.1} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={50} cy={73} r={13} fill="#fff" />
      </G>
    </Svg>
  );
}

const WORDMARKS = {
  "orange-light": require("../../assets/images/brand/wordmark-orange-light.png"),
  "orange-dark": require("../../assets/images/brand/wordmark-orange-dark.png"),
  "violet-light": require("../../assets/images/brand/wordmark-violet-light.png"),
  "violet-dark": require("../../assets/images/brand/wordmark-violet-dark.png"),
};

/** The logo: the mark and the आसPASS lettering, in the colours of the theme. */
export function Brand({ size = 20 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessible accessibilityLabel="AasPass">
      <BrandMark size={size * 1.8} />
      <Image source={WORDMARKS[colors.wordmark]} style={{ height: size, width: (size * 417) / 67 }} contentFit="contain" />
    </View>
  );
}

// ---------- Icons named by the backend ----------

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  footprints: Footprints,
  shirt: Shirt,
  smartphone: Smartphone,
  watch: Watch,
  sparkles: Sparkles,
  "cooking-pot": CookingPot,
  utensils: Utensils,
  "gamepad-2": Gamepad2,
  scissors: Scissors,
  car: Car,
  dumbbell: Dumbbell,
};

export function CategoryIcon({ name, size = 22, color }: { name: string | undefined; size?: number; color?: string }) {
  const Icon = (name && CATEGORY_ICONS[name]) || Store;
  return <Icon size={size} color={color} />;
}

const OFFER_ICONS: Record<string, LucideIcon> = {
  percent: Percent,
  "indian-rupee": IndianRupee,
  gift: Gift,
  package: Package,
  tag: Tag,
  truck: Truck,
  "trending-down": TrendingDown,
  "party-popper": PartyPopper,
  layers: Layers,
  users: Users,
  utensils: Utensils,
  ticket: Ticket,
  "at-sign": AtSign,
  trophy: Trophy,
  sparkles: Sparkles,
};

export function OfferTypeIcon({ name, size = 16, color }: { name: string; size?: number; color?: string }) {
  const Icon = OFFER_ICONS[name] ?? Tag;
  return <Icon size={size} color={color} />;
}

// ---------- Pictures ----------

/** An image from our API (sent with the session) or an outside link. Shows `fallback` without one or on error. */
export function RemoteImage({
  url,
  style,
  fallback,
  contentFit = "cover",
}: {
  url: string | null | undefined;
  style: StyleProp<ViewStyle>;
  fallback?: React.ReactNode;
  contentFit?: "cover" | "contain";
}) {
  const [failed, setFailed] = useState(false);
  const source = mediaSource(url);
  if (!source || failed) return <>{fallback ?? null}</>;
  return <Image source={source} style={style as never} contentFit={contentFit} transition={150} onError={() => setFailed(true)} />;
}

const AVATAR_GRADIENTS: [string, string][] = [
  ["#ff8a3d", "#c8420c"],
  ["#9b6cf0", "#5a2aa0"],
  ["#2cc4b5", "#0f7f78"],
  ["#f6b13a", "#d07a06"],
  ["#f06aa0", "#b52a66"],
  ["#6aa8ff", "#2f64c8"],
];

function gradientFor(name: string): [string, string] {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]!;
}

/** A person's photo, or their initials on a colourful gradient. */
export function UserAvatar({ name, photoUrl, size = 32 }: { name: string | undefined; photoUrl?: string | null; size?: number }) {
  const round = { width: size, height: size, borderRadius: size / 2, overflow: "hidden" as const };
  const fallback = (
    <LinearGradient colors={gradientFor(name ?? "?")} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[round, { alignItems: "center", justifyContent: "center" }]}>
      <Txt weight="700" size={Math.round(size * 0.36)} color="#ffffff">
        {initials(name)}
      </Txt>
    </LinearGradient>
  );
  return <RemoteImage url={photoUrl} style={round} fallback={fallback} />;
}

/** A shop's logo, or its category icon on a soft square. */
export function ShopLogo({ logoUrl, icon, size = 44 }: { logoUrl: string | null | undefined; icon: string | undefined; size?: number }) {
  const { colors } = useTheme();
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.28), overflow: "hidden" as const };
  const fallback = (
    <View style={[box, { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }]}>
      <CategoryIcon name={icon} size={Math.round(size * 0.5)} color={colors.secondaryForeground} />
    </View>
  );
  return <RemoteImage url={logoUrl} style={box} fallback={fallback} />;
}
