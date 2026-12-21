import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * Where the FastAPI backend is.
 *
 * - Web (`npm run web`, http://localhost:8081): the backend on the same computer, port 8000.
 * - Expo Go on a phone: the computer that runs Metro (its Wi-Fi IP, from the QR code), port 8000.
 *   The backend must listen on the network then: the "Backend on Wi-Fi (LAN)" service, or
 *   `uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`.
 *
 * Set EXPO_PUBLIC_API_URL in mobile/.env.local to point somewhere else.
 */
function defaultApiUrl(): string {
  if (Platform.OS === "web") {
    const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
    return `http://${host}:8000`;
  }
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.platform?.hostUri ?? null;
  const host = hostUri?.split(":")[0];
  if (host) return `http://${host}:8000`;
  return Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000";
}

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? defaultApiUrl()).replace(/\/$/, "");

/** The website, for shared reel links. */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
