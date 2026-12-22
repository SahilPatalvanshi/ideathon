"use client";

import { Loader2, Trash2, Video } from "lucide-react";
import { useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { videoPoster } from "@/lib/geo";
import { cn } from "@/lib/utils";

export const MAX_VIDEOS = 3;
const MAX_BYTES = 50 * 1024 * 1024;
const ACCEPT = "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm";

/**
 * The item's videos. Each one is sent to /merchant/catalog/videos on pick, where it is compressed,
 * and its URL kept in order. Like the photos, the list is only saved with the item.
 */
export function VideoUploader({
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
  const [uploading, setUploading] = useState(false);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // picking the same file again still fires a change
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error(`${file.name} is over 50 MB. Pick a shorter or smaller video.`);
      return;
    }
    const body = new FormData();
    body.append("file", file);
    setUploading(true);
    onBusyChange?.(true);
    try {
      const { url } = await api<{ url: string }>("/merchant/catalog/videos", { method: "POST", body });
      onChange((urls) => [...urls, url]);
    } catch (err) {
      toast.error(err instanceof ApiError ? (err.fieldErrors.file ?? err.message) : `Couldn't upload ${file.name}. Try again.`);
    } finally {
      setUploading(false);
      onBusyChange?.(false);
    }
  }

  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-label="Videos">
        {value.map((url, i) => (
          <li key={url} className="relative overflow-hidden rounded-2xl border bg-black">
            <video src={url} poster={videoPoster(url)} controls playsInline preload="none" aria-label={`Video ${i + 1}`} className="aspect-square w-full object-contain" />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="absolute right-1.5 top-1.5 size-9 bg-black/60 text-white hover:bg-destructive/80 hover:text-white"
              onClick={() => onChange((urls) => urls.filter((u) => u !== url))}
              aria-label={`Remove video ${i + 1}`}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        ))}
        {uploading ? (
          <li className="grid aspect-square place-items-center rounded-2xl border border-dashed bg-muted/60 p-3 text-center text-muted-foreground">
            <span className="flex flex-col items-center gap-1.5 text-xs font-semibold" role="status">
              <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Uploading and compressing…
            </span>
          </li>
        ) : (
          value.length < MAX_VIDEOS && (
            <li>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className={cn(
                  "flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-background p-3 text-center text-sm font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring",
                  error && "border-destructive text-destructive",
                )}
              >
                <Video className="size-7" aria-hidden="true" />
                {value.length ? "Add another video" : "Upload a video"}
                <span className="text-xs font-normal">MP4, MOV or WebM · up to 60 seconds · 50 MB</span>
              </button>
            </li>
          )
        )}
      </ul>
      <input ref={inputRef} type="file" accept={ACCEPT} onChange={onPick} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <p className={cn("text-xs", error ? "font-medium text-destructive" : "text-muted-foreground")}>
        {error ?? `Up to ${MAX_VIDEOS} videos. Customers see them after the photos on the product page.`}
      </p>
    </div>
  );
}
