import type { Metadata } from "next";
import { AiSettingsPage } from "@/components/admin/ai-settings";

export const metadata: Metadata = { title: "AI assistant" };

export default function AdminAiPage() {
  return <AiSettingsPage />;
}
