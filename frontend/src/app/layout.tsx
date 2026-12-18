import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

// Headings (h1-h3 and font-heading).
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ShopNear: local shops, reels and offers",
    template: "%s · ShopNear",
  },
  description:
    "Find the right product at the right nearby shop with the right offer. Shop details, reels and live offers in one place.",
  applicationName: "ShopNear",
  // Installable app (spec 013): the manifest comes from app/manifest.ts; these cover iOS Safari.
  appleWebApp: {
    capable: true,
    title: "ShopNear",
    // "default" keeps the page below the status bar; "black-translucent" would slide the sticky
    // header under the notch.
    statusBarStyle: "default",
  },
  icons: {
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2d1287" },
    { media: "(prefers-color-scheme: dark)", color: "#1b0f4d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <OfflineBanner />
          <TooltipProvider>{children}</TooltipProvider>
          <PwaRegister />
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
