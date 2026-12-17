"use client";

import Link from "next/link";
import { Loader2, Pencil, Plus, TicketPercent, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, PageHeader } from "@/components/dashboard-bits";
import { OfferCard } from "@/components/offer-reel-cards";
import { ViewersDialog } from "@/components/offers/viewers-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api";
import type { Offer, OfferStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: { value: OfferStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "scheduled", label: "Scheduled" },
  { value: "ended", label: "Ended" },
];

export function ShopkeeperOffers() {
  const { data, setData, error, loading, reload } = useApi<Offer[]>("/shopkeeper/offers");
  const [filter, setFilter] = useState<OfferStatus | "all">("all");
  const [toDelete, setToDelete] = useState<Offer | null>(null);
  const [viewersOf, setViewersOf] = useState<Offer | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/shopkeeper/offers/${toDelete.id}`, { method: "DELETE" });
      setData((prev) => prev?.filter((o) => o.id !== toDelete.id) ?? prev);
      toast.success("Offer deleted");
      setToDelete(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete the offer");
    } finally {
      setDeleting(false);
    }
  }

  const counts = { all: data?.length ?? 0, live: 0, scheduled: 0, ended: 0 };
  data?.forEach((o) => counts[o.status]++);
  const shown = data?.filter((o) => filter === "all" || o.status === filter) ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Offers"
        title="Your offers"
        description="Every kind of deal: discounts, Buy X Get Y, group packages, vouchers and more. Ended offers are hidden from customers automatically."
        actions={
          <Button render={<Link href="/shopkeeper/offers/new" />} nativeButton={false}>
            <Plus aria-hidden="true" /> Add offer
          </Button>
        }
      />

      {error ? (
        <ErrorState
          message={error.status === 409 ? "Set up your shop before adding offers." : error.message}
          onRetry={reload}
        />
      ) : loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : data && data.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title="No offers yet"
          description="Add your first offer: a percentage, Buy 1 Get 1, 3 for ₹999, couple entry… anything you run in your shop."
          action={
            <Button render={<Link href="/shopkeeper/offers/new" />} nativeButton={false}>
              <Plus aria-hidden="true" /> Add offer
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex w-fit gap-1 overflow-x-auto rounded-xl bg-muted p-1" role="group" aria-label="Filter by status">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "min-h-9 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  filter === f.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label} <span className="tabular-nums text-muted-foreground">{counts[f.value]}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <EmptyState icon={TicketPercent} title="Nothing here" description="No offers with this status." />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.map((offer) => (
                <li key={offer.id}>
                  <OfferCard
                    offer={offer}
                    showShop={false}
                    actions={
                      <span className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setViewersOf(offer)}
                          aria-label={`Who viewed ${offer.title}`}
                        >
                          <Users aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          render={<Link href={`/shopkeeper/offers/${offer.id}`} />}
                          nativeButton={false}
                          aria-label={`Edit ${offer.title}`}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setToDelete(offer)}
                          aria-label={`Delete ${offer.title}`}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ViewersDialog offer={viewersOf} onClose={() => setViewersOf(null)} />

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && !deleting && setToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this offer?</DialogTitle>
            <DialogDescription>
              &ldquo;{toDelete?.title}&rdquo; will disappear for customers, and reels that show it will no longer have an
              offer badge. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)} disabled={deleting}>
              Keep it
            </Button>
            <Button
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => void confirmDelete()}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
              {deleting ? "Deleting…" : "Delete offer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
