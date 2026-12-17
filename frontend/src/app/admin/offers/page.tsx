import type { Metadata } from "next";
import { OfferInsights } from "@/components/admin/offer-insights";

export const metadata: Metadata = { title: "Offer insights" };

export default function AdminOffersPage() {
  return <OfferInsights />;
}
