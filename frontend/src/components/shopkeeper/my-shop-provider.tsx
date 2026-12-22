"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import type { MyShop } from "@/lib/types";

/**
 * Loads the signed-in shopkeeper's shop once for every shopkeeper page, and sends a shopkeeper
 * who has no shop yet to "Set up your shop" (spec 005 FR-004). The backend refuses shop-only
 * actions anyway; this only keeps people from landing on empty pages.
 */

interface MyShopState {
  shop: MyShop | null;
  loading: boolean;
  reload: () => void;
  setShop: (shop: MyShop) => void;
}

const MyShopContext = createContext<MyShopState | null>(null);

export function useMyShop(): MyShopState {
  const value = useContext(MyShopContext);
  if (!value) throw new Error("useMyShop must be used inside <MyShopProvider>");
  return value;
}

const SETUP = "/shopkeeper/setup";
// Pages a shopkeeper may open before their shop exists.
const ALLOWED_WITHOUT_SHOP = new Set([SETUP, "/shopkeeper/profile"]);

function Guard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const result = useApi<MyShop>("/shopkeeper/shop");
  // The shop just created or saved on this page, so the guard doesn't wait for a reload.
  const [saved, setSaved] = useState<MyShop | null>(null);
  const missing = result.error?.status === 404 && saved === null;
  const shop = saved ?? (missing ? null : result.data);

  useEffect(() => {
    if (missing && !ALLOWED_WITHOUT_SHOP.has(pathname)) router.replace(SETUP);
  }, [missing, pathname, router]);

  const waiting = (result.loading && !shop && !result.error) || (missing && !ALLOWED_WITHOUT_SHOP.has(pathname));
  return (
    <MyShopContext.Provider
      value={{ shop, loading: result.loading, reload: result.reload, setShop: setSaved }}
    >
      {waiting && <Skeleton className="h-96 rounded-2xl" />}
      {/* Always render the page (only hidden while waiting): a guard that drops {children} on the
          server keeps Next.js from validating the page for instant navigation (dev "Insight"). */}
      <div hidden={waiting}>{children}</div>
    </MyShopContext.Provider>
  );
}

export function MyShopProvider({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}
