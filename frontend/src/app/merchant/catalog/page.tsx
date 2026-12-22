import type { Metadata } from "next";
import { CatalogManager } from "@/components/merchant/catalog-manager";

export const metadata: Metadata = { title: "My catalog" };

export default function Page() {
  return <CatalogManager />;
}
