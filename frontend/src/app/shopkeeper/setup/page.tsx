import type { Metadata } from "next";
import { ShopSetupPage } from "@/components/shopkeeper/shop-pages";

export const metadata: Metadata = { title: "Set up your shop" };

export default function Page() {
  return <ShopSetupPage />;
}
