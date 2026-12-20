import type { Metadata } from "next";
import { AdminReports } from "@/components/reels/admin-reports";

export const metadata: Metadata = { title: "Reel reports" };

export default function AdminReportsPage() {
  return <AdminReports />;
}
