"use client";

import { Eye, EyeOff, ImageIcon, Package, Search } from "lucide-react";
import { useState } from "react";
import { tagCount } from "@/components/merchant/tag-editor";
import type { PriceType, TagSet } from "@/lib/types";
import { cn } from "@/lib/utils";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Same wording as the backend's price_label (spec 005 FR-016). */
export function previewPrice(priceType: PriceType, price: string): string {
  const amount = price.trim() === "" ? null : Number(price);
  if (priceType === "on_request" || amount === null || !Number.isFinite(amount)) return "Price on request";
  if (amount === 0 && priceType === "fixed") return "Free";
  const text = `₹${inr.format(amount)}`;
  return priceType === "from" ? `From ${text}` : text;
}

/**
 * The struck-out MRP and the saving, e.g. { mrp: "₹200", percent: 25 } for MRP 200 selling at 150.
 * Null when there is no MRP, or it isn't more than the price. Same rule as the backend's mrp_info.
 */
export function previewDiscount(priceType: PriceType, price: string, mrp: string): { mrp: string; percent: number } | null {
  const amount = price.trim() === "" ? null : Number(price);
  const usual = mrp.trim() === "" ? null : Number(mrp);
  if (priceType === "on_request" || amount === null || usual === null) return null;
  if (!Number.isFinite(amount) || !Number.isFinite(usual) || usual <= amount) return null;
  return { mrp: `₹${inr.format(usual)}`, percent: Math.max(1, Math.floor(((usual - amount) * 100) / usual)) };
}

function Photo({ url, name }: { url: string; name: string }) {
  // Remember which link failed, so a new link gets a fresh try without an effect.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const ok = (/^https?:\/\/\S+$/.test(url) || (url.startsWith("/") && !url.startsWith("//"))) && brokenUrl !== url;
  if (!ok) {
    return (
      <div className="grid aspect-[4/3] w-full place-items-center bg-gradient-to-br from-hot-soft via-accent to-secondary text-muted-foreground">
        <span className="flex flex-col items-center gap-1.5 text-xs font-semibold">
          <ImageIcon className="size-8" aria-hidden="true" />
          {url && brokenUrl === url ? "This link isn't a picture" : "No photo yet"}
        </span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- any shop's photo host; size is unknown
    <img src={url} alt={name || "Product photo"} onError={() => setBrokenUrl(url)} className="aspect-[4/3] w-full object-cover" />
  );
}

/** How customers will see the item, updated as the merchant types (spec 009 US9). */
export function ItemPreview({
  name,
  description,
  priceType,
  price,
  mrp,
  imageUrls,
  videoCount,
  visible,
  details,
  tags,
  noun,
  shopName,
}: {
  name: string;
  description: string;
  priceType: PriceType;
  price: string;
  mrp: string;
  imageUrls: string[];
  videoCount: number;
  visible: boolean;
  details: { title: string; details: string }[];
  tags: TagSet;
  noun: string;
  shopName: string;
}) {
  const rows = details.filter((r) => r.title.trim() && r.details.trim()).slice(0, 4);
  const tagTotal = tagCount(tags);
  const discount = previewDiscount(priceType, price, mrp);
  const extraPhotos = imageUrls.length - 1;
  const more = [
    extraPhotos > 0 && `+${extraPhotos} more photo${extraPhotos === 1 ? "" : "s"}`,
    videoCount > 0 && `${videoCount} video${videoCount === 1 ? "" : "s"}`,
  ].filter(Boolean).join(" · ");
  return (
    <div className="grid gap-3">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <Eye className="size-4" aria-hidden="true" /> Customer preview
      </p>
      <article className={cn("overflow-hidden rounded-3xl border bg-card shadow-sm transition-opacity", !visible && "opacity-60")}>
        <div className="relative">
          <Photo url={imageUrls[0] ?? ""} name={name} />
          {more && (
            <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-white">
              {more}
            </span>
          )}
        </div>
        <div className="grid gap-2 p-4">
          <p className="text-xs font-semibold text-muted-foreground">{shopName}</p>
          <h3 className={cn("break-words font-heading text-lg font-bold leading-snug", !name.trim() && "text-muted-foreground")}>
            {name.trim() || `Your ${noun} name`}
          </h3>
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-heading text-xl font-extrabold text-primary">{previewPrice(priceType, price)}</span>
            {discount && (
              <>
                <s className="text-sm text-muted-foreground">{discount.mrp}</s>
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-bold text-success">{discount.percent}% off</span>
              </>
            )}
          </p>
          {description.trim() && <p className="line-clamp-3 text-sm text-muted-foreground">{description}</p>}
          {rows.length > 0 && (
            <dl className="mt-1 grid gap-1 rounded-2xl bg-muted/70 p-3 text-sm">
              {rows.map((r, i) => (
                <div key={i} className="flex gap-2">
                  <dt className="shrink-0 font-semibold">{r.title}:</dt>
                  <dd className="min-w-0 truncate text-muted-foreground">{r.details}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </article>
      <ul className="grid gap-2 text-sm">
        <li className="flex items-center gap-2 rounded-2xl border bg-card px-3 py-2.5">
          {visible ? (
            <Eye className="size-4 text-success" aria-hidden="true" />
          ) : (
            <EyeOff className="size-4 text-muted-foreground" aria-hidden="true" />
          )}
          {visible ? "Shown on your shop page" : "Hidden from customers"}
        </li>
        <li className="flex items-center gap-2 rounded-2xl border bg-card px-3 py-2.5">
          <Search className={cn("size-4", tagTotal ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
          {tagTotal ? `Found by ${tagTotal} search tags` : "Found by its name only. Add tags to be found in more ways."}
        </li>
        {!name.trim() && (
          <li className="flex items-center gap-2 rounded-2xl border border-dashed px-3 py-2.5 text-muted-foreground">
            <Package className="size-4" aria-hidden="true" /> Start with the name. Everything else is quick.
          </li>
        )}
      </ul>
    </div>
  );
}
