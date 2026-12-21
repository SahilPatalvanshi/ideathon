import AsyncStorage from "@react-native-async-storage/async-storage";

/** The customer's own last searches, kept on this phone only (spec 012). */

const KEY = "aaspass-recent-searches";
const MAX_RECENT = 6;

export async function readRecentSearches(): Promise<string[]> {
  try {
    const list: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "[]");
    return Array.isArray(list) ? list.filter((s): s is string => typeof s === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export async function addRecentSearch(query: string): Promise<void> {
  const others = (await readRecentSearches()).filter((s) => s.toLowerCase() !== query.toLowerCase());
  await AsyncStorage.setItem(KEY, JSON.stringify([query, ...others].slice(0, MAX_RECENT))).catch(() => {});
}

export async function clearRecentSearches(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
