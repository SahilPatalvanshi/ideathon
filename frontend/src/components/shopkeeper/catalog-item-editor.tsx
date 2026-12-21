"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { ErrorState, PageHeader } from "@/components/dashboard-bits";
import { CatalogItemForm } from "@/components/shopkeeper/catalog-item-form";
import { useMyShop } from "@/components/shopkeeper/my-shop-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { CatalogItem, Category } from "@/lib/types";

function Loading() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid gap-5">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-44 rounded-3xl" />
        ))}
      </div>
      <Skeleton className="hidden h-96 rounded-3xl lg:block" />
    </div>
  );
}

/** The add/edit page for one catalog item (spec 009 US9). `mode` is "new" or the item id route. */
export function CatalogItemEditor({ mode }: { mode: "new" | "edit" }) {
  const router = useRouter();
  const { id } = useParams<{ id?: string }>();
  const itemId = mode === "edit" ? Number(id) : null;
  const validId = itemId === null || (Number.isInteger(itemId) && itemId > 0);
  const { shop } = useMyShop();
  const categories = useApi<Category[]>("/categories");
  const item = useApi<CatalogItem>(mode === "edit" && validId ? `/shopkeeper/catalog/${itemId}` : null);

  const kind = shop?.category?.kind ?? "product";
  const noun = kind === "service" ? "service" : "product";
  const suggestions = categories.data?.find((c) => c.id === shop?.category?.id)?.row_suggestions ?? [];

  const back = (
    <Button variant="ghost" className="-ml-3 mb-2 text-muted-foreground" render={<Link href="/shopkeeper/catalog" />} nativeButton={false}>
      <ArrowLeft aria-hidden="true" /> Back to catalog
    </Button>
  );

  if (!validId || item.error?.status === 404) {
    return (
      <div>
        {back}
        <ErrorState message="We couldn't find this item in your catalog. It may have been deleted." />
      </div>
    );
  }

  return (
    <div>
      {back}
      <PageHeader
        eyebrow={shop?.name}
        title={mode === "new" ? `Add a ${noun}` : `Edit ${item.data?.name ?? noun}`}
        description="Fill in what customers need to decide. The preview shows exactly what they'll see."
      />
      {item.error ? (
        <ErrorState message={item.error.message} onRetry={item.reload} />
      ) : !shop || (mode === "edit" && !item.data) ? (
        <Loading />
      ) : (
        <CatalogItemForm
          key={item.data?.id ?? "new"}
          item={mode === "edit" ? item.data : null}
          kind={kind}
          suggestions={suggestions}
          shopName={shop.name}
          onSaved={(saved) => {
            toast.success(mode === "new" ? `${saved.name} added` : `${saved.name} saved`);
            router.push("/shopkeeper/catalog");
          }}
          onCancel={() => router.push("/shopkeeper/catalog")}
        />
      )}
    </div>
  );
}
