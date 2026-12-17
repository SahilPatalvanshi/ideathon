import { AppShell } from "@/components/app-shell";
import { MyShopProvider } from "@/components/shopkeeper/my-shop-provider";

export default function Layout({ children }: LayoutProps<"/shopkeeper">) {
  return (
    <AppShell role="shopkeeper">
      <MyShopProvider>{children}</MyShopProvider>
    </AppShell>
  );
}
