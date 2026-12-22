"use client";

import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { safeImage } from "@/lib/geo";
import { cn } from "@/lib/utils";

export type ImageKind = "shop_logo" | "shop_cover" | "offer";

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Pick a photo from the device; it is uploaded at once (stored in our database) and its URL handed
 * to onChange. The parent saves that URL with the shop or offer.
 */
export function ImageUpload({
  label,
  hint,
  kind,
  value,
  onChange,
  error,
  shape = "wide",
}: {
  label: string;
  hint?: string;
  kind: ImageKind;
  value: string;
  onChange: (url: string) => void;
  error?: string;
  shape?: "square" | "wide";
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const src = safeImage(value);

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      toast.error("Pick a JPEG, PNG or WebP photo.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("That photo is over 8 MB. Pick a smaller one.");
      return;
    }
    const body = new FormData();
    body.append("file", file);
    body.append("kind", kind);
    setBusy(true);
    try {
      const { url } = await api<{ url: string }>("/shopkeeper/images", { method: "POST", body });
      onChange(url);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't upload the photo");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      <span id={`${id}-label`} className="text-sm font-semibold">
        {label} <span className="font-normal text-muted-foreground">(optional)</span>
      </span>
      <div className={cn("flex gap-4", shape === "square" ? "items-center" : "flex-col")}>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          aria-labelledby={`${id}-label`}
          className={cn(
            "relative grid shrink-0 place-items-center overflow-hidden border-2 border-dashed bg-muted/60 text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            shape === "square" ? "size-28 rounded-3xl" : "aspect-[16/7] w-full rounded-2xl",
            src && "border-solid",
            error && "border-destructive",
          )}
        >
          {src ? (
            // Our own uploaded photo or a link the shopkeeper set before.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="grid justify-items-center gap-1 p-3 text-center text-sm font-medium">
              <ImagePlus className="size-6" aria-hidden="true" />
              Add photo
            </span>
          )}
          {busy && (
            <span className="absolute inset-0 grid place-items-center bg-background/70">
              <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <span className="sr-only">Uploading…</span>
            </span>
          )}
        </button>
        <div className="grid gap-2">
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
          {src && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy}>
                <RefreshCw aria-hidden="true" /> Change
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")} disabled={busy}>
                <Trash2 aria-hidden="true" /> Remove
              </Button>
            </div>
          )}
        </div>
      </div>
      {error && <p className="text-sm font-medium text-destructive">{error}</p>}
      <input ref={input} type="file" accept={TYPES.join(",")} className="sr-only" tabIndex={-1} onChange={onPick} />
    </div>
  );
}
