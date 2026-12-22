import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import { rememberLocation, lastLocation } from "@/hooks/use-location";
import { api, ApiError, post } from "@/lib/api";
import { roundCoord } from "@/lib/format";
import type { ChatAnswer, ChatDetail, ChatMessage } from "@/lib/types";

export const MAX_QUESTION = 500;

// The chat to come back to when the screen is opened again, for as long as the app is open.
let lastChat: { userId: number; chatId: number } | null = null;

function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.message : "Couldn't reach the assistant. Check your connection.";
}

/** Ask the phone where the customer is. False when it won't say. */
export async function locate(): Promise<boolean> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") return false;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    rememberLocation({ latitude: roundCoord(pos.coords.latitude), longitude: roundCoord(pos.coords.longitude) });
    return true;
  } catch {
    return false;
  }
}

/** One open conversation with the assistant (spec 014), same as the website's. */
export function useChat(userId: number) {
  const [chatId, setChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  /** The question being answered now. */
  const [asking, setAsking] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => lastChat?.userId === userId);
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
        lastChat = { userId, chatId: res.chat.id };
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
    [chatId, userId],
  );

  const reset = useCallback(() => {
    current.current += 1;
    lastChat = null;
    setChatId(null);
    setMessages([]);
    setAsking(null);
    setLoading(false);
    setError(null);
  }, []);

  const load = useCallback(
    async (id: number) => {
      const mine = current.current;
      try {
        const here = lastLocation();
        const query = here ? `?latitude=${here.latitude}&longitude=${here.longitude}` : "";
        const chat = await api<ChatDetail>(`/customer/chats/${id}${query}`);
        if (mine !== current.current) return;
        lastChat = { userId, chatId: chat.id };
        setChatId(chat.id);
        setMessages(chat.messages);
      } catch (err) {
        if (mine === current.current) setError(messageOf(err));
      } finally {
        if (mine === current.current) setLoading(false);
      }
    },
    [userId],
  );

  const open = useCallback(
    (id: number) => {
      reset();
      setLoading(true);
      void load(id);
    },
    [reset, load],
  );

  useEffect(() => {
    if (lastChat?.userId === userId) {
      const id = lastChat.chatId;
      void Promise.resolve().then(() => load(id));
    }
    return () => {
      current.current += 1;
    };
  }, [load, userId]);

  return { chatId, messages, asking, loading, error, setError, ask, open, reset };
}
