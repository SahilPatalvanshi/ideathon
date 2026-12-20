import { toast } from "sonner";
import { post } from "@/lib/api";
import type { ReelProduct, ReportReason } from "@/lib/types";

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const inr = new Intl.NumberFormat("en-IN");

export function formatCount(n: number): string {
  return n < 1000 ? String(n) : compact.format(n);
}

export function priceLabel(p: Pick<ReelProduct, "price_type" | "price">): string {
  if (p.price_type === "on_request" || p.price === null) return "Price on request";
  return `${p.price_type === "from" ? "From " : ""}₹${inr.format(p.price)}`;
}

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.floor(minutes)}m`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.floor(hours)}h`;
  const days = hours / 24;
  if (days < 7) return `${Math.floor(days)}d`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export const REPORT_REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: "spam", label: "Spam", hint: "Repeated, misleading or unrelated posts" },
  { value: "wrong_offer", label: "Wrong or fake offer", hint: "The offer isn't real or the shop won't honour it" },
  { value: "inappropriate", label: "Inappropriate content", hint: "Offensive, violent or adult content" },
  { value: "fake_shop", label: "Not a real shop", hint: "The shop doesn't exist at this place" },
  { value: "other", label: "Something else", hint: "Tell us what is wrong" },
];

export const REASON_LABEL = Object.fromEntries(REPORT_REASONS.map((r) => [r.value, r.label])) as Record<ReportReason, string>;

export function reelLink(id: number): string {
  return `${window.location.origin}/customer/reels?reel=${id}`;
}

/** Phone share sheet when there is one, otherwise copy the link. Returns true when the reel was shared. */
export async function shareReel(id: number, title: string): Promise<boolean> {
  const url = reelLink(id);
  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ title, text: title, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return false; // closed the share sheet
    toast.error("Couldn't share this reel");
    return false;
  }
  post(`/customer/reels/${id}/share`).catch(() => {});
  return true;
}
