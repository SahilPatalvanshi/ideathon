import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogItemEditor } from "@/components/shopkeeper/catalog-item-editor";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Edit catalog item" };

export default function EditCatalogItemPage() {
  // The id is read on the client (useParams) inside Suspense, as Cache Components requires.
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
      <CatalogItemEditor mode="edit" />
    </Suspense>
  );
}
