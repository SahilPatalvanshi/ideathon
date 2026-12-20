"use client";

import { Flag, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { REPORT_REASONS } from "@/components/reels/reel-utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, post } from "@/lib/api";
import type { ReportReason } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Customers report a reel to the admins. It is never hidden automatically. */
export function ReportDialog({
  reelId,
  onClose,
  onReported,
}: {
  reelId: number | null;
  onClose: () => void;
  onReported: (id: number) => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  function close() {
    setReason(null);
    setNote("");
    setError(null);
    onClose();
  }

  async function submit() {
    if (reelId === null) return;
    if (!reason) return setError("Pick a reason");
    if (reason === "other" && !note.trim()) return setError("Tell us what is wrong");
    setSending(true);
    setError(null);
    try {
      await post(`/customer/reels/${reelId}/report`, { reason, note: note.trim() || null });
      toast.success("Thanks, our team will review this");
      onReported(reelId);
      close();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast.info("You have already reported this reel");
        onReported(reelId);
        close();
      } else {
        setError(err instanceof ApiError ? (err.fieldErrors.note ?? err.message) : "Couldn't send. Try again.");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={reelId !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="size-4 text-destructive" aria-hidden="true" /> Report reel
          </DialogTitle>
          <DialogDescription>Your report is private. Our team checks it and takes action if needed.</DialogDescription>
        </DialogHeader>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-semibold">Why are you reporting this?</legend>
          {REPORT_REASONS.map((r) => (
            <label
              key={r.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition-colors",
                reason === r.value ? "border-primary bg-primary/5" : "hover:bg-accent",
              )}
            >
              <input
                type="radio"
                name="report-reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => setReason(r.value)}
                className="mt-0.5 size-4 accent-[var(--primary)]"
              />
              <span>
                <span className="block font-semibold">{r.label}</span>
                <span className="block text-xs text-muted-foreground">{r.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="grid gap-1.5">
          <Label htmlFor="report-note" className="text-sm font-semibold">
            Details{reason !== "other" && <span className="font-normal text-muted-foreground"> (optional)</span>}
          </Label>
          <Textarea id="report-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} />
        </div>
        {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void submit()} disabled={sending}>
            {sending && <Loader2 className="animate-spin" aria-hidden="true" />} Send report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
