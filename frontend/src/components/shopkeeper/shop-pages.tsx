"use client";

import { Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/dashboard-bits";
import { useMyShop } from "@/components/shopkeeper/my-shop-provider";
import { ShopDetails } from "@/components/shopkeeper/shop-details";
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
        eyebrow="Welcome to AasPass"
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

/** My shop (spec 009 US8): details first; the form only after Edit (spec 005 FR-007). */
export function MyShopPage() {
  const { shop, setShop } = useMyShop();
  const [editing, setEditing] = useState(false);
  if (!shop) return <Skeleton className="h-96 rounded-2xl" />;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow={editing ? "Editing" : "Your shop"}
        title={editing ? "Edit shop details" : "My shop"}
        description={
          <span className="inline-flex items-center gap-1.5">
            <Store className="size-4" aria-hidden="true" />
            {editing ? "Changes show to customers as soon as you save." : "This is how customers find you."}
          </span>
        }
      />
      {editing ? (
        <ShopForm
          key={shop.id}
          shop={shop}
          onSaved={(saved) => {
            setShop(saved);
            setEditing(false);
            window.scrollTo({ top: 0 });
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <ShopDetails shop={shop} onEdit={() => setEditing(true)} />
      )}
    </div>
  );
}
