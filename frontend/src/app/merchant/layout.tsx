import { AppShell } from "@/components/app-shell";
import { MyShopProvider } from "@/components/merchant/my-shop-provider";

export default function Layout({ children }: LayoutProps<"/merchant">) {
  return (
    <AppShell role="merchant">
      <MyShopProvider>{children}</MyShopProvider>
    </AppShell>
  );
}
