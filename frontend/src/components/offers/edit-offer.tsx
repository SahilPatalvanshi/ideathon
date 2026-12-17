"use client";

import { useParams } from "next/navigation";
import { ErrorState } from "@/components/dashboard-bits";
import { OfferForm } from "@/components/offers/offer-form";

export function EditOffer() {
  const { id } = useParams<{ id: string }>();
  const offerId = Number(id);
  if (!Number.isInteger(offerId) || offerId < 1) return <ErrorState message="This offer link isn't valid." />;
  return <OfferForm offerId={offerId} />;
}
