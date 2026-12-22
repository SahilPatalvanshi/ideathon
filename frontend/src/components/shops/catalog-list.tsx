"use client";

import { ImageOff, Package } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, SectionTitle } from "@/components/dashboard-bits";
import { SaveItemButton } from "@/components/saved/save-item-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { safeImage } from "@/lib/geo";
import type { CatalogItem, CategoryKind, CustomerCatalog } from "@/lib/types";

function CatalogCard({ item }: { item: CatalogItem }) {
  const img = safeImage(item.image_url);
  return (
    <article className="relative flex h-full gap-3 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className="size-20 shrink-0 rounded-xl object-cover" loading="lazy" />
      ) : (
        <span className="grid size-20 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground" aria-hidden="true">
          <ImageOff className="size-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="font-semibold leading-snug">
            {/* The link covers the whole card; the save button sits above it. */}
            <Link href={`/customer/items/${item.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring">
              {item.name}
            </Link>
          </h3>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-heading font-bold text-primary">{item.price_label}</span>
            {item.mrp_label && <s className="text-xs text-muted-foreground">{item.mrp_label}</s>}
            {item.discount_percent && <span className="text-xs font-bold text-success">{item.discount_percent}% off</span>}
          </p>
        </div>
        {item.description && <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>}
        {item.details.length > 0 && (
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            {item.details.map((r, i) => (
              <div key={i} className="contents">
                <dt className="text-muted-foreground">{r.title}</dt>
                <dd className="break-words font-medium">{r.details}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <SaveItemButton itemId={item.id} name={item.name} initial={Boolean(item.is_saved)} className="relative -mr-2 -mt-2" />
    </article>
  );
}

/** The shop's products or services, on its profile page (spec 005 US3). */
export function CatalogList({ shopId, kind }: { shopId: number | string; kind: CategoryKind }) {
  const catalog = useApi<CustomerCatalog>(`/customer/shops/${shopId}/catalog`);
  const title = (catalog.data?.kind ?? kind) === "service" ? "Services" : "Products";

  return (
    <section aria-labelledby="catalog-title">
      <SectionTitle id="catalog-title" title={title} />
      {catalog.error ? (
        <ErrorState message={catalog.error.message} onRetry={catalog.reload} />
      ) : !catalog.data ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : catalog.data.items.length === 0 ? (
        <EmptyState icon={Package} title={`No ${title.toLowerCase()} listed yet`} description="This shop hasn't listed anything yet. Visit or call to ask." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {catalog.data.items.map((item) => (
            <li key={item.id}><CatalogCard item={item} /></li>
          ))}
        </ul>
      )}
    </section>
  );
}
