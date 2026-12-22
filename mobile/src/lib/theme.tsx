import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";

/**
 * Two colour themes, each with a light and a dark mode, picked in Theme settings:
 * - "orange" (default): the AasPass reference design, peach page, purple ink, orange accents;
 * - "violet": violet and pink.
 * Both match the website (frontend/src/app/globals.css).
 */

export type Wordmark = "orange-light" | "orange-dark" | "violet-light" | "violet-dark";

const orangeLight = {
  background: "#fbe9dc",
  foreground: "#3b1f73",
  card: "#ffffff",
  primary: "#3b1f73",
  primaryForeground: "#ffffff",
  secondary: "#f4eefb",
  secondaryForeground: "#3b1f73",
  muted: "#f8ece3",
  mutedForeground: "#5f4e80",
  accent: "#fdeee3",
  destructive: "#c81e1e",
  destructiveSoft: "#fdecec",
  border: "#ebdcd2",
  input: "#dccbc0",
  brand: "#b83a0a",
  hotSoft: "#ffeadb",
  map: "#1d4ed8",
  mapForeground: "#ffffff",
  mapSoft: "#dbeafe",
  success: "#15803d",
  successSoft: "#dcfce7",
  warning: "#b45309",
  warningSoft: "#fef3c7",
  warningBorder: "#fcd34d",
  warningText: "#78350f",
  pinkSoft: "#fff7ed",
  pinkBorder: "#fed7aa",
  pinkText: "#9a3412",
  pinkBadge: "#ffeadb",
  skeleton: "#f3e2d6",
  overlay: "rgba(26, 13, 46, 0.45)",
  // Brand mark and offer accents.
  coin: "#e2561a",
  markTile: ["#6a35c4", "#3b1f73"] as [string, string],
  markGlow: ["#ffa04d", "#e2561a"] as [string, string],
  /** Offer text on white chips (works in light and dark). */
  offerText: "#c8420c",
  cover: ["#3b1f73", "#5a2aa0", "#e2561a"] as [string, string, string],
  progress: ["#ff8a3d", "#c8420c"] as [string, string],
  pinOffer: "#c8420c",
  pinSelected: "#3b1f73",
  /** The floating top bar, the login page behind the form, fields and picked choices. */
  nav: "#ffffff",
  navShadow: "#b4501e",
  page: "#efd2bd",
  /** Which आसPASS picture suits this theme (assets/images/brand). */
  wordmark: "orange-light" as Wordmark,
  field: "#ffffff",
  choice: "#e2561a",
};

export type Colors = typeof orangeLight;

const orangeDark: Colors = {
  ...orangeLight,
  background: "#1a0d2e",
  foreground: "#fbeee4",
  card: "#2a1750",
  primary: "#ff7a2b",
  primaryForeground: "#2a1250",
  secondary: "#3d2470",
  secondaryForeground: "#ffd1a8",
  muted: "#241240",
  mutedForeground: "#d3bcdc",
  accent: "#3a2170",
  destructive: "#f87171",
  destructiveSoft: "rgba(248, 113, 113, 0.12)",
  border: "rgba(255, 255, 255, 0.1)",
  input: "#4d3685",
  brand: "#ff9a5c",
  hotSoft: "rgba(255, 154, 92, 0.15)",
  map: "#60a5fa",
  mapForeground: "#0b1220",
  mapSoft: "rgba(96, 165, 250, 0.15)",
  success: "#4ade80",
  successSoft: "rgba(74, 222, 128, 0.12)",
  warning: "#fbbf24",
  warningSoft: "rgba(251, 191, 36, 0.1)",
  warningBorder: "rgba(251, 191, 36, 0.3)",
  warningText: "#fef3c7",
  pinkSoft: "rgba(249, 115, 22, 0.1)",
  pinkBorder: "rgba(249, 115, 22, 0.25)",
  pinkText: "#fed7aa",
  pinkBadge: "rgba(249, 115, 22, 0.15)",
  skeleton: "#2f1b52",
  overlay: "rgba(0, 0, 0, 0.6)",
  coin: "#7c4ae8",
  markTile: ["#9a6bff", "#5a2aa0"],
  markGlow: ["#ffb05e", "#f2641c"],
  nav: "#2c1854",
  navShadow: "#000000",
  page: "#1a0d2e",
  wordmark: "orange-dark",
  field: "#2c1858",
  choice: "#ff7a2b",
};

const violetLight: Colors = {
  ...orangeLight,
  background: "#f6f6fb",
  foreground: "#16112b",
  card: "#ffffff",
  primary: "#431cc9",
  primaryForeground: "#ffffff",
  secondary: "#ece8fd",
  secondaryForeground: "#2d1287",
  muted: "#efeef6",
  mutedForeground: "#57536b",
  accent: "#f3f0ff",
  border: "#e5e3f0",
  input: "#d9d6e8",
  brand: "#d6145f",
  hotSoft: "#fde7f0",
  skeleton: "#e9e7f3",
  overlay: "rgba(22, 17, 43, 0.45)",
  coin: "#431cc9",
  markTile: ["#6d4aff", "#2d1287"],
  markGlow: ["#ff6fa8", "#d6145f"],
  offerText: "#d6145f",
  cover: ["#2d1287", "#431cc9", "#d6145f"],
  progress: ["#ff5c9b", "#d6145f"],
  pinOffer: "#d6145f",
  pinSelected: "#2d1287",
  destructive: "#dc2626",
  nav: "#ffffff",
  navShadow: "#431cc9",
  page: "#e7e2fb",
  wordmark: "violet-light",
  field: "#ffffff",
  choice: "#431cc9",
  pinkSoft: "#fdf2f8",
  pinkBorder: "#fbcfe8",
  pinkText: "#9d174d",
  pinkBadge: "#fce7f3",
};

