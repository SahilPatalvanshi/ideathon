import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { isRole, ROLE_HOME, roleForPath, safeNextPath } from "@/lib/roles";
import { serverEnv } from "@/lib/server-env";
import type { Role } from "@/lib/types";

/**
 * Route guard. Runs before every page render:
 *  - /admin, /shopkeeper, /customer need a valid session with the matching role
 *  - /login and /signup send signed-in users to their own dashboard
 * The FastAPI backend checks the role again on every API call; this guard is for
 * a smooth experience (no flash of a page the user can't use).
 */

const AUTH_PAGES = new Set(["/login", "/signup"]);

function secretKey(): Uint8Array | null {
  const secret = serverEnv("JWT_SECRET");
  if (!secret || secret === "change-me") {
    console.error("[proxy] JWT_SECRET is missing from the repo-root .env, so no session can be verified.");
    return null;
  }
  return new TextEncoder().encode(secret);
}

async function roleFromAccessToken(token: string | undefined): Promise<Role | null> {
  const key = secretKey();
  if (!token || !key) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return payload.type === "access" && isRole(payload.role) ? payload.role : null;
  } catch {
    return null; // expired, tampered or malformed: the refresh token gets a chance next
  }
}

/** Use the refresh cookie to get a new token pair from the backend. */
async function refreshSession(request: NextRequest): Promise<{ role: Role; setCookies: string[] } | null> {
  if (!request.cookies.has("refresh_token")) return null;
  const backend = serverEnv("BACKEND_URL") ?? "http://localhost:8000";
  try {
    const res = await fetch(`${backend}/api/auth/refresh`, {
      method: "POST",
      headers: { cookie: request.headers.get("cookie") ?? "" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const user = (await res.json()) as { role?: unknown };
    if (!isRole(user.role)) return null;
    return { role: user.role, setCookies: res.headers.getSetCookie() };
  } catch {
    return null;
  }
}

function withCookies(response: NextResponse, setCookies: string[]): NextResponse {
  for (const cookie of setCookies) response.headers.append("set-cookie", cookie);
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const requiredRole = roleForPath(pathname);
  const isAuthPage = AUTH_PAGES.has(pathname);

  let role = await roleFromAccessToken(request.cookies.get("access_token")?.value);
  let setCookies: string[] = [];
  if (!role) {
    const refreshed = await refreshSession(request);
    if (refreshed) ({ role, setCookies } = refreshed);
  }

  if (isAuthPage && role) {
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    const target = next && roleForPath(next) === role ? next : ROLE_HOME[role];
    return withCookies(NextResponse.redirect(new URL(target, request.url)), setCookies);
  }

  if (requiredRole) {
    if (!role) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", pathname + search);
      const res = NextResponse.redirect(login);
      // Clear stale cookies so the login page starts clean.
      res.cookies.delete("access_token");
      res.cookies.delete("refresh_token");
      return res;
    }
    if (role !== requiredRole) {
      const forbidden = new URL("/forbidden", request.url);
      forbidden.searchParams.set("from", pathname);
      return withCookies(NextResponse.redirect(forbidden), setCookies);
    }
  }

  return withCookies(NextResponse.next(), setCookies);
}

export const config = {
  // Only pages: never API calls, Next.js internals or static files.
  matcher: ["/admin/:path*", "/shopkeeper/:path*", "/customer/:path*", "/login", "/signup"],
};
