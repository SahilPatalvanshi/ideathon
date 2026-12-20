"use client";

import { Eye, EyeOff, ImageIcon, Package, Search } from "lucide-react";
import { useState } from "react";
import { tagCount } from "@/components/shopkeeper/tag-editor";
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

function Photo({ url, name }: { url: string; name: string }) {
  // Remember which link failed, so a new link gets a fresh try without an effect.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const ok = /^https?:\/\/\S+$/.test(url) && brokenUrl !== url;
  if (!ok) {
    return (
      <div className="grid aspect-[4/3] w-full place-items-center bg-gradient-to-br from-[#ffe7d8] via-[#f4eefb] to-[#dcf7f4] text-[#6b5a8c] dark:from-[#3a2170] dark:via-[#2c1858] dark:to-[#1f3a4a] dark:text-[#c9b2d9]">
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

/** How customers will see the item, updated as the shopkeeper types (spec 015 US9). */
export function ItemPreview({
  name,
  description,
  priceType,
  price,
  imageUrl,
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
  imageUrl: string;
  visible: boolean;
  details: { title: string; details: string }[];
  tags: TagSet;
  noun: string;
  shopName: string;
}) {
  const rows = details.filter((r) => r.title.trim() && r.details.trim()).slice(0, 4);
  const tagTotal = tagCount(tags);
  return (
    <div className="grid gap-3">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <Eye className="size-4" aria-hidden="true" /> Customer preview
      </p>
      <article className={cn("overflow-hidden rounded-3xl border bg-card shadow-sm transition-opacity", !visible && "opacity-60")}>
        <Photo url={imageUrl.trim()} name={name} />
        <div className="grid gap-2 p-4">
          <p className="text-xs font-semibold text-muted-foreground">{shopName}</p>
          <h3 className={cn("break-words font-heading text-lg font-bold leading-snug", !name.trim() && "text-muted-foreground")}>
            {name.trim() || `Your ${noun} name`}
          </h3>
          <p className="font-heading text-xl font-extrabold text-primary">{previewPrice(priceType, price)}</p>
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
