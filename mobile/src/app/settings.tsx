import { LinearGradient } from "expo-linear-gradient";
import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { AppHeader } from "@/components/app-header";
import { goBack } from "@/components/merchant";
import { Screen } from "@/components/screen";
import { Card, PageHeader, SectionTitle, Txt } from "@/components/ui";
import { homeFor, useAuth } from "@/lib/auth";
import { PALETTES, useTheme, type Colors, type Mode, type Palette } from "@/lib/theme";

const MODES: { value: Mode; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", hint: "Bright screens", icon: Sun },
  { value: "dark", label: "Dark", hint: "Easy on the eyes at night", icon: Moon },
  { value: "system", label: "System", hint: "Follow the phone's setting", icon: Monitor },
];

/** Theme settings: pick a colour theme (Violet or Orange) and light, dark or system mode. */
export default function ThemeSettingsScreen() {
  const { colors, palette, mode, dark, setPalette, setMode } = useTheme();
  const { user } = useAuth();

  return (
    <View style={{ flex: 1 }}>
      <AppHeader back={() => goBack(homeFor(user?.role))} />
      <Screen>
        <PageHeader eyebrow="Settings" title="Theme" description="Choose how AasPass looks on this phone. Your choice is saved." />

        <SectionTitle title="Colour theme" />
        <View style={{ gap: 12 }}>
          {(Object.keys(PALETTES) as Palette[]).map((key) => {
            const p = PALETTES[key];
            const on = palette === key;
            return (
              <Pressable
                key={key}
                onPress={() => setPalette(key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${p.label} theme`}
                style={({ pressed }) => [
                  styles.option,
                  { borderColor: on ? colors.primary : colors.border, backgroundColor: colors.card, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <MiniPreview c={p.light} />
                  <MiniPreview c={p.dark} />
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Txt weight="700">{p.label}</Txt>
                    <Txt size={13} muted>{p.description}</Txt>
                  </View>
                  <Radio on={on} />
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={{ marginTop: 28 }}>
          <SectionTitle title="Mode" />
          <Card padded={false} style={{ overflow: "hidden" }}>
            {MODES.map(({ value, label, hint, icon: Icon }, i) => {
              const on = mode === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setMode(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${label} mode`}
                  style={({ pressed }) => [
                    styles.modeRow,
                    { borderBottomColor: colors.border, borderBottomWidth: i === MODES.length - 1 ? 0 : StyleSheet.hairlineWidth },
                    pressed && { backgroundColor: colors.accent },
                  ]}
                >
                  <View style={[styles.modeIcon, { backgroundColor: on ? colors.hotSoft : colors.muted }]}>
                    <Icon size={18} color={on ? colors.brand : colors.mutedForeground} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt weight="600">{label}</Txt>
                    <Txt size={12} muted>{hint}</Txt>
                  </View>
                  <Radio on={on} />
                </Pressable>
              );
            })}
          </Card>
          <Txt size={12} muted style={{ marginTop: 10 }}>
            Now showing: {PALETTES[palette].label}, {dark ? "dark" : "light"}.
          </Txt>
        </View>
      </Screen>
    </View>
  );
}

function Radio({ on }: { on: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.radio, { borderColor: on ? colors.primary : colors.input, backgroundColor: on ? colors.primary : "transparent" }]}>
      {on ? <Check size={14} color={colors.primaryForeground} /> : null}
    </View>
  );
}

/** A tiny screen drawn in a palette's colours: header band, a card and a button. */
function MiniPreview({ c }: { c: Colors }) {
  return (
    <View style={[styles.preview, { backgroundColor: c.background, borderColor: c.border }]}>
      <LinearGradient colors={[c.bandFrom, c.bandTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.previewBand}>
        <View style={[styles.previewCoin, { backgroundColor: c.coin }]} />
        <View style={[styles.previewLine, { width: 34, backgroundColor: "rgba(255,255,255,0.8)" }]} />
      </LinearGradient>
      <View style={{ padding: 8, gap: 6 }}>
        <View style={[styles.previewCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <View style={[styles.previewLine, { width: "70%", backgroundColor: c.foreground }]} />
          <View style={[styles.previewLine, { width: "45%", backgroundColor: c.mutedForeground }]} />
          <View style={[styles.previewChip, { backgroundColor: c.hotSoft }]}>
            <View style={[styles.previewLine, { width: 22, backgroundColor: c.brand }]} />
          </View>
        </View>
        <View style={[styles.previewButton, { backgroundColor: c.primary }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  option: { borderWidth: 2, borderRadius: 18, padding: 12, gap: 12 },
  preview: { flex: 1, height: 120, borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  previewBand: { height: 24, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8 },
  previewCoin: { width: 12, height: 12, borderRadius: 6 },
  previewLine: { height: 5, borderRadius: 3 },
  previewCard: { borderWidth: 1, borderRadius: 8, padding: 6, gap: 5 },
  previewChip: { alignSelf: "flex-start", paddingHorizontal: 5, paddingVertical: 3, borderRadius: 6 },
  previewButton: { height: 16, borderRadius: 6 },
  modeRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  modeIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
