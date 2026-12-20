"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Film, Loader2, TicketPercent, Upload, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/dashboard-bits";
import { priceLabel } from "@/components/reels/reel-utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { ApiError, patch } from "@/lib/api";
import type { Reel, ReelOptions } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_SECONDS = 90;
const MAX_PRODUCTS = 5;
const ACCEPT = "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm";

function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(video.duration) ? video.duration : null);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null); // the browser can't read it; the server checks it properly
    };
    video.src = url;
  });
}

function errorMessage(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as { detail?: unknown };
    if (typeof parsed.detail === "string") return parsed.detail;
    if (Array.isArray(parsed.detail) && parsed.detail[0]?.msg) return String(parsed.detail[0].msg).replace(/^Value error, /, "");
  } catch {
    // not JSON
  }
  if (status === 413) return "The video is larger than 50 MB.";
  return status >= 500 || status === 0 ? "The server is not responding. Is the backend running?" : "Upload failed. Please try again.";
}

/** Multipart upload with a progress bar (fetch can't report upload progress). Retries once after a token refresh. */
function uploadWithProgress(form: FormData, onProgress: (pct: number) => void, retry = true): Promise<Reel> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/shopkeeper/reels");
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = async () => {
      if (xhr.status === 401 && retry) {
        const ok = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" }).then((r) => r.ok).catch(() => false);
        if (ok) return uploadWithProgress(form, onProgress, false).then(resolve, reject);
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText) as Reel);
      else reject(new Error(errorMessage(xhr.status, xhr.responseText)));
    };
    xhr.onerror = () => reject(new Error("Network error. Check your connection and try again."));
    xhr.send(form);
  });
}

function OfferAndProducts({
  options,
  offerId,
  setOfferId,
  productIds,
  setProductIds,
  currentOffer,
}: {
  options: ReelOptions;
  offerId: number | null;
  setOfferId: (id: number | null) => void;
  productIds: number[];
  setProductIds: (ids: number[]) => void;
  /** An already attached offer that may have ended since; it stays choosable. */
  currentOffer?: Reel["offer"];
}) {
  const offers = currentOffer && !options.offers.some((o) => o.id === currentOffer.id) ? [currentOffer, ...options.offers] : options.offers;
  const full = productIds.length >= MAX_PRODUCTS;

  function toggleProduct(id: number) {
    setProductIds(productIds.includes(id) ? productIds.filter((p) => p !== id) : full ? productIds : [...productIds, id]);
  }

  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-semibold">
          Offer <span className="font-normal text-muted-foreground">(optional, one live offer)</span>
        </legend>
        {offers.length === 0 ? (
          <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
            No live offers right now.{" "}
            <Link href="/shopkeeper/offers/new" className="font-semibold text-primary underline-offset-2 hover:underline">
              Create an offer
            </Link>
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {[null, ...offers].map((o) => {
              const selected = (o?.id ?? null) === offerId;
              return (
                <label
                  key={o?.id ?? "none"}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition-colors",
                    selected ? "border-primary bg-primary/5" : "hover:bg-accent",
                  )}
                >
                  <input type="radio" name="offer" checked={selected} onChange={() => setOfferId(o?.id ?? null)} className="size-4 accent-[var(--primary)]" />
                  {o ? (
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <TicketPercent className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        <span className="truncate">{o.headline}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {o.title}
                        {o.status !== "live" && " · ended"}
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">No offer</span>
                  )}
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-semibold">
          Products <span className="font-normal text-muted-foreground">(optional, up to {MAX_PRODUCTS}) · {productIds.length} picked</span>
        </legend>
        {options.products.length === 0 ? (
          <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
            Your catalog is empty.{" "}
            <Link href="/shopkeeper/catalog" className="font-semibold text-primary underline-offset-2 hover:underline">
              Add products
            </Link>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {options.products.map((p) => {
              const on = productIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => toggleProduct(p.id)}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors disabled:opacity-40",
                    on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
                  )}
                >
                  {on && <Check className="size-4" aria-hidden="true" />}
                  <span className="font-medium">{p.name}</span>
                  <span className={cn("text-xs", on ? "text-primary-foreground/80" : "text-muted-foreground")}>{priceLabel(p)}</span>
                </button>
              );
            })}
          </div>
        )}
      </fieldset>
    </>
  );
}

function useOptions() {
  return useApi<ReelOptions>("/shopkeeper/reel-options");
}

