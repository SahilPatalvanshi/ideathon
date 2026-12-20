import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Body text (spec 015: fonts of the AasPass reference design).
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

// Headings (h1-h3 and font-heading).
const bricolage = Bricolage_Grotesque({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "AasPass: know before you go",
    template: "%s · AasPass",
  },
  description:
    "Offers, details and locations of shops near you. Check the deal and find the shop before you step out.",
  applicationName: "AasPass",
  // Installable app (spec 013): the manifest comes from app/manifest.ts; these cover iOS Safari.
  appleWebApp: {
    capable: true,
    title: "AasPass",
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
    { media: "(prefers-color-scheme: light)", color: "#3b1f73" },
    { media: "(prefers-color-scheme: dark)", color: "#1a0d2e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${bricolage.variable} h-full antialiased`} suppressHydrationWarning>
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
