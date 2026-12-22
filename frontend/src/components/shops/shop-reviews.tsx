"use client";

import { Loader2, Pencil, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, SectionTitle } from "@/components/dashboard-bits";
import { timeAgo } from "@/components/reels/reel-utils";
import { Rating, Stars } from "@/components/shops/rating";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { ApiError, del, put } from "@/lib/api";
import type { ShopReview, ShopReviews as Reviews } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_LENGTH = 500;
const WORDS = ["", "Bad", "Not good", "Okay", "Good", "Excellent"];

function StarPicker({ value, onChange }: { value: number; onChange: (stars: number) => void }) {
  return (
    <fieldset className="flex flex-wrap items-center gap-x-3">
      <legend className="sr-only">Your rating</legend>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="grid size-11 cursor-pointer place-items-center rounded-lg has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
            <input type="radio" name="stars" value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
            <span className="sr-only">{`${n} ${n === 1 ? "star" : "stars"}, ${WORDS[n]}`}</span>
            <Star className={cn("size-7", n <= value ? "fill-amber-400 text-amber-500" : "text-muted-foreground")} aria-hidden="true" />
          </label>
        ))}
      </div>
      <span className="text-sm font-semibold" aria-hidden="true">{WORDS[value]}</span>
    </fieldset>
  );
}

function ReviewForm({ url, mine, onSaved, onCancel }: { url: string; mine: ShopReview | null; onSaved: (r: Reviews) => void; onCancel?: () => void }) {
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [body, setBody] = useState(mine?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!stars) return setError("Pick 1 to 5 stars first");
    setSending(true);
    setError(null);
    try {
      onSaved(await put<Reviews>(`${url}/mine`, { stars, body: body.trim() || null }));
      toast.success(mine ? "Review updated" : "Thanks for your review!");
    } catch (err) {
      setError(err instanceof ApiError ? (err.fieldErrors.body ?? err.message) : "Couldn't post your review. Try again.");
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border bg-card p-4">
      <p className="font-semibold">{mine ? "Edit your review" : "Rate this shop"}</p>
      <StarPicker value={stars} onChange={setStars} />
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={MAX_LENGTH}
        rows={3}
        aria-label="Your message (optional)"
        placeholder="How was it? Your message helps other customers (optional)"
      />
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={sending}>
          {sending && <Loader2 className="animate-spin" aria-hidden="true" />} {mine ? "Save changes" : "Post review"}
        </Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel} disabled={sending}>Cancel</Button>}
        <span className="text-xs text-muted-foreground">Your name is shown with your review.</span>
      </div>
    </form>
  );
}

function ReviewRow({ review, children }: { review: ShopReview; children?: React.ReactNode }) {
  return (
    <div className="grid gap-1.5 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{review.is_mine ? "Your review" : review.author_name}</span>
        <Stars value={review.stars} />
        <span className="text-xs text-muted-foreground">{timeAgo(review.updated_at)}</span>
      </div>
      {review.body && <p className="whitespace-pre-line break-words text-sm">{review.body}</p>}
      {children}
    </div>
  );
}

/** The average and how the stars are spread. */
function Summary({ data }: { data: Reviews }) {
  return (
    <div className="grid gap-3 rounded-2xl border bg-card p-4">
      <Rating value={data.average} count={data.count} className="text-base" />
      {data.count > 0 && (
        <ul className="grid gap-1.5">
          {[5, 4, 3, 2, 1].map((n) => {
            const people = data.breakdown[n] ?? 0;
            return (
              <li key={n} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="w-10 shrink-0">{n} star</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(people / data.count) * 100}%` }} />
                </span>
                <span className="w-6 shrink-0 text-right tabular-nums">{people}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Ratings of a shop: the average, how the stars are spread, the customer's own review and everyone else's. */
export function ShopReviews({ shopId, onChange }: { shopId: number; onChange: (rating: number | null, count: number) => void }) {
  const url = `/customer/shops/${shopId}/reviews`;
  const { data, setData, error, reload } = useApi<Reviews>(url);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);

  function apply(next: Reviews) {
    setData(next);
    setEditing(false);
    onChange(next.average, next.count);
  }

  async function remove() {
    if (!window.confirm("Delete your review?")) return;
    setRemoving(true);
    try {
      apply(await del<Reviews>(`${url}/mine`));
      toast.success("Review deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete your review");
    } finally {
      setRemoving(false);
    }
  }

  const others = data?.items.filter((r) => !r.is_mine) ?? [];

  return (
    <section id="reviews" className="scroll-mt-24">
      <SectionTitle title="Ratings and reviews" />
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Summary data={data} />

          <div className="grid gap-3">
            {data.mine && !editing ? (
              <ReviewRow review={data.mine}>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil aria-hidden="true" /> Edit</Button>
                  <Button variant="ghost" size="sm" onClick={() => void remove()} disabled={removing}><Trash2 aria-hidden="true" /> Delete</Button>
                </div>
              </ReviewRow>
            ) : (
              <ReviewForm url={url} mine={data.mine} onSaved={apply} onCancel={data.mine ? () => setEditing(false) : undefined} />
            )}
            {others.length > 0 && (
              <ul className="grid gap-3">
                {others.map((r) => <li key={r.id}><ReviewRow review={r} /></li>)}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** What customers said about the merchant's own shop (spec 015): read-only. */
export function MyShopReviews() {
  const { data, error, reload } = useApi<Reviews>("/merchant/shop/reviews");
  return (
    <section id="reviews" className="scroll-mt-24">
      <SectionTitle title="Ratings and reviews" />
      {error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : !data ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : data.count === 0 ? (
        <EmptyState icon={Star} title="No ratings yet" description="When customers rate your shop, their stars and messages show here." />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Summary data={data} />
          <div className="grid gap-3">
            <ul className="grid gap-3">
              {data.items.map((r) => <li key={r.id}><ReviewRow review={r} /></li>)}
            </ul>
            {data.count > data.items.length && (
              <p className="text-sm text-muted-foreground">Showing the {data.items.length} newest of {data.count} reviews.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
