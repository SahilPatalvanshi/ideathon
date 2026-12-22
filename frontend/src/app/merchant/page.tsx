import type { Metadata } from "next";
import { MerchantDashboard } from "@/components/merchant/merchant-dashboard";

export const metadata: Metadata = { title: "Shop insights" };

export default function MerchantPage() {
  return <MerchantDashboard />;
}
