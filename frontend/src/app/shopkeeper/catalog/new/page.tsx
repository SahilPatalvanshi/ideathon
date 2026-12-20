import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogItemEditor } from "@/components/shopkeeper/catalog-item-editor";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Add to catalog" };

export default function NewCatalogItemPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
      <CatalogItemEditor mode="new" />
    </Suspense>
  );
}
