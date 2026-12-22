/** Ideas for the search panel, and the customer's own last searches, kept on this device only (spec 012). */

export const SEARCH_EXAMPLES = ["kurti", "joota", "chappal", "haircut", "combo", "कुर्ती", "ચંપલ", "mithai"];

const KEY = "aaspass-recent-searches";
const MAX_RECENT = 6;

export function readRecentSearches(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((s): s is string => typeof s === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): void {
  const others = readRecentSearches().filter((s) => s.toLowerCase() !== query.toLowerCase());
  try {
    localStorage.setItem(KEY, JSON.stringify([query, ...others].slice(0, MAX_RECENT)));
  } catch {
    // Private mode: searches just aren't remembered.
  }
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}
