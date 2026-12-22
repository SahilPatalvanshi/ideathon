"use client";

import { MessagesSquare, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState } from "@/components/dashboard-bits";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { ApiError, del } from "@/lib/api";
import type { ChatSummary } from "@/lib/types";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** The customer's old chats, newest first; open or delete one. */
export function ChatHistory({ onOpen, onDeleted }: { onOpen: (id: number) => void; onDeleted: (id: number) => void }) {
  const { data, setData, error, reload } = useApi<ChatSummary[]>("/customer/chats");
  const [confirming, setConfirming] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function remove(id: number) {
    setDeleting(true);
    try {
      await del(`/customer/chats/${id}`);
      setData((prev) => (prev ?? []).filter((c) => c.id !== id));
      onDeleted(id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete the chat");
    } finally {
      setDeleting(false);
      setConfirming(null);
    }
  }

  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (!data) {
    return (
      <div className="grid gap-2" aria-busy="true">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}
      </div>
    );
  }
  if (data.length === 0) {
    return <EmptyState icon={MessagesSquare} title="No chats yet" description="Your chats with the assistant are kept here." />;
  }
  return (
    <ul className="grid grid-cols-1 gap-2">
      {data.map((chat) => (
        <li key={chat.id} className="flex items-center gap-1 rounded-2xl border bg-card pr-1">
          <button
            type="button"
            onClick={() => onOpen(chat.id)}
            className="min-h-14 min-w-0 flex-1 rounded-2xl px-4 py-2 text-left hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="block truncate text-sm font-semibold">{chat.title}</span>
            <span className="block text-xs text-muted-foreground">{when.format(new Date(chat.updated_at))}</span>
          </button>
          {confirming === chat.id ? (
            <>
              <Button variant="ghost" className="h-11" onClick={() => setConfirming(null)}>Keep</Button>
              <Button variant="destructive" className="h-11" disabled={deleting} onClick={() => void remove(chat.id)}>Delete</Button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="size-11 text-muted-foreground"
              aria-label={`Delete chat: ${chat.title}`}
              onClick={() => setConfirming(chat.id)}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
