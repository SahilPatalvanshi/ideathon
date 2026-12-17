import type { Metadata } from "next";
import { MyShopPage } from "@/components/shopkeeper/shop-pages";

export const metadata: Metadata = { title: "My shop" };

export default function Page() {
  return <MyShopPage />;
}
