import { ApiError } from "./api";
import { API_URL } from "./config";

/** Helpers for the shopkeeper and admin forms. */

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(days: number, from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return isoDay(d);
}

export function isIsoDay(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v.trim());
}

/** Any thrown value as an ApiError, so forms can show the message and the field errors. */
export function asApiError(err: unknown): ApiError {
  return err instanceof ApiError ? err : new ApiError(0, `Can't reach ${API_URL}. Is the backend running?`);
}

/** "12.5" -> 12.5, "" -> null. */
export function toNumber(v: string): number | null {
  const t = v.replace(/,/g, "").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
