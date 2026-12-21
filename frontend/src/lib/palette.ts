"use client";

import { useSyncExternalStore } from "react";
import { PALETTE_KEY } from "@/lib/palette-script";

/** The two colour themes (globals.css). Orange is the default; each has a light and a dark mode. */
export type Palette = "orange" | "violet";

const listeners = new Set<() => void>();

function read(): Palette {
  return document.documentElement.dataset.palette === "violet" ? "violet" : "orange";
}

function apply(palette: Palette) {
  if (palette === "violet") document.documentElement.dataset.palette = "violet";
  else delete document.documentElement.dataset.palette;
  listeners.forEach((l) => l());
}

function onStorage(event: StorageEvent) {
  if (event.key === PALETTE_KEY) apply(event.newValue === "violet" ? "violet" : "orange");
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function setPalette(palette: Palette) {
  try {
    localStorage.setItem(PALETTE_KEY, palette);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  apply(palette);
}

export function usePalette(): Palette {
  return useSyncExternalStore(subscribe, read, () => "orange");
}
