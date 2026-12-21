"use client";

import Link from "next/link";
import { MapPinned } from "lucide-react";
import { PageHeader } from "@/components/dashboard-bits";
import { SavedLists } from "@/components/saved/saved-lists";
import { Button } from "@/components/ui/button";

/** Everything the customer saved: shops, products, reels and offers (spec 017 US2). */
export function SavedPage() {
  return (
    <>
      <PageHeader
        eyebrow="Saved"
        title="Your saved list"
        description="Shops, products, reels and offers you kept for later. Open any shop in maps to get there."
        actions={
          <Button variant="outline" render={<Link href="/customer/nearby" />} nativeButton={false}>
            <MapPinned aria-hidden="true" /> See them on the map
          </Button>
        }
      />
      <SavedLists />
    </>
  );
}
