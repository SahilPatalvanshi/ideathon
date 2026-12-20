import type { Metadata } from "next";
import { NewReelPage } from "@/components/reels/shopkeeper-reels";

export const metadata: Metadata = { title: "New reel" };

export default function ShopkeeperNewReelPage() {
  return <NewReelPage />;
}
