import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldX } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "No access" };

export default function ForbiddenPage() {
  return (
    <main className="bg-market-glow flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <Brand />
      <span className="mt-10 grid size-16 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <ShieldX className="size-8" aria-hidden="true" />
      </span>
      <p className="mt-6 text-sm font-semibold text-brand">Error 403</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight">This page isn&apos;t for your account</h1>
      <p className="mt-3 max-w-md text-muted-foreground">
        Each part of ShopNear belongs to one role: admin, shopkeeper or customer. Go back to your own dashboard, or log in
        with a different account.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        {/* /login sends a signed-in user straight to their own dashboard */}
        <Button size="lg" render={<Link href="/login" />} nativeButton={false}>
          <ArrowLeft aria-hidden="true" /> Go to my dashboard
        </Button>
      </div>
    </main>
  );
}
