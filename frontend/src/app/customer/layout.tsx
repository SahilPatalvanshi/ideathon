import { AppShell } from "@/components/app-shell";

export default function Layout({ children }: LayoutProps<"/customer">) {
  return <AppShell role="customer">{children}</AppShell>;
}
