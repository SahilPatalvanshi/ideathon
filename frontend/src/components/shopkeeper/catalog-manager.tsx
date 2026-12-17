"use client";

import { EyeOff, ImageOff, Loader2, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, PageHeader } from "@/components/dashboard-bits";
import { useMyShop } from "@/components/shopkeeper/my-shop-provider";
import { CatalogItemForm } from "@/components/shopkeeper/catalog-item-form";
import { Badge } from "@/components/ui/badge";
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
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/hooks/use-api";
import { del, patch } from "@/lib/api";
import { safeImage } from "@/lib/geo";
import type { CatalogItem, Category } from "@/lib/types";

/** One item as the shopkeeper sees it: price, rows, and quick hide/edit/delete. */
function ItemCard({
  item,
  busy,
  onEdit,
  onToggle,
  onDelete,
}: {
  item: CatalogItem;
  busy: boolean;
  onEdit: () => void;
  onToggle: (visible: boolean) => void;
  onDelete: () => void;
}) {
  const img = safeImage(item.image_url);
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex gap-3 p-4">
        <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <ImageOff className="size-5" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">{item.name}</h3>
          <p className="mt-0.5 font-heading text-lg font-bold text-primary">{item.price_label}</p>
          {!item.is_visible && (
            <Badge variant="outline" className="mt-1 gap-1">
              <EyeOff className="size-3" aria-hidden="true" /> Hidden from customers
            </Badge>
          )}
        </div>
      </div>
      {item.description && <p className="line-clamp-2 px-4 text-sm text-muted-foreground">{item.description}</p>}
      {item.details.length > 0 && (
        <dl className="mx-4 mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-xl bg-muted/60 p-3 text-sm">
          {item.details.map((r, i) => (
            <div key={i} className="contents">
              <dt className="font-semibold text-muted-foreground">{r.title}</dt>
              <dd className="break-words">{r.details}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-auto flex items-center gap-1 border-t px-2 py-1.5 pt-1.5">
        <label className="mr-auto flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm font-medium">
          <Switch checked={item.is_visible} disabled={busy} onCheckedChange={onToggle} aria-label={`Show ${item.name} to customers`} />
          {item.is_visible ? "Shown" : "Hidden"}
        </label>
        <Button variant="ghost" size="sm" className="min-h-11" onClick={onEdit}>
          <Pencil aria-hidden="true" /> Edit
        </Button>
        <Button variant="ghost" size="sm" className="min-h-11 text-destructive hover:text-destructive" onClick={onDelete} aria-label={`Delete ${item.name}`}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </article>
  );
}

/** "My catalog": the shopkeeper's products or services (spec 005 US2). */
export function CatalogManager() {
  const { shop } = useMyShop();
  const items = useApi<CatalogItem[]>(shop ? "/shopkeeper/catalog" : null);
  const categories = useApi<Category[]>("/categories");
  const [editing, setEditing] = useState<CatalogItem | "new" | null>(null);
  const [toDelete, setToDelete] = useState<CatalogItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  if (!shop) return <Skeleton className="h-96 rounded-2xl" />;
  const kind = shop.category?.kind ?? "product";
  const noun = kind === "service" ? "service" : "product";
  const nouns = kind === "service" ? "services" : "products";
  const category = categories.data?.find((c) => c.id === shop.category?.id);
  const suggestions = category?.row_suggestions ?? [];

  function saved(item: CatalogItem) {
    const isNew = editing === "new";
    items.setData((list) => {
      const rest = (list ?? []).filter((i) => i.id !== item.id);
      return isNew ? [...rest, item] : (list ?? []).map((i) => (i.id === item.id ? item : i));
    });
    toast.success(isNew ? `${item.name} added` : `${item.name} saved`);
    setEditing(null);
  }

  async function toggle(item: CatalogItem, visible: boolean) {
    setBusyId(item.id);
    try {
      const updated = await patch<CatalogItem>(`/shopkeeper/catalog/${item.id}`, { is_visible: visible });
      items.setData((list) => (list ?? []).map((i) => (i.id === item.id ? updated : i)));
      toast.success(visible ? `${item.name} is shown to customers` : `${item.name} is hidden`);
    } catch {
      toast.error("Couldn't update. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await del(`/shopkeeper/catalog/${toDelete.id}`);
      items.setData((list) => (list ?? []).filter((i) => i.id !== toDelete.id));
      toast.success(`${toDelete.name} deleted`);
      setToDelete(null);
    } catch {
      toast.error("Couldn't delete. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  const list = items.data ?? [];
  const hidden = list.filter((i) => !i.is_visible).length;

  return (
    <div>
      <PageHeader
        eyebrow={shop.name}
        title={kind === "service" ? "My services" : "My products"}
        description={`Add what you ${kind === "service" ? "offer" : "sell"} with prices and details. Customers see these on your shop page.`}
        actions={
          <Button size="lg" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" /> Add {noun}
          </Button>
        }
      />

      {items.error ? (
        <ErrorState message={items.error.message} onRetry={items.reload} />
      ) : !items.data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-52 rounded-2xl" />)}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={Package}
          title={`No ${nouns} yet`}
          description={`Add your first ${noun} so customers know what you have and what it costs.`}
          action={<Button onClick={() => setEditing("new")}><Plus aria-hidden="true" /> Add {noun}</Button>}
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-muted-foreground" aria-live="polite">
            {list.length} {list.length === 1 ? noun : nouns}
            {hidden > 0 && ` · ${hidden} hidden`}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((item) => (
              <li key={item.id}>
                <ItemCard
                  item={item}
                  busy={busyId === item.id}
                  onEdit={() => setEditing(item)}
                  onToggle={(v) => void toggle(item, v)}
                  onDelete={() => setToDelete(item)}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? `Add a ${noun}` : `Edit ${editing?.name ?? noun}`}</DialogTitle>
            <DialogDescription>Fields marked optional can be left empty.</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <CatalogItemForm
              key={editing === "new" ? "new" : editing.id}
              item={editing === "new" ? null : editing}
              kind={kind}
              suggestions={suggestions}
              onSaved={saved}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && !deleting && setToDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete {toDelete?.name}?</DialogTitle>
            <DialogDescription>
              It disappears from your shop page for good. To keep it for later, hide it instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
              {deleting && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
