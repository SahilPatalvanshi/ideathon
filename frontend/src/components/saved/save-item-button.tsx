"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiError, del, post } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SavedIcon } from "@/components/saved-icon";
import { emitSaved, useSaved } from "@/hooks/use-saved";

/** Save or unsave a product or service (spec 011), or something else with `path`. Flips at once and rolls back if the server says no. */
export function SaveItemButton({
  itemId,
  path = `/customer/items/${itemId}/save`,
  name,
  initial,
  onChange,
  className,
}: {
  itemId?: number;
  /** Where to POST and DELETE, for anything that isn't a product. */
  path?: string;
  name: string;
  initial: boolean;
  onChange?: (saved: boolean) => void;
  className?: string;
}) {
  const saved = useSaved(path, initial);
  const [busy, setBusy] = useState(false);

  async function toggle(event: React.MouseEvent) {
    event.preventDefault(); // cards can be links
    event.stopPropagation();
    const next = !saved;
    emitSaved(path, next);
    setBusy(true);
    try {
      await (next ? post(path) : del(path));
      onChange?.(next);
      toast.success(next ? "Saved. Find it under Saved." : "Removed from Saved");
    } catch (err) {
      emitSaved(path, !next);
      toast.error(err instanceof ApiError ? err.message : "Couldn't update Saved");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from Saved` : `Save ${name}`}
      className={cn("size-10 shrink-0 rounded-full", saved ? "text-hot hover:text-hot" : "text-muted-foreground", className)}
    >
      <SavedIcon className={cn("size-5", saved && "fill-current")} aria-hidden="true" />
    </Button>
  );
}
