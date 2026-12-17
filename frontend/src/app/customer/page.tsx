import type { Metadata } from "next";
import { CustomerDashboard } from "@/components/customer/customer-dashboard";

export const metadata: Metadata = { title: "Home" };

export default function CustomerPage() {
  return <CustomerDashboard />;
}
