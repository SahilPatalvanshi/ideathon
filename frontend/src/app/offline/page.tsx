import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { OfflineReload } from "@/components/pwa/offline-reload";

export const metadata: Metadata = {
  title: "You're offline",
  robots: { index: false },
};

/** Shown by the service worker (public/sw.js) when a page can't be loaded without the internet. */
export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <div className="relative">
        <BrandMark className="size-16 rounded-2xl [&_svg]:size-8" />
        <span className="absolute -bottom-2 -right-2 grid size-8 place-items-center rounded-full border-2 border-background bg-card text-foreground shadow">
          <WifiOff className="size-4" aria-hidden="true" />
        </span>
      </div>
      <div className="max-w-sm space-y-2">
        <h1 className="font-heading text-2xl font-bold tracking-tight">You&apos;re offline</h1>
        <p className="text-muted-foreground">
          Offers and shops need the internet so they are always up to date. We&apos;ll reload this page as
          soon as you&apos;re back online.
        </p>
      </div>
      <OfflineReload />
    </main>
  );
}
