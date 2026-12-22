"use client";

import { useCallback, useRef, useState } from "react";
import { api, ApiError, post } from "@/lib/api";
import { lastLocation } from "@/lib/geo";
import type { ChatAnswer, ChatDetail, ChatMessage } from "@/lib/types";

export const MAX_QUESTION = 500;

function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.message : "Couldn't reach the assistant. Check your connection.";
}

/** One open conversation with the assistant (spec 014). It lives in the customer shell, so moving between pages keeps it. */
export function useChat() {
  const [chatId, setChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  /** The question being answered now. */
  const [asking, setAsking] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Answers to a chat that was left in the meantime are dropped.
  const current = useRef(0);

  /** Returns false when it failed, so the text can go back into the box. */
  const ask = useCallback(
    async (text: string): Promise<boolean> => {
      const mine = current.current;
      setAsking(text);
      setError(null);
      try {
        const res = await post<ChatAnswer>("/customer/chats/messages", { text, chat_id: chatId, ...lastLocation() });
        if (mine !== current.current) return true;
        setChatId(res.chat.id);
        setMessages((prev) => [...prev, res.question, res.answer]);
        return true;
      } catch (err) {
        if (mine !== current.current) return true;
        setError(messageOf(err));
        return false;
      } finally {
        if (mine === current.current) setAsking(null);
      }
    },
    [chatId],
  );

  const reset = useCallback(() => {
    current.current += 1;
    setChatId(null);
    setMessages([]);
    setAsking(null);
    setLoading(false);
    setError(null);
  }, []);

  const open = useCallback(
    async (id: number) => {
      reset();
      const mine = current.current;
      setLoading(true);
      try {
        const here = lastLocation();
        const query = here ? `?latitude=${here.latitude}&longitude=${here.longitude}` : "";
        const chat = await api<ChatDetail>(`/customer/chats/${id}${query}`);
        if (mine !== current.current) return;
        setChatId(chat.id);
        setMessages(chat.messages);
      } catch (err) {
        if (mine === current.current) setError(messageOf(err));
      } finally {
        if (mine === current.current) setLoading(false);
      }
    },
    [reset],
  );

  return { chatId, messages, asking, loading, error, setError, ask, open, reset };
}
