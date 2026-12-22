import type { Metadata } from "next";
import { MerchantReels } from "@/components/reels/merchant-reels";

export const metadata: Metadata = { title: "Your reels" };

export default function MerchantReelsPage() {
  return <MerchantReels />;
}
