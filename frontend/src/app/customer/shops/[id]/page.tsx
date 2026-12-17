import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopProfilePage } from "@/components/shops/shop-profile";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Shop" };

export default function ShopPage() {
  // The id is read on the client (useParams) inside Suspense, as Cache Components requires.
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <ShopProfilePage />
    </Suspense>
  );
}
