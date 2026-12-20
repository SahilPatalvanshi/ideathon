import type { Metadata } from "next";
import { Suspense } from "react";
import { ReelFeedFromUrl } from "@/components/reels/reel-feed";

export const metadata: Metadata = { title: "Reels" };

export default function CustomerReelsPage() {
  return (
    <Suspense fallback={<div className="fixed inset-x-0 bottom-14 top-16 z-20 bg-black lg:bottom-0 lg:left-64" />}>
      <ReelFeedFromUrl />
    </Suspense>
  );
}
