import type { Metadata } from "next";
import { ShopOfferInsights } from "@/components/merchant/shop-offer-insights";

export const metadata: Metadata = { title: "Offer insights" };

export default function MerchantOfferInsightsPage() {
  return <ShopOfferInsights />;
}
