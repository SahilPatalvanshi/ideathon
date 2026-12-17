import type { Metadata } from "next";
import { ShopkeeperOffers } from "@/components/offers/shopkeeper-offers";

export const metadata: Metadata = { title: "Your offers" };

export default function ShopkeeperOffersPage() {
  return <ShopkeeperOffers />;
}
