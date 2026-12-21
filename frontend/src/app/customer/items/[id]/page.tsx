import type { Metadata } from "next";
import { Suspense } from "react";
import { ItemPage } from "@/components/customer/item-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Product" };

export default function ProductPage() {
  // The id is read on the client (useParams) inside Suspense, as Cache Components requires.
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <ItemPage />
    </Suspense>
  );
}
