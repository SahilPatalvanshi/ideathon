"use client";

import { ArrowLeft, ChevronRight, MapPin, PackageX } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { CategoryIcon, EmptyState, ErrorState, SectionTitle } from "@/components/dashboard-bits";
import { ShopLogo } from "@/components/nearby/shop-preview";
import { SaveItemButton } from "@/components/saved/save-item-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { formatDistance, lastLocation, safeImage } from "@/lib/geo";
import type { ItemDetail } from "@/lib/types";

function ShopLink({ shop }: { shop: ItemDetail["shop"] }) {
  const distance = formatDistance(shop.distance_m);
  const where = [shop.area, distance && `${distance} away`].filter(Boolean).join(" · ");
  return (
    <Link
      href={`/customer/shops/${shop.id}`}
      className="flex max-w-2xl items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <ShopLogo name={shop.name} logoUrl={shop.logo_url} icon={shop.category?.icon} className="size-14" />
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg font-bold leading-snug">{shop.name}</span>
        {shop.category && <span className="block text-sm text-muted-foreground">{shop.category.name}</span>}
        {where && (
          <span className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" /> {where}
          </span>
        )}
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">
        <span className="hidden sm:inline">Shop details</span>
        <ChevronRight className="size-5" aria-hidden="true" />
      </span>
    </Link>
  );
}

/** One product or service; below it, the shop that sells it (spec 012 US2, US3). */
export function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const here = useMemo(() => (typeof window === "undefined" ? null : lastLocation()), []);
  const point = here ? `?latitude=${here.latitude}&longitude=${here.longitude}` : "";
  const { data: item, error, reload } = useApi<ItemDetail>(`/customer/items/${encodeURIComponent(id)}${point}`);

  if (error) {
    // 422: the address has something that is not a number.
    return error.status === 404 || error.status === 422 ? (
      <EmptyState
        icon={PackageX}
        title="Product not found"
        description="The shop may have removed it, or the link is wrong."
        action={<Button render={<Link href="/customer" />} nativeButton={false}>Back to Home</Button>}
      />
    ) : (
      <ErrorState message={error.message} onRetry={reload} />
    );
  }
  if (!item) return <Skeleton className="h-96 rounded-2xl" />;

  const img = safeImage(item.image_url);
  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        className="mb-3"
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/customer"))}
      >
        <ArrowLeft aria-hidden="true" /> Back
      </Button>

      <article className="grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-3xl bg-gradient-to-br from-secondary to-hot-soft text-secondary-foreground">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt={item.name} className="size-full object-cover" />
          ) : (
            <CategoryIcon name={item.shop.category?.icon ?? ""} className="size-20 opacity-60" />
          )}
        </div>
        <div className="min-w-0">
          <Badge variant="secondary">{item.kind === "service" ? "Service" : "Product"}</Badge>
          <div className="mt-2 flex items-start justify-between gap-3">
            <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight sm:text-3xl">{item.name}</h1>
            <SaveItemButton itemId={item.id} name={item.name} initial={item.is_saved} className="size-11 border bg-card" />
          </div>
          <p className="mt-2 font-heading text-3xl font-bold text-primary">{item.price_label}</p>
          {item.description && <p className="mt-4 leading-relaxed text-muted-foreground">{item.description}</p>}
          {item.details.length > 0 && (
            <dl className="mt-6 divide-y rounded-2xl border bg-card px-4 text-sm">
              {item.details.map((r, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-3">
                  <dt className="text-muted-foreground">{r.title}</dt>
                  <dd className="break-words font-medium">{r.details}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </article>

      <section aria-labelledby="shop-title" className="mt-10">
        <SectionTitle id="shop-title" title="Shop" />
        <ShopLink shop={item.shop} />
      </section>
    </div>
  );
}
