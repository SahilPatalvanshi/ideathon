"use client";

import { Loader2, MessageCircle, Reply, Send, Store, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/dashboard-bits";
import { timeAgo } from "@/components/reels/reel-utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { ApiError, del, post } from "@/lib/api";
import type { ReelComment } from "@/lib/types";
import { cn } from "@/lib/utils";

type Mode = "customer" | "shopkeeper";

function CommentRow({
  comment,
  mode,
  onReply,
  onDelete,
  nested = false,
}: {
  comment: ReelComment;
  mode: Mode;
  onReply?: (c: ReelComment) => void;
  onDelete: (c: ReelComment) => void;
  nested?: boolean;
}) {
  const canDelete = mode === "shopkeeper" || comment.is_mine;
  return (
    <li className={cn("grid gap-1", nested && "ml-6 border-l-2 border-primary/30 pl-3")}>
      <div className="flex items-baseline gap-2">
        <span className="inline-flex items-center gap-1 text-sm font-semibold">
          {comment.is_shop && <Store className="size-3.5 text-primary" aria-hidden="true" />}
          {comment.author_name}
        </span>
        {comment.is_shop && (
          <span className="rounded bg-primary/10 px-1.5 text-[10px] font-bold uppercase tracking-wide text-primary">Shop</span>
        )}
        <span className="text-xs text-muted-foreground">{timeAgo(comment.created_at)}</span>
      </div>
      {/* Plain text only: React escapes it, so HTML in a comment shows as typed. */}
      <p className="whitespace-pre-line break-words text-sm">{comment.body}</p>
      <div className="flex gap-1">
        {mode === "shopkeeper" && !nested && onReply && (
          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => onReply(comment)}>
            <Reply aria-hidden="true" /> Reply
          </Button>
        )}
        {canDelete && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
            onClick={() => onDelete(comment)}
            aria-label={`Delete comment by ${comment.author_name}`}
          >
            <Trash2 aria-hidden="true" /> Delete
          </Button>
        )}
      </div>
      {comment.replies.length > 0 && (
        <ul className="mt-1 grid gap-3">
          {comment.replies.map((r) => (
            <CommentRow key={r.id} comment={r} mode={mode} onDelete={onDelete} nested />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Comments list with a box to write one. Customers comment; the shop replies and deletes. */
export function CommentsPanel({
  reelId,
  mode,
  onCountChange,
  className,
}: {
  reelId: number;
  mode: Mode;
  onCountChange?: (delta: number) => void;
  className?: string;
}) {
  const base = mode === "customer" ? `/customer/reels/${reelId}/comments` : `/shopkeeper/reels/${reelId}/comments`;
  const { data, error, reload } = useApi<ReelComment[]>(base);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ReelComment | null>(null);
  const [sending, setSending] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const canWrite = mode === "customer" || replyTo !== null;

  async function send() {
    const body = text.trim();
    if (!body) return setFieldError("Write something first");
    if (body.length > 300) return setFieldError("Keep it under 300 characters");
    setSending(true);
    setFieldError(null);
    try {
      if (mode === "customer") await post(base, { body });
      else if (replyTo) await post(`${base}/${replyTo.id}/replies`, { body });
      setText("");
      setReplyTo(null);
      onCountChange?.(1);
      reload();
    } catch (err) {
      setFieldError(err instanceof ApiError ? (err.fieldErrors.body ?? err.message) : "Couldn't post. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function remove(c: ReelComment) {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await del(`${base}/${c.id}`);
      onCountChange?.(-(1 + c.replies.length));
      toast.success("Comment deleted");
      reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete");
    }
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4">
        {error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !data ? (
          <div className="grid gap-3 py-2">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : data.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
            <MessageCircle className="size-8" aria-hidden="true" />
            <p className="text-sm">{mode === "customer" ? "No comments yet. Be the first!" : "No comments on this reel yet."}</p>
          </div>
        ) : (
          <ul className="grid gap-4 py-2">
            {data.map((c) => (
              <CommentRow key={c.id} comment={c} mode={mode} onReply={setReplyTo} onDelete={remove} />
            ))}
          </ul>
        )}
      </div>

      {canWrite && (
        <form
          className="grid gap-1.5 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          {replyTo && (
            <p className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Replying to <span className="font-semibold text-foreground">{replyTo.author_name}</span>
              </span>
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setReplyTo(null)}>
                Cancel
              </Button>
            </p>
          )}
          <label htmlFor={`comment-${reelId}`} className="sr-only">
            {mode === "customer" ? "Add a comment" : "Write a reply"}
          </label>
          <div className="flex items-end gap-2">
            <Textarea
              id={`comment-${reelId}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              rows={1}
              placeholder={mode === "customer" ? "Add a comment…" : "Write a reply as your shop…"}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? `comment-${reelId}-error` : undefined}
              className="max-h-32 min-h-11 flex-1 rounded-xl bg-card"
            />
            <Button type="submit" size="icon" className="size-11 shrink-0 rounded-xl" disabled={sending} aria-label="Post">
              {sending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
            </Button>
          </div>
          {fieldError && (
            <p id={`comment-${reelId}-error`} className="text-xs font-medium text-destructive">
              {fieldError}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

export function CommentsSheet({
  reelId,
  count,
  onClose,
  onCountChange,
}: {
  reelId: number | null;
  count: number;
  onClose: () => void;
  onCountChange: (delta: number) => void;
}) {
  return (
    <Sheet open={reelId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="mx-auto flex h-[75dvh] max-w-lg flex-col gap-0 rounded-t-2xl p-0">
        <SheetHeader className="border-b">
          <SheetTitle>Comments</SheetTitle>
          <SheetDescription>{count === 1 ? "1 comment" : `${count} comments`}</SheetDescription>
        </SheetHeader>
        {reelId !== null && (
          <CommentsPanel key={reelId} reelId={reelId} mode="customer" onCountChange={onCountChange} className="flex-1" />
        )}
      </SheetContent>
    </Sheet>
  );
}