const violetDark: Colors = {
  ...orangeDark,
  background: "#0f0b1f",
  foreground: "#f4f2ff",
  card: "#1a1433",
  primary: "#a594ff",
  primaryForeground: "#140b33",
  secondary: "#2a1f55",
  secondaryForeground: "#ded7ff",
  muted: "#221a40",
  mutedForeground: "#a9a3c4",
  accent: "#261d4d",
  border: "rgba(255, 255, 255, 0.1)",
  input: "rgba(255, 255, 255, 0.15)",
  brand: "#ff5c9b",
  hotSoft: "rgba(255, 92, 155, 0.14)",
  skeleton: "#261d4d",
  coin: "#6d4aff",
  markTile: ["#8f78ff", "#431cc9"],
  markGlow: ["#ff7fb2", "#e0236f"],
  offerText: "#d6145f",
  cover: ["#1b0f4d", "#431cc9", "#d6145f"],
  progress: ["#ff5c9b", "#d6145f"],
  pinOffer: "#d6145f",
  pinSelected: "#2d1287",
  nav: "#1a1433",
  navShadow: "#000000",
  page: "#0f0b1f",
  wordmark: "violet-dark",
  field: "#221a40",
  choice: "#a594ff",
  pinkSoft: "rgba(236, 72, 153, 0.1)",
  pinkBorder: "rgba(236, 72, 153, 0.25)",
  pinkText: "#fbcfe8",
  pinkBadge: "rgba(236, 72, 153, 0.15)",
};

export type Palette = "violet" | "orange";
export type Mode = "system" | "light" | "dark";

export const PALETTES: Record<Palette, { label: string; description: string; light: Colors; dark: Colors }> = {
  orange: { label: "Orange", description: "Warm peach with purple and orange", light: orangeLight, dark: orangeDark },
  violet: { label: "Violet", description: "Cool violet with pink", light: violetLight, dark: violetDark },
};

/** One soft colour per category tile (globals.css .cat-tile-*). */
export const CATEGORY_TILES: Record<string, { light: [string, string]; dark: [string, string] }> = {
  "food-restaurants": { light: ["#ffd9bd", "#9a3412"], dark: ["#3b1d0e", "#fed7aa"] },
  "fashion-footwear": { light: ["#fde7f0", "#9d174d"], dark: ["#3d1027", "#fbcfe8"] },
  "salon-beauty": { light: ["#f3e8ff", "#6b21a8"], dark: ["#2e1a47", "#e9d5ff"] },
  "car-bike-service": { light: ["#e0f2fe", "#075985"], dark: ["#0c2a3d", "#bae6fd"] },
  "health-fitness": { light: ["#dcfce7", "#166534"], dark: ["#0f2e1c", "#bbf7d0"] },
};

/** Fonts of the reference design, loaded in the root layout. */
export const FONTS = {
  body: {
    "400": "PlusJakartaSans_400Regular",
    "500": "PlusJakartaSans_500Medium",
    "600": "PlusJakartaSans_600SemiBold",
    "700": "PlusJakartaSans_700Bold",
    "800": "PlusJakartaSans_800ExtraBold",
  },
  heading: {
    "400": "BricolageGrotesque_600SemiBold",
    "500": "BricolageGrotesque_600SemiBold",
    "600": "BricolageGrotesque_600SemiBold",
    "700": "BricolageGrotesque_700Bold",
    "800": "BricolageGrotesque_800ExtraBold",
  },
} as const;

export type Weight = keyof typeof FONTS.body;

interface ThemeValue {
  dark: boolean;
  colors: Colors;
  palette: Palette;
  mode: Mode;
  setPalette: (p: Palette) => void;
  setMode: (m: Mode) => void;
  /** The header's sun/moon button: switch to the other of light and dark. */
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);
const MODE_KEY = "aaspass-theme";
const PALETTE_KEY = "aaspass-palette";

/** Follows the phone's light/dark setting until the user picks a mode; remembers the palette too. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<Mode>("system");
  const [palette, setPaletteState] = useState<Palette>("orange");

  useEffect(() => {
    AsyncStorage.multiGet([MODE_KEY, PALETTE_KEY])
      .then(([[, m], [, p]]) => {
        if (m === "light" || m === "dark" || m === "system") setModeState(m);
        if (p === "violet" || p === "orange") setPaletteState(p);
      })
      .catch(() => {});
  }, []);

  const isDark = mode === "system" ? system === "dark" : mode === "dark";

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    AsyncStorage.setItem(MODE_KEY, m).catch(() => {});
  }, []);

  const setPalette = useCallback((p: Palette) => {
    setPaletteState(p);
    AsyncStorage.setItem(PALETTE_KEY, p).catch(() => {});
  }, []);

  const toggle = useCallback(() => setMode(isDark ? "light" : "dark"), [isDark, setMode]);

  const value = useMemo(
    () => ({ dark: isDark, colors: PALETTES[palette][isDark ? "dark" : "light"], palette, mode, setPalette, setMode, toggle }),
    [isDark, palette, mode, setPalette, setMode, toggle],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
