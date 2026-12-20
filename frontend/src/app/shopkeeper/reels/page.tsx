import type { Metadata } from "next";
import { ShopkeeperReels } from "@/components/reels/shopkeeper-reels";

export const metadata: Metadata = { title: "Your reels" };

export default function ShopkeeperReelsPage() {
  return <ShopkeeperReels />;
}
