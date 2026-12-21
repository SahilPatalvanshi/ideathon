import { Check, ChevronDown, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme";
import { FieldError, IconButton, Txt } from "./ui";

/**
 * A bottom sheet (offer details, comments, filters). `scroll={false}` when the content manages
 * its own scrolling, like the comments list with a reply box.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  scroll = true,
  height,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  scroll?: boolean;
  /** A fixed height (fraction of the screen), e.g. 0.75 for comments. */
  height?: number;
  footer?: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const sized: StyleProp<ViewStyle> = height ? { height: `${Math.round(height * 100)}%` } : { maxHeight: "90%" };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel="Close" />
        <View
          style={[
            styles.sheet,
            sized,
            { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: footer ? 0 : insets.bottom },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Txt heading size={18} weight="700" numberOfLines={2}>
                {title}
              </Txt>
              {description ? (
                <Txt size={13} muted numberOfLines={2}>
                  {description}
                </Txt>
              ) : null}
            </View>
            <IconButton icon={X} label="Close" onPress={onClose} size={40} />
          </View>
          {scroll ? (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }}>{children}</View>
          )}
          {footer ? <View style={{ paddingBottom: insets.bottom }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A labelled picker that opens a sheet of options (cities, filters). */
export function SelectField<V extends string>({
  label,
  value,
  options,
  onChange,
  placeholder,
  error,
  disabled,
  optional,
}: {
  label: string;
  value: V;
  options: readonly { value: V; label: string }[];
  onChange: (value: V) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  optional?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ gap: 6, flex: 1, minWidth: 0 }}>
      <Txt size={13} weight="600" muted={label.length > 0}>
        {label}
        {optional ? " (optional)" : ""}
      </Txt>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder ?? ""}`}
        style={[
          styles.select,
          { backgroundColor: colors.card, borderColor: error ? colors.destructive : colors.input, opacity: disabled ? 0.5 : 1 },
        ]}
      >
        <Txt size={14} weight="600" numberOfLines={1} style={{ flex: 1 }} muted={!current}>
          {current?.label ?? placeholder ?? "Choose"}
        </Txt>
        <ChevronDown size={16} color={colors.mutedForeground} />
      </Pressable>
      {error ? <FieldError message={error} /> : null}
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <View style={{ gap: 4 }}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={o.value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [
                  styles.option,
                  { backgroundColor: on ? colors.secondary : pressed ? colors.accent : "transparent" },
                ]}
              >
                <Txt weight={on ? "700" : "500"} style={{ flex: 1 }} color={on ? colors.secondaryForeground : undefined}>
                  {o.label}
                </Txt>
                {on ? <Check size={18} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
  },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: "center", marginTop: 8 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { padding: 20, gap: 16 },
  select: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  option: { flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: 14, borderRadius: 12 },
});
