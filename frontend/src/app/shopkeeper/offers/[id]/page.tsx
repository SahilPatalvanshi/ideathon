import type { Metadata } from "next";
import { Suspense } from "react";
import { EditOffer } from "@/components/offers/edit-offer";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Edit offer" };

export default function EditOfferPage() {
  // The id is read on the client (useParams) inside Suspense, as Cache Components requires.
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <EditOffer />
    </Suspense>
  );
}
