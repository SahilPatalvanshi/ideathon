import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Five small stars for one review. */
export function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-3.5", n <= value ? "fill-amber-400 text-amber-500" : "text-muted-foreground/50")} aria-hidden="true" />
      ))}
    </span>
  );
}

/** A shop's average, e.g. "★ 4.3 (12)"; "No ratings yet" when nobody rated it. */
export function Rating({ value, count, className }: { value: number | null; count: number; className?: string }) {
  if (value == null || !count) return <span className={cn("text-muted-foreground", className)}>No ratings yet</span>;
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <Star className="size-[1em] fill-amber-400 text-amber-500" aria-hidden="true" />
      <span className="sr-only">Rated </span>
      <span className="font-bold text-foreground tabular-nums">{value.toFixed(1)}</span>
      <span className="sr-only"> out of 5 by </span>
      <span className="text-muted-foreground tabular-nums">({count})</span>
    </span>
  );
}
