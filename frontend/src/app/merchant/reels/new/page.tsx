import type { Metadata } from "next";
import { NewReelPage } from "@/components/reels/merchant-reels";

export const metadata: Metadata = { title: "New reel" };

export default function MerchantNewReelPage() {
  return <NewReelPage />;
}
