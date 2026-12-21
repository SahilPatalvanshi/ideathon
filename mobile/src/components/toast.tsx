import { CircleAlert, CircleCheck, Info } from "lucide-react-native";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme";
import { Txt } from "./ui";

type Kind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  kind: Kind;
  message: string;
}

type ToastFn = ((message: string) => void) & { success: (m: string) => void; error: (m: string) => void; info: (m: string) => void };

const ToastContext = createContext<ToastFn | null>(null);
let toastSeq = 0;

/** Small messages at the bottom of the screen, like the website's toasts. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<ToastItem | null>(null);

  const show = useCallback((kind: Kind, message: string) => {
    toastSeq += 1;
    setItem({ id: toastSeq, kind, message });
  }, []);

  const [toast] = useState<ToastFn>(() => {
    const fn = ((m: string) => show("info", m)) as ToastFn;
    fn.success = (m) => show("success", m);
    fn.error = (m) => show("error", m);
    fn.info = (m) => show("info", m);
    return fn;
  });

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {item ? <ToastView key={item.id} item={item} onDone={() => setItem(null)} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(2600),
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(({ finished }) => finished && onDone());
  }, [anim, onDone]);

  const Icon = item.kind === "success" ? CircleCheck : item.kind === "error" ? CircleAlert : Info;
  const tint = item.kind === "success" ? colors.success : item.kind === "error" ? colors.destructive : colors.map;

  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 80 }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.toast,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
          },
        ]}
      >
        <Icon size={18} color={tint} />
        <Txt size={14} weight="600" style={{ flexShrink: 1 }}>
          {item.message}
        </Txt>
      </Animated.View>
    </View>
  );
}

export function useToast(): ToastFn {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, alignItems: "center", zIndex: 1000 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: 480,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
