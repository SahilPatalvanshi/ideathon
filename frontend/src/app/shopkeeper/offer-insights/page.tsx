import type { Metadata } from "next";
import { ShopOfferInsights } from "@/components/shopkeeper/shop-offer-insights";

export const metadata: Metadata = { title: "Offer insights" };

export default function ShopkeeperOfferInsightsPage() {
  return <ShopOfferInsights />;
}
