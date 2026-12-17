"use client";

import { ChevronLeft, ChevronRight, Eye, Mail, MapPin, Phone, Search, TicketPercent, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { initials } from "@/components/app-shell";
import { EmptyState, ErrorState, formatDay, PageHeader, StatCard, StatGridSkeleton } from "@/components/dashboard-bits";
import { OfferTypeIcon } from "@/components/offers/offer-type-icon";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { useDebounced } from "@/hooks/use-debounced";
import type { AdminOfferPage, AdminViewerPage, Offer, OfferStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type Sort = "views" | "viewers" | "end_date";
const SORTS: { value: Sort; label: string }[] = [
  { value: "views", label: "Most views" },
  { value: "viewers", label: "Most people" },
  { value: "end_date", label: "Ending soon" },
];
const PAGE_SIZE = 15;

const STATUS_STYLE: Record<OfferStatus, string> = {
  live: "bg-success-soft text-success",
  scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300",
  ended: "bg-muted text-muted-foreground",
};

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function StatusPill({ status }: { status: OfferStatus }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold capitalize", STATUS_STYLE[status])}>{status}</span>
  );
}

function ViewersSheet({ offer, onClose }: { offer: Offer | null; onClose: () => void }) {
  const { data, error } = useApi<AdminViewerPage>(offer ? `/admin/offers/${offer.id}/viewers` : null);
  const page = data && offer && data.offer.id === offer.id ? data : null;

  return (
    <Sheet open={offer !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Who viewed this offer</SheetTitle>
          <SheetDescription>
            {offer?.headline} · {offer?.title} · {offer?.shop_name}
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 px-4 pb-6">
          {error ? (
            <ErrorState message={error.message} />
          ) : !page ? (
            Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-muted p-3">
                  <p className="text-xs text-muted-foreground">Total views</p>
                  <p className="text-2xl font-bold tabular-nums">{page.views}</p>
                </div>
                <div className="rounded-xl bg-muted p-3">
                  <p className="text-xs text-muted-foreground">People who viewed</p>
                  <p className="text-2xl font-bold tabular-nums">{page.viewers}</p>
                </div>
              </div>
              {page.items.length === 0 ? (
                <EmptyState icon={Eye} title="No views yet" description="Nobody has opened this offer yet." />
              ) : (
                <ul className="grid gap-3">
                  {page.items.map((v) => (
                    <li key={v.user_id} className="rounded-xl border bg-card p-3">
                      <div className="flex items-start gap-3">
                        <Avatar className="size-10">
                          <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
                            {initials(v.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 font-semibold">
                            {v.full_name}
                            {!v.is_active && <Badge variant="outline">Inactive</Badge>}
                          </p>
                          <dl className="mt-1 grid gap-0.5 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                              <dt className="sr-only">Email</dt>
                              <dd className="truncate">
                                <a href={`mailto:${v.email}`} className="hover:text-foreground hover:underline">
                                  {v.email}
                                </a>
                              </dd>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Phone className="size-3.5 shrink-0" aria-hidden="true" />
                              <dt className="sr-only">Phone</dt>
                              <dd>{v.phone ?? "No phone"}</dd>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                              <dt className="sr-only">Area</dt>
                              <dd>{v.area ?? "No area"}</dd>
                            </div>
                          </dl>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-lg font-bold tabular-nums">{v.views}</p>
                          <p className="text-xs text-muted-foreground">{v.views === 1 ? "view" : "views"}</p>
                        </div>
                      </div>
                      <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">
                        First viewed {when.format(new Date(v.first_viewed))} · last viewed {when.format(new Date(v.last_viewed))}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {page.viewers > page.items.length && (
                <p className="text-xs text-muted-foreground">Showing the {page.items.length} most recent viewers.</p>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function OfferInsights() {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("views");
  const [page, setPage] = useState(1);
  const [viewersOf, setViewersOf] = useState<Offer | null>(null);
  const q = useDebounced(query.trim());

  // eslint-disable-next-line react-hooks/set-state-in-effect -- back to page 1 when the search or sort changes
  useEffect(() => setPage(1), [q, sort]);

  const params = new URLSearchParams({ sort, page: String(page), page_size: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  const { data, error, loading, reload } = useApi<AdminOfferPage>(`/admin/offers?${params}`);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Offer insights"
        description="How many customers opened each offer, and who they were."
      />

      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <div className="grid gap-6">
          {data ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <StatCard label="Offer views" value={data.totals.views} icon={Eye} tone="blue" hint="Opens, max one per person per 10 min" />
              <StatCard label="People who viewed" value={data.totals.viewers} icon={Users} tone="green" />
              <StatCard label="Offers viewed" value={data.totals.offers_viewed} icon={TicketPercent} tone="orange" hint={`of ${data.total} offers`} />
            </div>
          ) : (
            <StatGridSkeleton count={3} />
          )}

          <Card className="gap-0 overflow-hidden p-0">
            <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
              <div className="flex w-fit gap-1 overflow-x-auto rounded-xl bg-muted p-1" role="group" aria-label="Sort offers">
                {SORTS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={sort === s.value}
                    onClick={() => setSort(s.value)}
                    className={cn(
                      "min-h-9 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                      sort === s.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="relative md:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search offer or shop"
                  aria-label="Search offers"
                  className="h-10 rounded-xl pl-9"
                />
              </div>
            </div>

            {!data ? (
              <div className="grid gap-3 p-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-14 rounded-lg" />
                ))}
              </div>
            ) : data.items.length === 0 ? (
              <div className="p-6">
                <EmptyState icon={TicketPercent} title="No offers found" description="Try another search." />
              </div>
            ) : (
              <div className={cn("transition-opacity", loading && "opacity-60")} aria-busy={loading}>
                <table className="hidden w-full text-sm md:table">
                  <caption className="sr-only">Offers with views</caption>
                  <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">Offer</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Shop</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">Views</th>
                      <th scope="col" className="px-4 py-3 text-right font-semibold">People</th>
                      <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.items.map((o) => (
                      <tr key={o.id} className="hover:bg-muted/40">
                        <td className="max-w-80 px-4 py-3">
                          <p className="w-fit rounded-md bg-secondary px-2 py-0.5 text-xs font-extrabold text-secondary-foreground">
                            {o.headline}
                          </p>
                          <p className="mt-1 truncate font-semibold">{o.title}</p>
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            <OfferTypeIcon name={o.type_icon} className="size-3" /> {o.type_name} · ends {formatDay(o.end_date)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{o.shop_name}</p>
                          <p className="text-xs text-muted-foreground">{o.shop_area}</p>
                        </td>
                        <td className="px-4 py-3"><StatusPill status={o.status} /></td>
                        <td className="px-4 py-3 text-right text-base font-bold tabular-nums">{o.views ?? 0}</td>
                        <td className="px-4 py-3 text-right text-base font-bold tabular-nums">{o.viewers ?? 0}</td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="outline" size="sm" onClick={() => setViewersOf(o)} disabled={!o.viewers}>
                            <Users aria-hidden="true" /> Viewers
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ul className="divide-y md:hidden">
                  {data.items.map((o) => (
                    <li key={o.id} className="grid gap-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="rounded-md bg-secondary px-2 py-0.5 text-xs font-extrabold text-secondary-foreground">
                          {o.headline}
                        </p>
                        <StatusPill status={o.status} />
                      </div>
                      <p className="font-semibold">{o.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {o.shop_name} · {o.shop_area}
                      </p>
                      <div className="flex items-center justify-between">
                        <p className="flex gap-4 text-sm">
                          <span><b className="tabular-nums">{o.views ?? 0}</b> views</span>
                          <span><b className="tabular-nums">{o.viewers ?? 0}</b> people</span>
                        </p>
                        <Button variant="outline" size="sm" onClick={() => setViewersOf(o)} disabled={!o.viewers}>
                          <Users aria-hidden="true" /> Viewers
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data && data.total > 0 && (
              <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
                <p className="text-muted-foreground" aria-live="polite">
                  {data.total} offers · page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                  <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      <ViewersSheet offer={viewersOf} onClose={() => setViewersOf(null)} />
    </>
  );
}
