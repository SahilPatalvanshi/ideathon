import { Platform } from "react-native";
import { API_URL } from "./config";

/**
 * API client for the FastAPI backend. Sessions are the backend's httpOnly cookies:
 * - web: the browser keeps them (localhost:8081 and localhost:8000 are the same site);
 * - phone: React Native's native networking keeps them in the app's cookie store.
 *
 * Videos and images are loaded by native players that don't share that cookie store, so on a
 * phone we also remember the access token from the Set-Cookie header and send it with media.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

interface FastApiValidationItem {
  loc: (string | number)[];
  msg: string;
}

async function toApiError(res: Response): Promise<ApiError> {
  let message = "Something went wrong. Please try again.";
  const fieldErrors: Record<string, string> = {};
  try {
    const body = await res.json();
    if (typeof body.detail === "string") {
      message = body.detail;
    } else if (Array.isArray(body.detail)) {
      for (const item of body.detail as FastApiValidationItem[]) {
        const field = String(item.loc[item.loc.length - 1]);
        fieldErrors[field] = item.msg.replace(/^Value error, /, "");
      }
      message = "Please fix the highlighted fields.";
    }
  } catch {
    if (res.status >= 500) message = "The server is not responding. Is the backend running?";
  }
  return new ApiError(res.status, message, fieldErrors);
}

// ---------- Access token for media (phone only) ----------

let accessToken: string | null = null;

function captureToken(res: Response) {
  if (Platform.OS === "web") return;
  const header = res.headers.get("set-cookie");
  if (!header) return;
  const match = /access_token=([^;,\s]*)/.exec(header);
  if (match) accessToken = match[1] || null;
}

export function clearToken() {
  accessToken = null;
}

/** A full URL for a path the API gives us ("/api/reels/3/video"), or an outside http(s) link. */
export function absoluteUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/") && !url.startsWith("//")) return `${API_URL}${url}`;
  return null;
}

/** An image or video source that our own API streams only to logged-in users. */
export function mediaSource(url: string | null | undefined): { uri: string; headers?: Record<string, string> } | null {
  const uri = absoluteUrl(url);
  if (!uri) return null;
  if (Platform.OS !== "web" && accessToken && uri.startsWith(API_URL)) {
    return { uri, headers: { Cookie: `access_token=${accessToken}` } };
  }
  return { uri };
}

// ---------- Requests ----------

let onSessionLost: (() => void) | null = null;

/** The auth provider listens here to go back to the login screen. */
export function setSessionLostHandler(handler: (() => void) | null) {
  onSessionLost = handler;
}

function rawFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(`${API_URL}/api${path}`, { ...init, headers, credentials: "include" });
}

let refreshing: Promise<Response | null> | null = null;

/**
 * Ask for a fresh token pair, once, however many callers ask at the same time.
 * (The backend ends every session if one refresh token is used twice.)
 */
export function refreshSession(): Promise<Response | null> {
  refreshing ??= rawFetch("/auth/refresh", { method: "POST" })
    .then((res) => {
      if (res.ok) captureToken(res);
      return res;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  let res: Response;
  try {
    res = await rawFetch(path, init);
  } catch {
    throw new ApiError(0, `Can't reach the server at ${API_URL}. Is the backend running?`);
  }
  captureToken(res);

  const isAuthCall = /^\/auth\/(login|register|refresh)/.test(path);
  if (res.status === 401 && retry && !isAuthCall) {
    const refreshed = await refreshSession();
    if (refreshed?.ok) return api<T>(path, init, false);
    onSessionLost?.();
    throw new ApiError(401, "Your session has expired. Please log in again.");
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const del = <T = void>(path: string) => api<T>(path, { method: "DELETE" });

export const patch = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "PATCH", body: JSON.stringify(body) });
