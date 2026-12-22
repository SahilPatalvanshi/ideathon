import type { Metadata } from "next";
import { MerchantOffers } from "@/components/offers/merchant-offers";

export const metadata: Metadata = { title: "Your offers" };

export default function MerchantOffersPage() {
  return <MerchantOffers />;
}