/** New reel: pick a video, caption, offer and products, then upload with progress. */
export function NewReelForm() {
  const router = useRouter();
  const options = useOptions();
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [offerId, setOfferId] = useState<number | null>(null);
  const [productIds, setProductIds] = useState<number[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function pick(next: File | null) {
    setFileError(null);
    setFile(null);
    setPreview(null);
    if (!next) return;
    if (!/\.(mp4|mov|webm)$/i.test(next.name) && !next.type.startsWith("video/")) {
      return setFileError("Pick a video file (MP4, MOV or WebM).");
    }
    if (next.size > MAX_BYTES) {
      return setFileError(`This video is ${(next.size / 1024 / 1024).toFixed(0)} MB. Reels can be at most 50 MB.`);
    }
    const seconds = await readDuration(next);
    if (seconds !== null && seconds > MAX_SECONDS + 0.5) {
      return setFileError(`This video is ${Math.round(seconds)} seconds long. Reels can be at most ${MAX_SECONDS} seconds.`);
    }
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  async function submit() {
    if (!file) return setFileError("Pick a video first.");
    const form = new FormData();
    form.append("video", file);
    if (caption.trim()) form.append("caption", caption.trim());
    if (offerId !== null) form.append("offer_id", String(offerId));
    if (productIds.length) form.append("product_ids", productIds.join(","));
    setFormError(null);
    setProgress(0);
    try {
      const reel = await uploadWithProgress(form, setProgress);
      toast.success("Uploaded! Your reel goes live after a short processing step.");
      router.push(`/shopkeeper/reels/${reel.id}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Upload failed.");
      setProgress(null);
    }
  }

  if (options.error) {
    return options.error.status === 400 ? (
      <ErrorState message="Set up your shop before posting reels." />
    ) : (
      <ErrorState message={options.error.message} onRetry={options.reload} />
    );
  }

  const uploading = progress !== null;

  return (
    <form
      className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="grid content-start gap-2">
        <Label htmlFor={inputId} className="text-sm font-semibold">
          Video
        </Label>
        <label
          htmlFor={inputId}
          className={cn(
            "relative grid aspect-[9/16] cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed bg-muted/40 text-center transition-colors hover:border-primary/60",
            fileError && "border-destructive",
          )}
        >
          {preview ? (
            <video src={preview} className="absolute inset-0 size-full bg-black object-contain" muted playsInline controls />
          ) : (
            <span className="grid justify-items-center gap-2 p-6 text-sm text-muted-foreground">
              <Film className="size-10 text-primary" aria-hidden="true" />
              <span className="font-semibold text-foreground">Tap to pick a video</span>
              <span>MP4, MOV or WebM · up to {MAX_SECONDS} seconds · up to 50 MB</span>
            </span>
          )}
        </label>
        <input
          id={inputId}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          aria-invalid={fileError ? true : undefined}
          aria-describedby={fileError ? `${inputId}-error` : undefined}
          onChange={(e) => void pick(e.target.files?.[0] ?? null)}
        />
        {file && (
          <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</span>
            <Button type="button" variant="ghost" size="sm" onClick={() => void pick(null)} disabled={uploading}>
              <X aria-hidden="true" /> Remove
            </Button>
          </p>
        )}
        {fileError && (
          <p id={`${inputId}-error`} className="flex items-center gap-1.5 text-xs font-medium text-destructive">
            <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" /> {fileError}
          </p>
        )}
      </div>

      <Card className="grid content-start gap-5 p-5">
        <div className="grid gap-2">
          <Label htmlFor="reel-caption" className="text-sm font-semibold">
            Caption <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="reel-caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="New sneakers just arrived! Flat 20% off this week."
            className="rounded-xl bg-card"
          />
          <p className="text-right text-xs text-muted-foreground">{caption.length}/300</p>
        </div>

        {options.data ? (
          <OfferAndProducts options={options.data} offerId={offerId} setOfferId={setOfferId} productIds={productIds} setProductIds={setProductIds} />
        ) : (
          <Skeleton className="h-40 rounded-xl" />
        )}

        {formError && (
          <p role="alert" className="flex items-center gap-2 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" /> {formError}
          </p>
        )}

        {uploading && (
          <div className="grid gap-1.5" aria-live="polite">
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">{progress < 100 ? `Uploading… ${progress}%` : "Checking the video…"}</p>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="h-11" render={<Link href="/shopkeeper/reels" />} nativeButton={false}>
            Cancel
          </Button>
          <Button type="submit" className="h-11" disabled={uploading || !file}>
            {uploading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
            Post reel
          </Button>
        </div>
      </Card>
    </form>
  );
}

/** Edit caption, offer and products of an existing reel. */
export function EditReelDetails({ reel, onSaved }: { reel: Reel; onSaved: (r: Reel) => void }) {
  const options = useOptions();
  const [caption, setCaption] = useState(reel.caption ?? "");
  const [offerId, setOfferId] = useState<number | null>(reel.offer?.id ?? null);
  const [productIds, setProductIds] = useState<number[]>(reel.products.map((p) => p.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const updated = await patch<Reel>(`/shopkeeper/reels/${reel.id}`, { caption: caption.trim(), offer_id: offerId, product_ids: productIds });
      onSaved(updated);
      toast.success("Reel updated");
    } catch (err) {
      setError(err instanceof ApiError ? (Object.values(err.fieldErrors)[0] ?? err.message) : "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="edit-caption" className="text-sm font-semibold">
          Caption
        </Label>
        <Textarea id="edit-caption" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} rows={3} className="rounded-xl bg-card" />
      </div>
      {options.data ? (
        <OfferAndProducts
          options={options.data}
          offerId={offerId}
          setOfferId={setOfferId}
          productIds={productIds}
          setProductIds={setProductIds}
          currentOffer={reel.offer}
        />
      ) : options.error ? (
        <ErrorState message={options.error.message} onRetry={options.reload} />
      ) : (
        <Skeleton className="h-40 rounded-xl" />
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" className="h-11" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden="true" />} Save changes
        </Button>
      </div>
    </form>
  );
}
