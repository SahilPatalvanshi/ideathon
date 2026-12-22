"use client";

/**
 * Browser-side API client. Requests go to /api/* on the Next.js origin, which
 * rewrites them to FastAPI, so the httpOnly auth cookies are sent automatically.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors: Record<string, string> = {},
    /** Every validation error with its full location, e.g. ["body", "details", 2]. */
    public issues: FastApiValidationItem[] = [],
  ) {
    super(message);
  }
}

export interface FastApiValidationItem {
  loc: (string | number)[];
  msg: string;
}

async function toApiError(res: Response): Promise<ApiError> {
  let message = "Something went wrong. Please try again.";
  const fieldErrors: Record<string, string> = {};
  let issues: FastApiValidationItem[] = [];
  try {
    const body = await res.json();
    if (typeof body.detail === "string") {
      message = body.detail;
    } else if (Array.isArray(body.detail)) {
      issues = (body.detail as FastApiValidationItem[]).map((i) => ({ ...i, msg: i.msg.replace(/^Value error, /, "") }));
      for (const item of body.detail as FastApiValidationItem[]) {
        const field = String(item.loc[item.loc.length - 1]);
        fieldErrors[field] = item.msg.replace(/^Value error, /, "");
      }
      message = "Please fix the highlighted fields.";
    }
  } catch {
    if (res.status >= 500) message = "The server is not responding. Is the backend running?";
  }
  return new ApiError(res.status, message, fieldErrors, issues);
}

let refreshing: Promise<boolean> | null = null;

/** Ask for a fresh token pair once, even if several requests hit 401 at the same time. */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST", credentials: "include" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  // FormData sets its own multipart boundary; everything else we send is JSON.
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`/api${path}`, { ...init, headers, credentials: "include" });

  const isAuthCall = path.startsWith("/auth/login") || path.startsWith("/auth/register") || path.startsWith("/auth/refresh");
  if (res.status === 401 && retry && !isAuthCall) {
    if (await refreshSession()) return api<T>(path, init, false);
    // Session is gone: send the user to login and come back here afterwards.
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    // A full load (not router.push) drops the previous user's pages that Next keeps mounted.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${next}`);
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

export const put = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "PUT", body: JSON.stringify(body) });
