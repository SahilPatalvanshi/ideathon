"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "next/offline";

/** Shows on every page while the connection is down (spec 013, FR-013). */
export function OfflineBanner() {
  const isOffline = useOffline();
  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-foreground px-4 py-2 text-center text-sm font-medium text-background motion-safe:animate-in motion-safe:slide-in-from-top"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      You&apos;re offline. Pages will finish loading when you&apos;re back online.
    </div>
  );
}
