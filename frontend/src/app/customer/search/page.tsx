import type { Metadata } from "next";
import { Suspense } from "react";
import { ItemSearchFromUrl } from "@/components/customer/item-search";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Search" };

export default function CustomerSearchPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <ItemSearchFromUrl />
    </Suspense>
  );
}
