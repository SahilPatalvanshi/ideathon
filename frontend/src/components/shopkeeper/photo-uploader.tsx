"use client";

import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export const MAX_PHOTOS = 8;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * The item's photos, uploaded straight from the phone or computer (no links to paste). Each file
 * is sent to /shopkeeper/catalog/photos on pick and its URL kept in order; the first is the cover.
 * The list is only saved with the item, when the form is submitted.
 */
export function PhotoUploader({
  value,
  onChange,
  onBusyChange,
  error,
}: {
  value: string[];
  onChange: Dispatch<SetStateAction<string[]>>;
  onBusyChange?: (busy: boolean) => void;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const room = MAX_PHOTOS - value.length - uploading;

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // picking the same file again still fires a change
    if (!files.length) return;

    const usable = files.filter((f) => {
      if (!TYPES.includes(f.type)) {
        toast.error(`${f.name}: pick a JPEG, PNG or WebP photo.`);
        return false;
      }
      if (f.size > MAX_PHOTO_BYTES) {
        toast.error(`${f.name} is over 8 MB. Pick a smaller one.`);
        return false;
      }
      return true;
    });
    const batch = usable.slice(0, Math.max(0, room));
    if (usable.length > batch.length) toast.error(`You can add up to ${MAX_PHOTOS} photos.`);
    if (!batch.length) return;

    setUploading((n) => n + batch.length);
    onBusyChange?.(true);
    const added: string[] = [];
    // One at a time keeps the order the shopkeeper picked and is gentle on phone connections.
    for (const file of batch) {
      const body = new FormData();
      body.append("file", file);
      try {
        const { url } = await api<{ url: string }>("/shopkeeper/catalog/photos", { method: "POST", body });
        added.push(url);
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : `Couldn't upload ${file.name}. Try again.`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    onBusyChange?.(false);
    if (added.length) onChange((urls) => [...urls, ...added]);
  }

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    if (to < 0 || to >= value.length) return;
    const copy = [...value];
    [copy[index], copy[to]] = [copy[to]!, copy[index]!];
    onChange(copy);
  }

  function makeCover(index: number) {
    if (index === 0) return;
    onChange([value[index]!, ...value.filter((_, i) => i !== index)]);
  }

  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-label="Photos">
        {value.map((url, i) => (
          <li key={url} className={cn("group relative overflow-hidden rounded-2xl border bg-muted", i === 0 && "ring-2 ring-primary")}>
            {/* eslint-disable-next-line @next/next/no-img-element -- our own upload or an older photo link */}
            <img src={url} alt={`Photo ${i + 1}`} className="aspect-square w-full object-cover" />
            {i === 0 && (
              <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                Cover
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-1.5 pt-6">
              <div className="flex">
                <Button type="button" size="icon" variant="ghost" className="size-9 text-white hover:bg-white/20 hover:text-white" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} left`}>
                  <ArrowLeft aria-hidden="true" />
                </Button>
                <Button type="button" size="icon" variant="ghost" className="size-9 text-white hover:bg-white/20 hover:text-white" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label={`Move photo ${i + 1} right`}>
                  <ArrowRight aria-hidden="true" />
                </Button>
                {i > 0 && (
                  <Button type="button" size="icon" variant="ghost" className="size-9 text-white hover:bg-white/20 hover:text-white" onClick={() => makeCover(i)} aria-label={`Make photo ${i + 1} the cover`} title="Make cover">
                    <Star aria-hidden="true" />
                  </Button>
                )}
              </div>
              <Button type="button" size="icon" variant="ghost" className="size-9 text-white hover:bg-destructive/80 hover:text-white" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          </li>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <li key={`up-${i}`} className="grid aspect-square place-items-center rounded-2xl border border-dashed bg-muted/60 text-muted-foreground">
            <span className="flex flex-col items-center gap-1.5 text-xs font-semibold">
              <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Uploading…
            </span>
          </li>
        ))}
        {room > 0 && (
          <li>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={cn(
                "flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-background p-3 text-center text-sm font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring",
                error && "border-destructive text-destructive",
              )}
            >
              <ImagePlus className="size-7" aria-hidden="true" />
              {value.length ? "Add more photos" : "Upload photos"}
              <span className="text-xs font-normal">JPEG, PNG or WebP · up to 8 MB</span>
            </button>
          </li>
        )}
      </ul>
      <input ref={inputRef} type="file" accept={TYPES.join(",")} multiple onChange={onPick} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <p className={cn("text-xs", error ? "font-medium text-destructive" : "text-muted-foreground")}>
        {error ?? `Up to ${MAX_PHOTOS} photos. The first one is the cover customers see in lists; use the arrows or ★ to change it.`}
      </p>
    </div>
  );
}
