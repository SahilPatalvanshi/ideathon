import type { Metadata } from "next";
import { CustomerOffers } from "@/components/offers/customer-offers";

export const metadata: Metadata = { title: "Offers" };

export default function CustomerOffersPage() {
  return <CustomerOffers />;
}
