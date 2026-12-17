import type { Role } from "./types";

/** Where each role lands after login, and the URL prefix only that role may open. */
export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  shopkeeper: "/shopkeeper",
  customer: "/customer",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  shopkeeper: "Shopkeeper",
  customer: "Customer",
};

export function isRole(value: unknown): value is Role {
  return value === "admin" || value === "shopkeeper" || value === "customer";
}

/** The role that owns a path, or null for public paths. */
export function roleForPath(pathname: string): Role | null {
  for (const [role, prefix] of Object.entries(ROLE_HOME) as [Role, string][]) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return role;
  }
  return null;
}

/** Only allow same-site relative redirects (blocks //evil.com and absolute URLs). */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}
