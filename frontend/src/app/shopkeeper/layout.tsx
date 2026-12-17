import { AppShell } from "@/components/app-shell";

export default function Layout({ children }: LayoutProps<"/shopkeeper">) {
  return <AppShell role="shopkeeper">{children}</AppShell>;
}
