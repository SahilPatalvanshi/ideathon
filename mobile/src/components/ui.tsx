import { CircleAlert, Eye, EyeOff, RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { FONTS, useTheme, type Colors, type Weight } from "@/lib/theme";

// ---------- Text ----------

interface TxtProps extends TextProps {
  size?: number;
  weight?: Weight;
  heading?: boolean;
  color?: string;
  muted?: boolean;
  center?: boolean;
  lineHeight?: number;
}

/** Text in the AasPass fonts: Plus Jakarta Sans, or Bricolage Grotesque for headings. */
export function Txt({ size = 15, weight = "400", heading, color, muted, center, lineHeight, style, ...props }: TxtProps) {
  const { colors } = useTheme();
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: (heading ? FONTS.heading : FONTS.body)[weight],
          fontSize: size,
          lineHeight: lineHeight ?? Math.round(size * (heading ? 1.2 : 1.45)),
          color: color ?? (muted ? colors.mutedForeground : colors.foreground),
          textAlign: center ? "center" : undefined,
        },
        style,
      ]}
    />
  );
}

// ---------- Buttons ----------

type Variant = "primary" | "outline" | "ghost" | "secondary" | "destructive" | "map";

interface ButtonProps {
  title?: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  /** Colour and fill of the left icon, when not the text colour (e.g. a red filled heart). */
  iconColor?: string;
  iconFill?: string;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  children?: ReactNode;
}

function variantColors(variant: Variant, c: Colors): { bg: string; fg: string; border: string } {
  switch (variant) {
    case "primary":
      return { bg: c.primary, fg: c.primaryForeground, border: c.primary };
    case "outline":
      return { bg: c.card, fg: c.foreground, border: c.input };
    case "secondary":
      return { bg: c.secondary, fg: c.secondaryForeground, border: c.secondary };
    case "destructive":
      return { bg: c.destructive, fg: "#ffffff", border: c.destructive };
    case "map":
      return { bg: c.map, fg: c.mapForeground, border: c.map };
    default:
      return { bg: "transparent", fg: c.foreground, border: "transparent" };
  }
}

export function Button({
  title,
  onPress,
  variant = "primary",
  icon: Icon,
  iconRight: IconRight,
  iconColor,
  iconFill,
  size = "md",
  disabled,
  loading,
  style,
  accessibilityLabel,
  children,
}: ButtonProps) {
  const { colors } = useTheme();
  const v = variantColors(variant, colors);
  const height = size === "sm" ? 36 : size === "lg" ? 50 : 44;
  const fontSize = size === "sm" ? 13 : 15;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: height,
          paddingHorizontal: size === "sm" ? 12 : 18,
          backgroundColor: v.bg,
          borderColor: v.border,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.fg} />
      ) : Icon ? (
        <Icon size={size === "sm" ? 16 : 18} color={iconColor ?? v.fg} fill={iconFill ?? "transparent"} />
      ) : null}
      {title ? (
        <Txt size={fontSize} weight="700" color={v.fg}>
          {title}
        </Txt>
      ) : null}
      {children}
      {IconRight && !loading ? <IconRight size={18} color={v.fg} /> : null}
    </Pressable>
  );
}

export function IconButton({
  icon: Icon,
  onPress,
  label,
  color,
  background,
  size = 44,
  iconSize = 22,
  style,
}: {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  color?: string;
  background?: string;
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center" },
        { backgroundColor: background ?? "transparent", opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Icon size={iconSize} color={color ?? colors.foreground} />
    </Pressable>
  );
}

// ---------- Surfaces ----------

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, padding: padded ? 16 : 0 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Skeleton({ height, width, radius = 14, style }: { height: number; width?: number | `${number}%`; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.6));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View
      style={[{ height, width: width ?? "100%", borderRadius: radius, backgroundColor: colors.skeleton, opacity }, style]}
    />
  );
}

export function Badge({ label, color, background, border, style }: { label: string; color?: string; background?: string; border?: string; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: background ?? colors.secondary, borderColor: border ?? "transparent" },
        style,
      ]}
    >
      <Txt size={12} weight="700" color={color ?? colors.secondaryForeground} numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

