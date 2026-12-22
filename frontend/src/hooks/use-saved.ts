"use client";

import { useEffect, useRef, useState } from "react";

type Listener = (path: string, saved: boolean) => void;
const listeners = new Set<Listener>();

/** Tell every Save button for the same thing (same API path) that it was saved or removed. */
export function emitSaved(path: string, saved: boolean) {
  listeners.forEach((listen) => listen(path, saved));
}

export function useSavedEvents(listener: Listener) {
  const latest = useRef(listener);
  useEffect(() => {
    latest.current = listener;
  });
  useEffect(() => {
    const listen: Listener = (path, saved) => latest.current(path, saved);
    listeners.add(listen);
    return () => {
      listeners.delete(listen);
    };
  }, []);
}

/** Saved state that stays the same on a card and in its details; fresh data from the server wins. */
export function useSaved(path: string, initial: boolean): boolean {
  const [saved, setSaved] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setSaved(initial);
  }
  useSavedEvents((changed, next) => {
    if (changed === path) setSaved(next);
  });
  return saved;
}
