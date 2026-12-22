import type { Metadata } from "next";
import { OfferForm } from "@/components/offers/offer-form";

export const metadata: Metadata = { title: "Add offer" };

export default function NewOfferPage() {
  return <OfferForm />;
}
