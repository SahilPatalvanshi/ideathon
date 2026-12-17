"use client";

import { Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { PageHeader } from "@/components/dashboard-bits";
import { useMyShop } from "@/components/shopkeeper/my-shop-provider";
import { ShopForm } from "@/components/shopkeeper/shop-form";
import { Skeleton } from "@/components/ui/skeleton";

/** First step after signup: a shopkeeper without a shop creates it here (spec 005 US1). */
export function ShopSetupPage() {
  const { shop, loading, setShop } = useMyShop();
  const router = useRouter();
  const justCreated = useRef(false);

  // Someone who already had a shop edits it instead. (Right after creating, we go to the catalog.)
  useEffect(() => {
    if (shop && !justCreated.current) router.replace("/shopkeeper/shop");
  }, [shop, router]);

  if (loading || shop) return <Skeleton className="h-96 rounded-2xl" />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Welcome to ShopNear"
        title="Set up your shop"
        description="Tell customers what you sell and where to find you. You can change any of this later."
      />
      <ShopForm
        shop={null}
        onSaved={(saved) => {
          justCreated.current = true;
          setShop(saved);
          router.replace("/shopkeeper/catalog");
        }}
      />
    </div>
  );
}

/** Edit the shop's details later (spec 005 FR-007). */
export function MyShopPage() {
  const { shop, setShop } = useMyShop();
  if (!shop) return <Skeleton className="h-96 rounded-2xl" />;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow={shop.category?.name ?? "Your shop"}
        title="My shop"
        description={
          <span className="inline-flex items-center gap-1.5">
            <Store className="size-4" aria-hidden="true" /> Changes show to customers straight away.
          </span>
        }
      />
      <ShopForm key={shop.id} shop={shop} onSaved={setShop} />
    </div>
  );
}
