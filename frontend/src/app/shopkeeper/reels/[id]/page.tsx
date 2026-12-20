import type { Metadata } from "next";
import { Suspense } from "react";
import { ManageReel } from "@/components/reels/shopkeeper-reels";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Manage reel" };

export default function ShopkeeperReelPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70dvh] rounded-2xl" />}>
      <ManageReel />
    </Suspense>
  );
}