/** A pill that can be switched on and off (filters, choices). */
export function Chip({
  label,
  on,
  onPress,
  renderIcon,
  count,
  dim,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  /** Draws the icon in the given colour. */
  renderIcon?: (color: string) => ReactNode;
  count?: number;
  dim?: boolean;
}) {
  const { colors } = useTheme();
  const fg = on ? colors.primaryForeground : dim ? colors.mutedForeground : colors.foreground;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: on ? colors.primary : colors.card,
          borderColor: on ? colors.primary : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {renderIcon ? renderIcon(on ? colors.primaryForeground : colors.brand) : null}
      <Txt size={14} weight="600" color={fg}>
        {label}
      </Txt>
      {count !== undefined ? (
        <View style={[styles.chipCount, { backgroundColor: on ? "rgba(255,255,255,0.22)" : colors.muted }]}>
          <Txt size={12} weight="600" color={on ? colors.primaryForeground : colors.mutedForeground}>
            {count}
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

// ---------- Page bits ----------

export function PageHeader({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: 20 }}>
      {eyebrow ? (
        <Txt size={14} weight="600" color={colors.brand}>
          {eyebrow}
        </Txt>
      ) : null}
      <Txt heading size={26} weight="700" style={{ marginTop: 4 }}>
        {title}
      </Txt>
      {description ? (
        typeof description === "string" ? (
          <Txt muted style={{ marginTop: 8 }}>
            {description}
          </Txt>
        ) : (
          <View style={{ marginTop: 8 }}>{description}</View>
        )
      ) : null}
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Txt heading size={19} weight="700" style={{ flexShrink: 1 }}>
        {title}
      </Txt>
      {action}
    </View>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.empty, { borderColor: colors.border }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.muted }]}>
        <Icon size={24} color={colors.mutedForeground} />
      </View>
      <Txt weight="600" center>
        {title}
      </Txt>
      <Txt size={14} muted center style={{ maxWidth: 320 }}>
        {description}
      </Txt>
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ alignItems: "center", gap: 10, paddingVertical: 32 }}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.destructiveSoft }]}>
        <TriangleAlert size={24} color={colors.destructive} />
      </View>
      <Txt weight="600">Couldn&apos;t load this page</Txt>
      <Txt size={14} muted center>
        {message}
      </Txt>
      {onRetry ? <Button title="Try again" variant="outline" icon={RefreshCw} onPress={onRetry} style={{ marginTop: 6 }} /> : null}
    </Card>
  );
}

export function FormAlert({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.formAlert, { backgroundColor: colors.destructiveSoft, borderColor: colors.destructive + "55" }]}
    >
      <CircleAlert size={16} color={colors.destructive} style={{ marginTop: 2 }} />
      <Txt size={14} weight="500" color={colors.destructive} style={{ flex: 1 }}>
        {message}
      </Txt>
    </View>
  );
}

// ---------- Form fields ----------

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  right?: ReactNode;
}

export function Field({ label, error, hint, optional, right, style, editable = true, ...props }: FieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Txt size={14} weight="600">
        {label}
        {optional ? <Txt size={14} muted> (optional)</Txt> : null}
      </Txt>
      <View>
        <TextInput
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel={label}
          editable={editable}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[
            styles.input,
            {
              backgroundColor: editable ? colors.field : colors.muted,
              color: editable ? colors.foreground : colors.mutedForeground,
              borderColor: error ? colors.destructive : focused ? colors.primary : colors.input,
              fontFamily: FONTS.body["400"],
              paddingRight: right ? 50 : 18,
            },
            style as StyleProp<TextStyle>,
          ]}
        />
        {right ? <View style={styles.inputRight}>{right}</View> : null}
      </View>
      {hint && !error ? (
        <Txt size={12} muted>
          {hint}
        </Txt>
      ) : null}
      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

export function FieldError({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <CircleAlert size={14} color={colors.destructive} />
      <Txt size={12} weight="500" color={colors.destructive} style={{ flex: 1 }}>
        {message}
      </Txt>
    </View>
  );
}

export function PasswordField(props: Omit<FieldProps, "secureTextEntry" | "right">) {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <Field
      {...props}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      right={
        <IconButton
          icon={visible ? EyeOff : Eye}
          iconSize={18}
          size={40}
          color={colors.mutedForeground}
          label={visible ? "Hide password" : "Show password"}
          onPress={() => setVisible((v) => !v)}
        />
      }
    />
  );
}

export const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipCount: {
    paddingHorizontal: 6,
    borderRadius: 999,
  },
  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  empty: {
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 36,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  formAlert: {
    flexDirection: "row",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 18,
    fontSize: 16,
  },
  inputRight: {
    position: "absolute",
    right: 5,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
});
