import type { Metadata } from "next";
import { Suspense } from "react";
import { NearbyShopsFromUrl } from "@/components/nearby/nearby-shops";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Nearby shops" };

export default function NearbyPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70dvh] rounded-2xl" />}>
      <NearbyShopsFromUrl />
    </Suspense>
  );
}
