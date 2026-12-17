import type { Metadata } from "next";
import { ShopkeeperDashboard } from "@/components/shopkeeper/shopkeeper-dashboard";

export const metadata: Metadata = { title: "Shop insights" };

export default function ShopkeeperPage() {
  return <ShopkeeperDashboard />;
}
